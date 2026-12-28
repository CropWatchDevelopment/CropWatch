import type { PreferencesDto, ReadingAlertDto } from '#lib/api/api.dtos.ts';
import { formatNumber } from '#lib/i18n/format.ts';
import { convertSensorValue, resolveDisplayUnit } from '#lib/units/index.ts';
import { computeDewPoint } from '#lib/utils/dewPoint.ts';
import type { Note } from '../AirDisplay/interfaces/note.interface';
import { parseAirNotesResponse } from '../AirDisplay/utils/air-notes';

/** What a weather station measures (dew point is worked out from two of them). */
export const WEATHER_FIELDS = [
	'temperature_c',
	'dew_point',
	'humidity',
	'rainfall',
	'wind_speed',
	'wind_direction',
	'pressure',
	'lux',
	'uv_index'
] as const;
export type WeatherField = (typeof WEATHER_FIELDS)[number];

/** One reading, its values in the user's units; null where the station sent none. */
export type WeatherReading = Record<WeatherField, number | null> & {
	id: string;
	/** `created_at` in milliseconds. */
	time: number;
	created_at: string;
	dev_eui: string;
	alerts: ReadingAlertDto[];
	cw_air_annotations: Note[];
};

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/** Wind and rain are stored as text, and an empty cell is no reading, not 0. */
function readNumber(value: unknown): number | null {
	if (typeof value === 'number') return Number.isFinite(value) ? value : null;
	if (typeof value !== 'string' || value.trim() === '') return null;
	const parsed = Number(value);
	return Number.isFinite(parsed) ? parsed : null;
}

export function toWeatherReading(
	row: Record<string, unknown>,
	preferences?: PreferencesDto | null
): WeatherReading | null {
	const created_at = String(row.created_at ?? '');
	const time = new Date(created_at).getTime();
	if (!Number.isFinite(time)) return null;

	const temperature = readNumber(row.temperature_c);
	const humidity = readNumber(row.humidity);
	const values = Object.fromEntries(
		WEATHER_FIELDS.map((field) => {
			const value =
				field !== 'dew_point'
					? readNumber(row[field])
					: temperature === null || humidity === null
						? null
						: computeDewPoint(temperature, humidity);
			return [field, value === null ? null : convertSensorValue(field, value, preferences)];
		})
	) as Record<WeatherField, number | null>;

	return {
		...values,
		id: String(row.id ?? created_at),
		time,
		created_at,
		dev_eui: String(row.dev_eui ?? ''),
		alerts: Array.isArray(row.alerts) ? (row.alerts as ReadingAlertDto[]) : [],
		cw_air_annotations: parseAirNotesResponse(row.cw_air_annotations)
	};
}

/** The rows that carry a readable time, oldest first. */
export function toWeatherReadings(
	rows: Record<string, unknown>[],
	preferences?: PreferencesDto | null
): WeatherReading[] {
	return rows
		.map((row) => toWeatherReading(row, preferences))
		.filter((reading) => reading !== null)
		.sort((a, b) => a.time - b.time);
}

// ---------------------------------------------------------------------------
// Numbers as text
// ---------------------------------------------------------------------------

/** Decimals that suit the unit: 1022.7 hPa, 102.27 kPa, 1.0227 bar. */
const UNIT_DECIMALS: Record<string, number> = { kPa: 2, bar: 4, psi: 2, cm: 2, in: 2 };

/** The unit a value is shown in, and its decimals: humidity and UV drop a trailing 0. */
export function weatherUnit(
	field: WeatherField,
	preferences?: PreferencesDto | null
): { unit: string; decimals: number } {
	if (field === 'uv_index') return { unit: '', decimals: 1 };
	const unit = resolveDisplayUnit(field, preferences);
	return {
		// The S2120 reports how hard it rains (mm/h), not how much has fallen, so
		// its values must never be added up to a total.
		unit: field === 'rainfall' ? `${unit}/h` : unit,
		decimals: field === 'lux' || field === 'wind_direction' ? 0 : (UNIT_DECIMALS[unit] ?? 1)
	};
}

export function formatWeatherValue(
	field: WeatherField,
	value: number | null,
	preferences?: PreferencesDto | null
): { value: string; unit: string; display: string } {
	if (value === null) return { value: '—', unit: '', display: '—' };
	const { unit, decimals } = weatherUnit(field, preferences);
	const text = formatNumber(value, {
		minimumFractionDigits: field === 'humidity' || field === 'uv_index' ? 0 : decimals,
		maximumFractionDigits: decimals
	});
	const separator = unit === '°' ? '' : ' ';
	return { value: text, unit, display: unit ? `${text}${separator}${unit}` : text };
}

