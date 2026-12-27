import { describe, expect, it } from 'vitest';
import type { PreferencesDto } from '#lib/api/api.dtos.ts';
import { m } from '#lib/paraglide/messages.js';
import { day, EARLIER, report, soilOnlyReport, SUMMARY } from '#lib/testing/soil-analytics.ts';
import {
	compareChanges,
	compareDays,
	compareGroups,
	compareHours,
	compareSides,
	cropNames,
	formatPeriod,
	soilOnly
} from './compare-view';

const now = report();
const other = report({ devEui: 'DEV-2', name: 'Soil 2', locationName: 'House 2' });
const fahrenheit = { temperature_unit: 'fahrenheit', ec_unit: 'us_cm' } as PreferencesDto;

describe('compareChanges', () => {
	it('lists clear differences only, the largest first', () => {
		expect(compareChanges([now, EARLIER], null).map((row) => row.id)).toEqual([
			'moistureSwing',
			'soilEc',
			'soilTemperatureInTarget',
			'nightTemperature',
			'light',
			'dayNightDifference'
		]);
	});

	it('is the same list in other units', () => {
		const ids = (preferences: PreferencesDto | null) =>
			compareChanges([now, EARLIER], preferences)
				.map((row) => row.id)
				.sort();
		expect(ids(fahrenheit)).toEqual(ids(null));
	});

	it('needs a larger difference where the values are larger', () => {
		const ec = (soilEc: number) => report({ summary: { ...SUMMARY, soilEc } });
		expect(compareChanges([ec(1.5), ec(1.6)], null)).toEqual([]);
		expect(compareChanges([ec(1.5), ec(1.8)], null)).toHaveLength(1);
	});

	it('is empty for equal sides', () => {
		expect(compareChanges([now, now], null)).toEqual([]);
	});
});

describe('compareGroups', () => {
	const find = (id: string, preferences: PreferencesDto | null = null) =>
		compareGroups([now, EARLIER], preferences)
			.flatMap((group) => group.rows)
			.find((row) => row.id === id);

	it('groups what was measured and leaves out the rest', () => {
		const groups = compareGroups([now, EARLIER], null);
		expect(groups.map((group) => group.id)).toEqual(['climate', 'light', 'root']);
		expect(find('co2')?.values).toEqual([null, 601]);
		expect(find('soilPh')).toBeUndefined();
	});

	it('writes shares as percentages with points between them', () => {
		expect(find('soilTemperatureInTarget')).toMatchObject({
			values: [95, 67],
			unit: '%',
			differenceUnit: m.compare_points_short()
		});
		expect(find('coverage')?.values).toEqual([99, 78]);
		expect(find('light')).toMatchObject({ difference: 'percent', note: 'mol/m²' });
	});

	it('converts temperatures, their differences and EC to the chosen units', () => {
		expect(find('nightTemperature', fahrenheit)?.values[0]).toBeCloseTo(54.5);
		expect(find('nightTemperature', fahrenheit)).toMatchObject({ unit: '°F' });
		expect(find('nightTemperature', fahrenheit)?.same).toBeCloseTo(0.9);
		expect(find('dayNightDifference', fahrenheit)?.values[0]).toBeCloseTo(16.02);
		expect(find('soilEc', fahrenheit)).toMatchObject({
			values: [40, 240],
			note: 'µS/cm',
			digits: 0
		});
		expect(find('soilEc')).toMatchObject({ note: 'mS/cm', digits: 2 });
	});

	it('leaves out the air for soil probes', () => {
		const groups = compareGroups([soilOnlyReport(), soilOnlyReport()], null);
		expect(groups.map((group) => group.id)).toEqual(['root']);
	});
});

describe('compareDays', () => {
	it('has a value per day, the averages and the shared target', () => {
		const rows = compareDays([now, EARLIER], null);
		expect(rows.map((row) => row.id)).toEqual([
			'dayTemperature',
			'nightTemperature',
			'humidHours',
			'light',
			'soilTemperature',
			'soilMoisture'
		]);
		expect(rows[1]).toMatchObject({
			averages: [12.5, 14.6],
			series: [
				[12, 12, 12],
				[12, 12, 12]
			],
			target: { min: 12, max: 16 }
		});
		expect(rows[3].target).toEqual({ min: 20, max: null });
		expect(rows[5].target).toBeNull();
	});

	it('shows no target when the sides have different ones', () => {
		const pepper = report({
			targets: {
				...now.targets,
				dayTemperature: { min: 22, max: 28 },
				light: { min: null, max: 30 },
				soilTemperature: null
			}
		});
		const rows = compareDays([now, pepper], fahrenheit);
		expect(rows[0].target).toBeNull();
		expect(rows[1].target?.min).toBeCloseTo(53.6);
		expect(rows[4].target).toBeNull();
		expect(compareDays([pepper, pepper], null)[3].target).toEqual({ min: null, max: 30 });
	});

	it('leaves out what neither side measured', () => {
		const rows = compareDays([soilOnlyReport(), soilOnlyReport()], null);
		expect(rows.map((row) => row.id)).toEqual(['soilTemperature', 'soilMoisture']);
	});
});

describe('compareHours', () => {
	it('is the air, or the soil when a sensor has no air probe', () => {
		expect(compareHours([now, now], null)?.title).toBe(m.compare_air_by_hour({ unit: '°C' }));
		expect(compareHours([now, soilOnlyReport()], fahrenheit)?.title).toBe(
			m.compare_soil_by_hour({ unit: '°F' })
		);
		expect(compareHours([now, report({ hourly: [] })], null)).toBeNull();
	});
});

describe('names', () => {
	it('tells two periods apart by their dates', () => {
		const [a, b] = compareSides([now, EARLIER]);
		expect(a).toEqual({ name: 'Soil 1', detail: a.label, label: formatPeriod(now) });
		expect(b.label).toBe(formatPeriod(EARLIER));
	});

	it('tells two sensors apart by name, and by location when the names are equal', () => {
		expect(compareSides([now, other]).map((side) => [side.label, side.detail])).toEqual([
			['Soil 1', 'House 1'],
			['Soil 2', 'House 2']
		]);
		const same = compareSides([now, { ...other, name: 'Soil 1' }]);
		expect(same.map((side) => side.label)).toEqual(['Soil 1 · House 1', 'Soil 1 · House 2']);
		expect(compareSides([now, { ...other, locationName: null }])[1].detail).toBeUndefined();
	});

	it('adds the year only to another year', () => {
		expect(formatPeriod(now, '2026-12-27')).not.toContain('2026');
		expect(formatPeriod(now, '2027-01-02')).toContain('2026');
	});

	it('names each crop once', () => {
		expect(cropNames([now, EARLIER])).toBe('ミニトマト');
		const pepper = { id: 3, nameEn: 'Pepper', nameJa: 'ピーマン' };
		expect(cropNames([now, report({ crop: pepper })])).toBe('ミニトマト / ピーマン');
		expect(cropNames([report({ crop: null }), report({ crop: null })])).toBe('');
	});
});

it('knows when neither sensor measures the air', () => {
	expect(soilOnly([soilOnlyReport(), soilOnlyReport()])).toBe(true);
	expect(soilOnly([now, soilOnlyReport()])).toBe(false);
	const empty = soilOnlyReport({ coverage: 0, daily: [day('2026-11-21')], summary: SUMMARY });
	expect(soilOnly([empty, empty])).toBe(false);
});
