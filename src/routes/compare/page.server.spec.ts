import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DeviceDto, DeviceTypeDto } from '#lib/api/api.dtos.ts';
import { testEvent, testLocals, TEST_JWT } from '#lib/testing/server.ts';
import { load } from './+page.server';

type LoadEvent = Parameters<typeof load>[0];

const AIR = 1;
const SOIL = 4;
const TYPES = [
	{ id: AIR, data_table_v2: 'cw_air_data' },
	{ id: SOIL, data_table_v2: 'cw_soil_data' }
] as DeviceTypeDto[];

/** As the list endpoint sends it: the type's id, without the type itself. */
const device = (dev_eui: string, type: number | null, extra: object = {}) =>
	({
		dev_eui,
		name: `Sensor ${dev_eui}`,
		type,
		...extra
	}) as unknown as DeviceDto;

const run = (locals = testLocals(), authToken: string | null = TEST_JWT) =>
	load(testEvent<LoadEvent>({ locals, parent: { authToken } }));

afterEach(() => vi.restoreAllMocks());

describe('compare load', () => {
	it('lists the soil sensors with their location', async () => {
		const locals = testLocals();
		locals.services.devices.getDeviceTypes.mockResolvedValue(TYPES);
		locals.services.devices.getAllDevices.mockResolvedValue([
			device('1', SOIL, { cw_locations: { name: 'House 1' } }),
			device('2', AIR),
			device('3', SOIL, { cw_locations: [{ name: 'House 2' }], name: '' }),
			device('4', null),
			device('5', SOIL)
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
		locals.services.devices.getDeviceTypes.mockResolvedValue(TYPES);
		locals.services.devices.getAllDevices.mockRejectedValue(new Error('down'));
		await expect(run(locals)).resolves.toEqual({ sensors: [], failed: true });
	});

	it('does not call the API without a session', async () => {
		const locals = testLocals();
		await expect(run(locals, null)).resolves.toEqual({ sensors: [], failed: false });
		expect(locals.services.devices.getAllDevices).not.toHaveBeenCalled();
	});
});
