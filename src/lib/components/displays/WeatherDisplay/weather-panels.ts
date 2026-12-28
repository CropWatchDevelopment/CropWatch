import { metricColor, type CwResponsiveLineSeries } from '@cropwatchdevelopment/cwui';
import type { PreferencesDto } from '#lib/api/api.dtos.ts';
import { formatDateTime } from '#lib/i18n/format.ts';
import { m } from '#lib/paraglide/messages.js';
import {
	compassPoint,
	formatWeatherValue,
	outageGap,
	peak,
	pressureChange,
	weatherUnit,
	type WeatherField,
	type WeatherReading
} from './weather-readings';

/** What the trends card can chart: measures that are read together. */
export type TrendGroup = 'air' | 'wind' | 'rain' | 'pressure' | 'light';
export const TREND_FIELDS: Record<TrendGroup, WeatherField[]> = {
	air: ['temperature_c', 'humidity', 'dew_point'],
	wind: ['wind_speed'],
	rain: ['rainfall'],
	pressure: ['pressure'],
	light: ['lux', 'uv_index']
};

/** Line colours that read on the panel of each theme; the canvas needs plain colours. */
const LINE_COLORS: Record<'dark' | 'light', Partial<Record<WeatherField, string>>> = {
	dark: {
		humidity: '#65afff',
		wind_speed: '#26dab6',
		rainfall: '#9898ff',
		pressure: '#c199fd',
		lux: '#fbbf24',
		uv_index: '#ff8c76'
	},
	light: {
		humidity: '#1765bc',
		wind_speed: '#007a62',
		rainfall: '#5455bf',
		pressure: '#7748b5',
		lux: '#b45309',
		uv_index: '#be4926'
	}
};

export function fieldName(field: WeatherField): string {
	switch (field) {
		case 'temperature_c':
			return m.weather_station_air_temperature();
		case 'dew_point':
			return m.sensor_dew_point();
		case 'humidity':
			return m.sensor_humidity();
		case 'rainfall':
			return m.weather_station_rain_rate();
		case 'wind_speed':
			return m.weather_station_wind_speed();
		case 'wind_direction':
			return m.weather_station_wind_direction();
		case 'pressure':
			return m.weather_station_air_pressure();
		case 'lux':
			return m.weather_station_light();
		case 'uv_index':
			return m.sensor_uv_index();
	}
}

/** The compass point's name in the reader's language. */
export function directionName(degrees: number | null): string {
	return degrees === null ? '—' : m.weather_station_cardinals().split(',')[compassPoint(degrees)];
}

/** The lines of `fields`, in the user's units; light in thousands of lux. */
export function buildWeatherSeries(
	readings: WeatherReading[],
	fields: WeatherField[],
	theme: 'dark' | 'light',
	preferences?: PreferencesDto | null
): CwResponsiveLineSeries[] {
	const gapMs = outageGap(readings);
	return fields.map((field) => {
		const { unit, decimals } = weatherUnit(field, preferences);
		const { color, gradient } = metricColor(field);
		const shownUnit = field === 'lux' ? 'klx' : unit;
		return {
			id: field,
			label: shownUnit ? `${fieldName(field)} (${shownUnit})` : fieldName(field),
			percentage: field === 'humidity',
			nonNegative: field !== 'temperature_c' && field !== 'dew_point',
			color: LINE_COLORS[theme][field] ?? color,
			// The cold-to-hot colours belong to degrees Celsius.
			gradient: field === 'temperature_c' && unit === '°C' && (gradient ?? false),
			decimals: field === 'lux' ? 2 : decimals,
			gapMs,
			axisSide: field === 'humidity' || field === 'uv_index' ? 'right' : 'left',
			data: readings.map((reading) => {
				const value = reading[field];
				return { t: reading.time, v: value === null || field !== 'lux' ? value : value / 1000 };
			})
		};
	});
}

/** One more fact about a measure, shown with its details; empty without one. */
export function weatherNote(
	field: WeatherField,
	latest: WeatherReading,
	readings: WeatherReading[],
	preferences?: PreferencesDto | null
): string {
	const format = (value: number | null) => formatWeatherValue(field, value, preferences);
	switch (field) {
		case 'rainfall':
		case 'lux':
		case 'uv_index': {
			const highest = peak(readings, field);
			if (!highest) return '';
			if (highest.value > 0) {
				return m.weather_station_peak_at({
					value: format(highest.value).display,
					time: formatPeakTime(highest.time, latest.time, preferences)
				});
			}
			return field === 'rainfall' ? m.weather_station_no_rain() : '';
		}
		case 'wind_speed': {
			if (latest.wind_speed === null || latest.wind_direction === null) return '';
			const direction = directionName(latest.wind_direction);
			return latest.wind_speed === 0
				? m.weather_station_vane({ speed: format(0).display, direction })
				: m.weather_station_wind_from({
						direction,
						degrees: formatWeatherValue('wind_direction', latest.wind_direction).display
					});
		}
		case 'pressure': {
			if (latest.pressure === null) return '';
			const change = pressureChange(readings, latest);
			if (change === null) return m.weather_station_pressure_wait();
			const { value } = format(Math.abs(change));
			// Too small to show in this unit: "Up 0.0" would say nothing.
			if (!/[1-9]/.test(value)) return m.weather_station_pressure_steady();
			return change > 0
				? m.weather_station_pressure_up({ value })
				: m.weather_station_pressure_down({ value });
		}
		default:
			return '';
	}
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
