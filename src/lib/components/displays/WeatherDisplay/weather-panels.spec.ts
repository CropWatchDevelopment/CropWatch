import { describe, expect, it } from 'vitest';
import type { PreferencesDto } from '#lib/api/api.dtos.ts';
import { m } from '#lib/paraglide/messages.js';
import { buildWeatherSeries, directionName, formatPeakTime, weatherNote } from './weather-panels';
import { toWeatherReadings, type WeatherField } from './weather-readings';

const NOON = new Date(2026, 11, 24, 12, 0).getTime();
const HOUR = 3_600_000;
const readings = (...rows: Record<string, unknown>[]) =>
	toWeatherReadings(
		rows.map((values, index) => ({
			created_at: new Date(NOON + index * 3 * HOUR).toISOString(),
			temperature_c: 10,
			humidity: 80,
			...values
		}))
	);
const note = (field: WeatherField, ...rows: Record<string, unknown>[]) => {
	const list = readings(...rows);
	return weatherNote(field, list[list.length - 1], list);
};

describe('weather notes', () => {
	it('tells a rise, a fall and a steady pressure apart', () => {
		const pressure = (then: number | null, now: number | null) =>
			note('pressure', { pressure: then }, { pressure: now });
		expect(pressure(1020, 1021.5)).toBe(m.weather_station_pressure_up({ value: '1.5' }));
		expect(pressure(1020, 1018.5)).toBe(m.weather_station_pressure_down({ value: '1.5' }));
		expect(pressure(1020, 1020.01)).toBe(m.weather_station_pressure_steady());
		expect(pressure(null, 1020)).toBe(m.weather_station_pressure_wait());
		expect(pressure(1020, null)).toBe('');
	});

	it('names the highest rain, or a dry period; a dark one says nothing', () => {
		expect(note('rainfall', { rainfall: 2 }, { rainfall: 0 })).toBe(
			m.weather_station_peak_at({ value: '2.0 mm/h', time: '12:00' })
		);
		expect(note('rainfall', { rainfall: 0 })).toBe(m.weather_station_no_rain());
		expect(note('rainfall', {})).toBe('');
		expect(note('lux', { lux: 0 })).toBe('');
	});

	it('says where the wind, or the still vane, points', () => {
		const direction = directionName(150);
		expect(note('wind_speed', { wind_speed: 2, wind_direction: 150 })).toBe(
			m.weather_station_wind_from({ direction, degrees: '150°' })
		);
		expect(note('wind_speed', { wind_speed: 0, wind_direction: 150 })).toBe(
			m.weather_station_vane({ speed: '0.0 m/s', direction })
		);
		expect(note('wind_speed', { wind_speed: 2 })).toBe('');
		expect(note('humidity', {})).toBe('');
	});

	it('adds the day to a time on another day', () => {
		expect(formatPeakTime(NOON, NOON + HOUR)).toBe('12:00');
		expect(formatPeakTime(NOON, NOON + 24 * HOUR)).toContain('24');
	});
});

describe('weather series', () => {
	it('keeps missing values missing, and shows light in thousands', () => {
		const list = readings({ lux: 12500 }, { lux: null });
		const [light] = buildWeatherSeries(list, ['lux'], 'dark');
		expect(light.data.map(({ v }) => v)).toEqual([12.5, null]);
		expect(light.label).toBe(`${m.weather_station_light()} (klx)`);
	});

	it('uses the cold-to-hot colours for degrees Celsius only, and theme colours', () => {
		const list = readings({}, {});
		const preferences = { temperature_unit: 'fahrenheit' } as PreferencesDto;
		expect(buildWeatherSeries(list, ['temperature_c'], 'dark')[0].gradient).toBe(true);
		expect(buildWeatherSeries(list, ['temperature_c'], 'dark', preferences)[0].gradient).toBe(
			false
		);
		const color = (theme: 'dark' | 'light') =>
			buildWeatherSeries(list, ['humidity'], theme)[0].color;
		expect(color('dark')).not.toBe(color('light'));
	});
});
