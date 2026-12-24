import { describe, expect, it } from 'vitest';
import type { PreferencesDto } from '#lib/api/api.dtos.ts';
import {
	compassPoint,
	formatWeatherValue,
	linePaths,
	lowest,
	nearestIndex,
	niceScale,
	peak,
	pressureChange,
	timeTicks,
	toWeatherReading,
	toWeatherReadings,
	typicalInterval
} from './weather-readings';

const START = new Date(2026, 11, 24, 0, 0).getTime();
const MINUTE = 60_000;
const row = (minutes: number, values: Record<string, unknown> = {}) => ({
	created_at: new Date(START + minutes * MINUTE).toISOString(),
	temperature_c: 10,
	humidity: 90,
	...values
});
const readings = (...rows: Record<string, unknown>[]) => toWeatherReadings(rows);

describe('weather readings', () => {
	it('reads text columns as numbers and keeps missing values apart from 0', () => {
		const reading = toWeatherReading(
			row(0, { wind_speed: '0', rainfall: '2.116', wind_direction: null, lux: '', uv_index: 'x' })
		)!;

		expect(reading).toMatchObject({
			wind_speed: 0,
			rainfall: 2.116,
			wind_direction: null,
			lux: null,
			uv_index: null,
			pressure: null,
			alerts: [],
			cw_air_annotations: []
		});
		expect(reading.dew_point).toBeCloseTo(8.4, 1);
	});

	it('has no dew point without a humidity, and skips rows without a readable time', () => {
		expect(toWeatherReading(row(0, { humidity: null }))?.dew_point).toBeNull();
		expect(toWeatherReading({ temperature_c: 1 })).toBeNull();
		expect(toWeatherReading(row(0, { pressure: Number.NaN }))?.pressure).toBeNull();
	});

	it('orders the readings oldest first', () => {
		expect(readings(row(60), row(0), { created_at: 'x' }).map(({ time }) => time)).toEqual([
			START,
			START + 60 * MINUTE
		]);
	});

	it("converts to the user's units", () => {
		const preferences = { temperature_unit: 'fahrenheit', pressure_unit: 'kpa' } as PreferencesDto;
		const reading = toWeatherReading(row(0, { pressure: 1013.7 }), preferences)!;

		expect(reading.temperature_c).toBeCloseTo(50);
		expect(formatWeatherValue('temperature_c', reading.temperature_c, preferences).display).toBe(
			'50.0 °F'
		);
		expect(formatWeatherValue('pressure', reading.pressure, preferences).display).toBe(
			'101.37 kPa'
		);
	});

	it('writes each value with the decimals that suit it', () => {
		expect(formatWeatherValue('pressure', 1013.7).display).toBe('1,013.7 hPa');
		expect(formatWeatherValue('humidity', 91).display).toBe('91 %');
		expect(formatWeatherValue('lux', 11980).display).toBe('11,980 lx');
		expect(formatWeatherValue('uv_index', 0.6)).toEqual({ value: '0.6', unit: '', display: '0.6' });
		expect(formatWeatherValue('wind_direction', 150).display).toBe('150°');
		expect(formatWeatherValue('rainfall', null).display).toBe('—');
	});

	it('writes rain as an intensity, in the unit the user picked', () => {
		expect(formatWeatherValue('rainfall', 2.116).display).toBe('2.1 mm/h');
		expect(
			formatWeatherValue('rainfall', 0.5, { rainfall_unit: 'in' } as PreferencesDto).display
		).toBe('0.50 in/h');
	});

	it('names the compass point, wrapping past north', () => {
		expect([0, 11, 12, 150, 348, 349, 360].map(compassPoint)).toEqual([0, 0, 1, 7, 15, 0, 0]);
	});

	it('finds the lowest and highest readings', () => {
		const list = readings(
			row(0, { rainfall: 1 }),
			row(30, { rainfall: null }),
			row(60, { rainfall: 3 }),
			row(90, { rainfall: 3 })
		);
		expect(lowest(list, 'rainfall')).toBe(1);
		expect(peak(list, 'rainfall')).toEqual({ value: 3, time: START + 90 * MINUTE });
		expect(lowest(list, 'lux')).toBeNull();
		expect(peak(list, 'lux')).toBeNull();
	});

	it('compares the pressure with the reading nearest to 3 hours before', () => {
		const list = readings(
			row(0, { pressure: 1000 }),
			row(50, { pressure: 1010 }),
			row(65, { pressure: 1011 }),
			row(240, { pressure: 1014 })
		);
		expect(pressureChange(list, list[3])).toBe(3);
		// Nothing within 45 minutes of 3 hours before.
		expect(pressureChange(list, list[2])).toBeNull();
		expect(pressureChange(list, null)).toBeNull();
		expect(pressureChange(list, toWeatherReading(row(240)))).toBeNull();
	});
});

