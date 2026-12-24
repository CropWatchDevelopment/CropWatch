import type { PreferencesDto } from '#lib/api/api.dtos.ts';
import { formatDateTime, formatNumber } from '#lib/i18n/format.ts';
import { m } from '#lib/paraglide/messages.js';
import {
	compassPoint,
	formatWeatherValue,
	linePaths,
	niceScale,
	timeTicks,
	toX,
	toY,
	type WeatherField,
	type WeatherReading
} from './weather-readings';

/** One colour per measure, the same on its card and its chart. */
export const WEATHER_COLORS = {
	temperature: 'var(--cw-chart-cat-2)',
	dewPoint: 'var(--cw-chart-cat-7)',
	humidity: 'var(--cw-chart-cat-1)',
	rain: 'var(--cw-chart-cat-3)',
	wind: 'var(--cw-chart-cat-5)',
	pressure: 'var(--cw-chart-card-muted)',
	light: 'var(--cw-chart-cat-4)'
} as const;

export interface PanelSeries {
	field: WeatherField;
	color: string;
	line: string;
	area: string;
	/** Beside the value read at a time: the series' name, or what goes with it. */
	note: (reading: WeatherReading) => string;
	/** Height of the value on the chart in %, null without one. */
	y: (reading: WeatherReading) => number | null;
}

export interface WeatherPanel {
	id: string;
	name: string;
	/** Plot height in pixels. */
	height: number;
	series: PanelSeries[];
	/** Rain is drawn as bars; positions and heights in %. */
	bars: { x: number; height: number }[];
	/** Top, middle and bottom of the scale. */
	labels: [string, string, string];
}

interface PanelSpec {
	id: string;
	name: string;
	height: number;
	kind?: 'bars' | 'area';
	/** Smallest step of the scale, in the units the station reports. */
	minStep: number;
	/** The scale starts at 0, so equal values always look equal. */
	fromZero?: boolean;
	ceiling?: number;
	series: { field: WeatherField; color: string; note: (reading: WeatherReading) => string }[];
}

/** The compass point's name in the reader's language. */
export function directionName(degrees: number | null): string {
	return degrees === null ? '—' : m.cwui_wind_cardinals().split(',')[compassPoint(degrees)];
}

function panelSpecs(preferences?: PreferencesDto | null): PanelSpec[] {
	const none = () => '';
	return [
		{
			id: 'temperature',
			name: m.sensor_temperature(),
			height: 120,
			minStep: 1,
			series: [
				{
					field: 'temperature_c',
					color: WEATHER_COLORS.temperature,
					note: () => m.weather_station_air()
				},
				{
					field: 'dew_point',
					color: WEATHER_COLORS.dewPoint,
					note: () => m.sensor_dew_point()
				}
			]
		},
		{
			id: 'humidity',
			name: m.sensor_humidity(),
			height: 80,
			minStep: 5,
			ceiling: 100,
			series: [{ field: 'humidity', color: WEATHER_COLORS.humidity, note: none }]
		},
		{
			id: 'rain',
			name: m.weather_station_rain(),
			height: 64,
			kind: 'bars',
			minStep: 2,
			fromZero: true,
			series: [{ field: 'rainfall', color: WEATHER_COLORS.rain, note: none }]
		},
		{
			id: 'wind',
			name: m.weather_station_wind(),
			height: 64,
			minStep: 2,
			fromZero: true,
			series: [
				{
					field: 'wind_speed',
					color: WEATHER_COLORS.wind,
					note: (reading) =>
						reading.wind_speed === null
							? ''
							: reading.wind_speed > 0
								? directionName(reading.wind_direction)
								: m.weather_station_calm()
				}
			]
		},
		{
			id: 'pressure',
			name: m.sensor_pressure(),
			height: 80,
			minStep: 1,
			series: [{ field: 'pressure', color: WEATHER_COLORS.pressure, note: none }]
		},
		{
			id: 'light',
			name: m.sensor_lux(),
			height: 80,
			kind: 'area',
			minStep: 50,
			fromZero: true,
			series: [
				{
					field: 'lux',
					color: WEATHER_COLORS.light,
					note: (reading) =>
						reading.uv_index === null
							? ''
							: m.weather_station_uv({
									value: formatWeatherValue('uv_index', reading.uv_index, preferences).display
								})
				}
			]
		}
	];
}

