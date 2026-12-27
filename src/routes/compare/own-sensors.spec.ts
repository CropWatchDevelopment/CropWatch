import { describe, expect, it } from 'vitest';
import type { DeviceDto } from '#lib/api/api.dtos.ts';
import { PermissionLevel } from '#lib/constants/permissions.ts';
import { isOwnSensor } from './own-sensors';

const staff = { sub: 'me', email: 'me@cropwatch.io' };
const sensor = (user_id: string, ...owners: [string, number][]) =>
	({
		user_id,
		cw_device_owners: owners.map(([id, permission_level]) => ({ user_id: id, permission_level }))
	}) as DeviceDto;

describe('isOwnSensor', () => {
	it('gives staff only their own sensors and those shared with them', () => {
		expect(isOwnSensor(sensor('me'), staff)).toBe(true);
		expect(isOwnSensor(sensor('other', ['me', PermissionLevel.VIEWER]), staff)).toBe(true);
		expect(isOwnSensor(sensor('other', ['me', PermissionLevel.DISABLED]), staff)).toBe(false);
		expect(isOwnSensor(sensor('other', ['third', PermissionLevel.ADMIN]), staff)).toBe(false);
		expect(isOwnSensor({ user_id: 'other' }, staff)).toBe(false);
		expect(isOwnSensor(sensor('me'), { email: staff.email })).toBe(false);
	});

	it('keeps what the API lists for a customer', () => {
		expect(isOwnSensor(sensor('other'), { sub: 'me', email: 'me@example.com' })).toBe(true);
	});
});
