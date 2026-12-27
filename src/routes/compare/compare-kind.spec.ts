import { describe, expect, it } from 'vitest';
import type { DeviceTypeDto } from '#lib/api/api.dtos.ts';
import { compareKind } from './compare-kind';

const type = (data_table_v2: string, primary = '', secondary = '', model = 'X') =>
	({
		data_table_v2,
		primary_data_v2: primary,
		secondary_data_v2: secondary,
		model
	}) as DeviceTypeDto;

describe('compareKind', () => {
	it.each([
		['soil', type('cw_soil_data', 'temperature_c', 'moisture')],
		['water', type('cw_water_data', 'deapth_cm')],
		['traffic', type('cw_traffic2', 'people_count', 'car_count')],
		['co2', type('cw_air_data', 'co2', 'temperature_c')],
		['air', type('cw_air_data', 'temperature_c', 'humidity')],
		['weather', type('cw_air_data', 'temperature_c', 'humidity', 'S2120')],
		['temperature', type('cw_air_data', 'temperature_c', 'battery_level')]
	])('knows %s sensors', (kind, sensorType) => {
		expect(compareKind(sensorType)).toBe(kind);
	});

	it('leaves out relays, pulse counters and devices without a type', () => {
		expect(compareKind(type('cw_relay_data', 'relay_1'))).toBeNull();
		expect(compareKind(type('cw_air_data', '-', '-'))).toBeNull();
		expect(compareKind(null)).toBeNull();
	});
});
