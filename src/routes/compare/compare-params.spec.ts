import { describe, expect, it } from 'vitest';
import {
	addDays,
	countDays,
	isPeriod,
	previousPeriod,
	sameKind,
	readSelection,
	todayIn,
	writeSelection,
	type CompareSelection
} from './compare-params';

const SENSORS = [
	...['A', 'B', 'C'].map((devEui) => ({ devEui, kind: 'soil' })),
	{ devEui: 'AIR', kind: 'air' }
];
const TODAY = '2026-12-05';
const read = (query: string) => readSelection(new URLSearchParams(query), SENSORS, TODAY);

describe('dates', () => {
	it('counts and moves over months, years and clock changes', () => {
		expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
		expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
		expect(countDays({ from: '2026-10-20', to: '2026-11-02' })).toBe(14);
		expect(previousPeriod({ from: '2026-11-21', to: '2026-12-04' })).toEqual({
			from: '2026-11-07',
			to: '2026-11-20'
		});
	});

	it("knows today's date in a time zone", () => {
		const evening = new Date('2026-12-04T16:00:00Z');
		expect(todayIn('Asia/Tokyo', evening)).toBe('2026-12-05');
		expect(todayIn('UTC', evening)).toBe('2026-12-04');
	});

	it('allows 1 to 31 days', () => {
		expect(isPeriod({ from: '2026-12-01', to: '2026-12-01' })).toBe(true);
		expect(isPeriod({ from: '2026-12-01', to: '2026-12-31' })).toBe(true);
		expect(isPeriod({ from: '2026-12-01', to: '2027-01-01' })).toBe(false);
		expect(isPeriod({ from: '2026-12-02', to: '2026-12-01' })).toBe(false);
	});
});

describe('readSelection', () => {
	it('compares the last 14 full days with the 14 before by default', () => {
		expect(read('')).toEqual({
			mode: 'periods',
			sensorA: 'A',
			sensorB: 'A',
			periodA: { from: '2026-11-21', to: '2026-12-04' },
			periodB: { from: '2026-11-07', to: '2026-11-20' },
			previous: true
		});
	});

	it('reads two periods of a sensor', () => {
		const query = 'dev_eui_a=B&from_a=2026-11-01&to_a=2026-11-07&from_b=2026-10-01&to_b=2026-10-07';
		expect(read(query)).toMatchObject({
			mode: 'periods',
			sensorA: 'B',
			sensorB: 'B',
			periodB: { from: '2026-10-01', to: '2026-10-07' },
			previous: false
		});
	});

	it('gives two sensors the same dates', () => {
		const query = 'dev_eui_a=B&dev_eui_b=C&from_a=2026-11-01&to_a=2026-11-07&from_b=2026-10-01';
		expect(read(query)).toMatchObject({
			mode: 'sensors',
			sensorA: 'B',
			sensorB: 'C',
			periodB: { from: '2026-11-01', to: '2026-11-07' }
		});
	});

	it.each([
		'from_a=2026-02-30&to_a=2026-03-02',
		'from_a=yesterday&to_a=2026-03-02',
		'from_a=2026-01-01&to_a=2026-03-02',
		'from_a=2026-13-01&to_a=2026-13-02',
		'dev_eui_a=unknown&dev_eui_b=unknown'
	])('falls back to the defaults for %s', (query) => {
		expect(read(query)).toEqual(read(''));
	});

	it('does not compare sensors of different kinds', () => {
		expect(read('dev_eui_a=AIR&dev_eui_b=B')).toMatchObject({
			mode: 'periods',
			sensorA: 'AIR',
			sensorB: 'AIR'
		});
		expect(sameKind(SENSORS, 'B').map(({ devEui }) => devEui)).toEqual(['A', 'C']);
		expect(sameKind(SENSORS, 'AIR')).toEqual([]);
	});

	it('has nothing to compare without a sensor', () => {
		expect(readSelection(new URLSearchParams(), [], TODAY)).toBeNull();
	});
});

describe('writeSelection', () => {
	it.each([
		'dev_eui_a=B&from_a=2026-11-01&to_a=2026-11-07',
		'dev_eui_a=B&from_a=2026-11-01&to_a=2026-11-07&from_b=2026-10-01&to_b=2026-10-07',
		'dev_eui_a=B&dev_eui_b=C&from_a=2026-11-01&to_a=2026-11-07'
	])('writes back what it read: %s', (query) => {
		expect(writeSelection(read(query) as CompareSelection)).toBe(`?${query}`);
	});

	it('keeps the way back', () => {
		expect(writeSelection(read('') as CompareSelection, '/locations/8')).toContain(
			'&backTo=%2Flocations%2F8'
		);
	});
});
