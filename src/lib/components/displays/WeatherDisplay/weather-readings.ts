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

export function formatWeatherValue(
	field: WeatherField,
	value: number | null,
	preferences?: PreferencesDto | null
): { value: string; unit: string; display: string } {
	const baseUnit = field === 'uv_index' ? '' : resolveDisplayUnit(field, preferences);
	// The S2120 reports how hard it rains (mm/h), not how much has fallen, so
	// its values must never be added up to a total.
	const unit = field === 'rainfall' ? `${baseUnit}/h` : baseUnit;
	if (value === null) return { value: '—', unit: '', display: '—' };
	const text =
		field === 'humidity' || field === 'uv_index'
			? formatNumber(value, { maximumFractionDigits: 1 })
			: formatFixed(
					value,
					field === 'lux' || field === 'wind_direction' ? 0 : (UNIT_DECIMALS[baseUnit] ?? 1)
				);
	const separator = unit === '°' ? '' : ' ';
	return { value: text, unit, display: unit ? `${text}${separator}${unit}` : text };
}

function formatFixed(value: number, digits: number): string {
	return formatNumber(value, { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/** Index into the 16 compass points (N, NNE, NE, …) for a bearing in degrees. */
export function compassPoint(degrees: number): number {
	return ((Math.round(degrees / 22.5) % 16) + 16) % 16;
}

// ---------------------------------------------------------------------------
// Figures for the cards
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
// Chart geometry: x runs 0–1000 and y 0–100 in every panel
// ---------------------------------------------------------------------------

export interface Scale {
	low: number;
	step: number;
	high: number;
}

const NICE_STEPS = [1, 2, 3, 4, 5, 6, 8];
const tidy = (value: number) => Number(value.toPrecision(12));

/**
 * The tightest scale of two round steps that holds `min`–`max`. `minStep` keeps
 * sensor noise from filling the panel; `ceiling` is a value it never passes.
 */
export function niceScale(
	min: number,
	max: number,
	{ minStep, ceiling = Infinity }: { minStep: number; ceiling?: number }
): Scale {
	for (let power = Math.floor(Math.log10(minStep)); ; power += 1) {
		for (const nice of NICE_STEPS) {
			const step = tidy(nice * 10 ** power);
			if (step < minStep) continue;
			const low = tidy(Math.floor(tidy(min / step)) * step);
			const high = tidy(low + 2 * step);
			if (high < max) continue;
			return high > ceiling
				? { low: tidy(ceiling - 2 * step), step, high: ceiling }
				: { low, step, high };
		}
	}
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

/** Round local times for the axis, leaving out the ones that would be cut off at an edge. */
export function timeTicks(start: number, end: number): number[] {
	const hours = (end - start) / HOUR;
	const step = hours <= 6 ? 1 : hours <= 12 ? 2 : hours <= 30 ? 4 : hours <= 54 ? 8 : 12;
	const margin = (end - start) * 0.04;
	const ticks: number[] = [];
	const midnight = new Date(start);
	midnight.setHours(0, 0, 0, 0);
	for (let hour = 0; ; hour += step) {
		// By calendar hour, so ticks stay on round hours over a clock change.
		const tick = new Date(midnight);
		tick.setHours(hour);
		if (tick.getTime() > end - margin) return ticks;
		if (tick.getTime() >= start + margin) ticks.push(tick.getTime());
	}
}

/** Index of the reading nearest in time. */
export function nearestIndex(readings: WeatherReading[], time: number): number {
	let nearest = 0;
	readings.forEach((reading, index) => {
		if (Math.abs(reading.time - time) < Math.abs(readings[nearest].time - time)) nearest = index;
	});
	return nearest;
}