/** Index into the 16 compass points (N, NNE, NE, …) for a bearing in degrees. */
export function compassPoint(degrees: number): number {
	return ((Math.round(degrees / 22.5) % 16) + 16) % 16;
}

// ---------------------------------------------------------------------------
// Figures for the page
// ---------------------------------------------------------------------------

export function lowest(readings: WeatherReading[], field: WeatherField): number | null {
	const values = readings.map((reading) => reading[field]).filter((value) => value !== null);
	return values.length > 0 ? Math.min(...values) : null;
}

/** The reading with the highest value, the latest one when several share it. */
export function peak(
	readings: WeatherReading[],
	field: WeatherField
): { value: number; time: number } | null {
	let found: { value: number; time: number } | null = null;
	for (const reading of readings) {
		const value = reading[field];
		if (value !== null && (found === null || value >= found.value)) {
			found = { value, time: reading.time };
		}
	}
	return found;
}

/** How far the reading taken 3 hours before may be from exactly 3 hours. */
const TREND_TOLERANCE = 45 * MINUTE;

/** Pressure change over the last 3 hours; null without a reading from then. */
export function pressureChange(
	readings: WeatherReading[],
	latest: WeatherReading | null
): number | null {
	if (!latest || latest.pressure === null) return null;
	const target = latest.time - 3 * HOUR;
	let before: WeatherReading | null = null;
	for (const reading of readings) {
		if (reading.pressure === null || Math.abs(reading.time - target) > TREND_TOLERANCE) continue;
		if (!before || Math.abs(reading.time - target) < Math.abs(before.time - target)) {
			before = reading;
		}
	}
	return before?.pressure == null ? null : latest.pressure - before.pressure;
}

// ---------------------------------------------------------------------------
// Sparklines: x runs 0–1000 and y 0–100
// ---------------------------------------------------------------------------

export interface Scale {
	low: number;
	high: number;
}

/** The time between readings that counts as an outage: three missed reports. */
export function outageGap(readings: WeatherReading[]): number {
	return 3 * typicalInterval(readings);
}

/** Median time between neighbouring readings. */
export function typicalInterval(readings: WeatherReading[]): number {
	const gaps = readings
		.slice(1)
		.map((reading, index) => reading.time - readings[index].time)
		.filter((gap) => gap > 0)
		.sort((a, b) => a - b);
	return gaps.length > 0 ? gaps[Math.floor(gaps.length / 2)] : 30 * MINUTE;
}

export const toX = (time: number, readings: WeatherReading[]) => {
	const first = readings[0].time;
	return ((time - first) / (readings[readings.length - 1].time - first)) * 1000;
};
export const toY = (value: number, { low, high }: Scale) =>
	100 - ((value - low) / (high - low)) * 100;

/** The line through a field's values, broken at outages, and the area under it. */
export function linePaths(
	readings: WeatherReading[],
	field: WeatherField,
	scale: Scale
): { line: string; area: string } {
	const gap = outageGap(readings);
	const runs: { x: string; y: string }[][] = [];
	let previous = -Infinity;
	for (const reading of readings) {
		const value = reading[field];
		if (value === null) continue;
		if (reading.time - previous > gap) runs.push([]);
		runs[runs.length - 1].push({
			x: toX(reading.time, readings).toFixed(1),
			y: toY(value, scale).toFixed(1)
		});
		previous = reading.time;
	}
	// A run of one point is drawn as a dot: a zero-length line with round caps.
	const draw = (run: { x: string; y: string }[]) =>
		(run.length === 1 ? [...run, ...run] : run).map(({ x, y }) => `${x} ${y}`).join('L');
	return {
		line: runs.map((run) => `M${draw(run)}`).join(''),
		area: runs.map((run) => `M${run[0].x} 100L${draw(run)}L${run[run.length - 1].x} 100Z`).join('')
	};
}

/** The scale that makes a field's line fill its sparkline; null without a value. */
export function sparklineScale(readings: WeatherReading[], field: WeatherField): Scale | null {
	const low = lowest(readings, field);
	const high = peak(readings, field);
	if (low === null || high === null) return null;
	// Rain is drawn as bars, which start at 0.
	const from = field === 'rainfall' ? 0 : low;
	// No change: a line through the middle, or along the bottom when it is all 0.
	if (from === high.value) return { low: from - (from === 0 ? 0 : 1), high: from + 1 };
	return { low: from, high: high.value };
}

/** Index of the reading nearest in time. */
export function nearestIndex(readings: WeatherReading[], time: number): number {
	let nearest = 0;
	readings.forEach((reading, index) => {
		if (Math.abs(reading.time - time) < Math.abs(readings[nearest].time - time)) nearest = index;
	});
	return nearest;
}
