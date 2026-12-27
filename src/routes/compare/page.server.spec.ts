import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DeviceDto } from '#lib/api/api.dtos.ts';
import { testEvent, testLocals, TEST_JWT } from '#lib/testing/server.ts';
import { load } from './+page.server';

type LoadEvent = Parameters<typeof load>[0];

const device = (dev_eui: string, table: string | null, extra: object = {}) =>
	({
		dev_eui,
		name: `Sensor ${dev_eui}`,
		cw_device_type: table && { data_table_v2: table },
		...extra
	}) as unknown as DeviceDto;

const run = (locals = testLocals(), authToken: string | null = TEST_JWT) =>
	load(testEvent<LoadEvent>({ locals, parent: { authToken } }));

afterEach(() => vi.restoreAllMocks());

describe('compare load', () => {
	it('lists the soil sensors with their location', async () => {
		const locals = testLocals();
		locals.services.devices.getAllDevices.mockResolvedValue([
			device('1', 'cw_soil_data', { cw_locations: { name: 'House 1' } }),
			device('2', 'cw_air_data'),
			device('3', 'cw_soil_data', { cw_locations: [{ name: 'House 2' }], name: '' }),
			device('4', null),
			device('5', 'cw_soil_data')
		]);

		await expect(run(locals)).resolves.toEqual({
			sensors: [
				{ devEui: '1', name: 'Sensor 1', locationName: 'House 1' },
				{ devEui: '3', name: '3', locationName: 'House 2' },
				{ devEui: '5', name: 'Sensor 5', locationName: null }
			],
			failed: false
		});
	});

	it('says so when the sensors do not load', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => {});
		const locals = testLocals();
		locals.services.devices.getAllDevices.mockRejectedValue(new Error('down'));
		await expect(run(locals)).resolves.toEqual({ sensors: [], failed: true });
	});

	it('does not call the API without a session', async () => {
		const locals = testLocals();
		await expect(run(locals, null)).resolves.toEqual({ sensors: [], failed: false });
		expect(locals.services.devices.getAllDevices).not.toHaveBeenCalled();
	});
});