describe('weather chart geometry', () => {
	it.each([
		[7.6, 15.6, { minStep: 1 }, [6, 18]],
		[64, 94, { minStep: 5, ceiling: 100 }, [60, 100]],
		[1021.2, 1024.9, { minStep: 1 }, [1020, 1026]],
		[0, 0, { minStep: 2 }, [0, 4]],
		[0, 11980, { minStep: 50 }, [0, 12000]],
		[-3.2, 1.1, { minStep: 1 }, [-4, 4]],
		[100, 100, { minStep: 5, ceiling: 100 }, [90, 100]],
		[0, 0.31, { minStep: 0.08 }, [0, 0.4]]
	])('scales %d–%d in two round steps', (min, max, options, [low, high]) => {
		const scale = niceScale(min, max, options);
		expect(scale.low).toBeCloseTo(low);
		expect(scale.high).toBeCloseTo(high);
		expect(scale.low + 2 * scale.step).toBeCloseTo(high);
	});

	it('draws one line, and breaks it where the station was silent', () => {
		const scale = { low: 0, step: 10, high: 20 };
		const steady = readings(row(0), row(30), row(60));
		expect(linePaths(steady, 'temperature_c', scale).line).toBe('M0.0 50.0L500.0 50.0L1000.0 50.0');

		const broken = linePaths(readings(row(0), row(30), row(60), row(300)), 'temperature_c', scale);
		expect(broken.line).toBe('M0.0 50.0L100.0 50.0L200.0 50.0M1000.0 50.0L1000.0 50.0');
		expect(broken.area.match(/Z/g)).toHaveLength(2);
	});

	it('keeps the line through a lost reading or a value the station left out', () => {
		const list = readings(row(0), row(30, { temperature_c: null }), row(60), row(90));
		expect(linePaths(list, 'temperature_c', { low: 0, step: 10, high: 20 }).line).toBe(
			'M0.0 50.0L666.7 50.0L1000.0 50.0'
		);
	});

	it('takes the median time between readings', () => {
		expect(typicalInterval(readings(row(0), row(30), row(60), row(300)))).toBe(30 * MINUTE);
		expect(typicalInterval(readings(row(0)))).toBe(30 * MINUTE);
	});

	it.each([
		[4, 1],
		[10, 2],
		[24, 4],
		[48, 8],
		[72, 12]
	])('marks round hours over %d hours, every %d', (hours, step) => {
		const start = START + 10 * MINUTE;
		const ticks = timeTicks(start, start + hours * 60 * MINUTE);

		expect(ticks.length).toBeGreaterThan(2);
		expect(ticks.length).toBeLessThan(7);
		for (const tick of ticks) {
			expect(new Date(tick).getHours() % step).toBe(0);
			expect(new Date(tick).getMinutes()).toBe(0);
		}
	});

	it('finds the reading nearest to a time', () => {
		const list = readings(row(0), row(30), row(60));
		expect(nearestIndex(list, START + 44 * MINUTE)).toBe(1);
		expect(nearestIndex(list, START - MINUTE)).toBe(0);
		expect(nearestIndex(list, START + 900 * MINUTE)).toBe(2);
	});
});