/** A step of `minStep` reported units, as a step in the user's unit. */
const UNIT_FACTOR: Partial<Record<string, number>> = {
	kpa: 0.1,
	bar: 0.001,
	psi: 0.0145,
	cm: 0.1,
	in: 0.04,
	km_h: 3.6,
	mph: 2.2,
	kt: 1.9
};

function unitFactor(field: WeatherField, preferences?: PreferencesDto | null): number {
	const unit = {
		pressure: preferences?.pressure_unit,
		rainfall: preferences?.rainfall_unit,
		wind_speed: preferences?.wind_speed_unit
	}[field as string];
	return UNIT_FACTOR[unit ?? ''] ?? 1;
}

/** One panel per measure the station reported; needs two readings to draw. */
export function buildWeatherPanels(
	readings: WeatherReading[],
	preferences?: PreferencesDto | null
): WeatherPanel[] {
	if (readings.length < 2) return [];

	return panelSpecs(preferences).flatMap((spec) => {
		const values = spec.series.flatMap(({ field }) =>
			readings.map((reading) => reading[field]).filter((value) => value !== null)
		);
		if (values.length === 0) return [];

		const scale = niceScale(spec.fromZero ? 0 : Math.min(...values), Math.max(...values), {
			minStep: spec.minStep * unitFactor(spec.series[0].field, preferences),
			ceiling: spec.ceiling
		});
		const digits = Math.max(0, -Math.floor(Math.log10(scale.step)));
		const label = (value: number) =>
			spec.id === 'light'
				? formatNumber(value, { notation: 'compact', maximumFractionDigits: 1 })
				: formatNumber(value, { maximumFractionDigits: digits });

		return [
			{
				id: spec.id,
				name: spec.name,
				height: spec.height,
				series: spec.series.map(({ field, color, note }) => {
					const { line, area } = linePaths(readings, field, scale);
					return {
						field,
						color,
						note,
						line: spec.kind === 'bars' ? '' : line,
						area: spec.kind === 'area' ? area : '',
						y: (reading: WeatherReading) => {
							const value = reading[field];
							return value === null || spec.kind === 'bars' ? null : toY(value, scale);
						}
					};
				}),
				bars:
					spec.kind === 'bars'
						? readings.flatMap((reading) => {
								const value = reading[spec.series[0].field];
								return value !== null && value > 0
									? [{ x: toX(reading.time, readings) / 10, height: 100 - toY(value, scale) }]
									: [];
							})
						: [],
				labels: [scale.high, scale.low + scale.step, scale.low].map(label) as [
					string,
					string,
					string
				]
			}
		];
	});
}

const hourCycle = (preferences?: PreferencesDto | null) =>
	preferences?.time_format === '12h' ? ('h12' as const) : ('h23' as const);

/** "09:52", with the day in front when it is not the day of `reference`. */
export function formatPeakTime(
	time: number,
	reference: number,
	preferences?: PreferencesDto | null
): string {
	return new Date(time).toDateString() === new Date(reference).toDateString()
		? formatDateTime(time, {
				hour: '2-digit',
				minute: '2-digit',
				hourCycle: hourCycle(preferences)
			})
		: formatReadingTime(time, preferences);
}

/** "Dec 24, 09:52" / "12月24日 09:52". */
export function formatReadingTime(time: number, preferences?: PreferencesDto | null): string {
	return formatDateTime(time, {
		month: 'short',
		day: 'numeric',
		hour: '2-digit',
		minute: '2-digit',
		hourCycle: hourCycle(preferences)
	});
}

/** The axis: positions in %, times, and the date at midnight when it spans days. */
export function buildTimeAxis(
	readings: WeatherReading[],
	preferences?: PreferencesDto | null
): { x: number; label: string }[] {
	if (readings.length < 2) return [];
	const start = readings[0].time;
	const end = readings[readings.length - 1].time;
	const spansDays = end - start > 30 * 60 * 60 * 1000;
	return timeTicks(start, end).map((time) => ({
		x: toX(time, readings) / 10,
		label:
			spansDays && new Date(time).getHours() === 0
				? formatDateTime(time, { month: 'numeric', day: 'numeric' })
				: formatDateTime(time, {
						hour: '2-digit',
						minute: '2-digit',
						hourCycle: hourCycle(preferences)
					})
	}));
}
