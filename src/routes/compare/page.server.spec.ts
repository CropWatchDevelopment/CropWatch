import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DeviceDto, DeviceTypeDto } from '#lib/api/api.dtos.ts';
import { testEvent, testLocals, TEST_JWT } from '#lib/testing/server.ts';
import { load } from './+page.server';

type LoadEvent = Parameters<typeof load>[0];

const AIR = 1;
const SOIL = 4;
const RELAY = 20;
const TYPES = [
	{ id: AIR, data_table_v2: 'cw_air_data', primary_data_v2: 'co2' },
	{ id: SOIL, data_table_v2: 'cw_soil_data' },
	{ id: RELAY, data_table_v2: 'cw_relay_data' }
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
	it('lists the sensors that can be compared, with their location', async () => {
		const locals = testLocals();
		locals.services.devices.getDeviceTypes.mockResolvedValue(TYPES);
		locals.services.devices.getAllDevices.mockResolvedValue([
			device('1', SOIL, { location_id: 7, cw_locations: { name: 'House 1' } }),
			device('2', AIR),
			device('3', SOIL, { location_id: 8, cw_locations: [{ name: 'House 2' }], name: '' }),
			device('4', null),
			device('5', SOIL),
			device('6', RELAY)
		]);

		await expect(run(locals)).resolves.toEqual({
			sensors: [
				{ devEui: '1', name: 'Sensor 1', locationId: 7, locationName: 'House 1', kind: 'soil' },
				{ devEui: '2', name: 'Sensor 2', locationId: null, locationName: null, kind: 'co2' },
				{ devEui: '3', name: '3', locationId: 8, locationName: 'House 2', kind: 'soil' },
				{ devEui: '5', name: 'Sensor 5', locationId: null, locationName: null, kind: 'soil' }
			],
			failed: false
		});
	});

	it("leaves other people's sensors out for staff, who get everybody's", async () => {
		const locals = testLocals();
		locals.jwt = { ...locals.jwt, sub: 'me', email: 'me@cropwatch.io' } as typeof locals.jwt;
		locals.services.devices.getDeviceTypes.mockResolvedValue(TYPES);
		locals.services.devices.getAllDevices.mockResolvedValue([
			device('1', SOIL, { user_id: 'me' }),
			device('2', SOIL, { user_id: 'customer', cw_device_owners: [] })
		]);
		const { sensors } = (await run(locals)) as { sensors: { devEui: string }[] };
		expect(sensors.map((sensor) => sensor.devEui)).toEqual(['1']);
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
