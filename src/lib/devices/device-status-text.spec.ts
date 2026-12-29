import { describe, expect, it } from 'vitest';
import { m } from '#lib/paraglide/messages.js';
import { deviceStatusBody, deviceStatusTitle } from './device-status-text.ts';
import { classifyDeviceStatus } from './device-status.ts';

describe('device status texts', () => {
	it.each([
		['brown-out back-off', m.devices_status_restarted_title(), m.devices_status_restarted_body()],
		['readings stuck', m.dashboard_sensor_error(), m.devices_error_status_body()],
		[
			'temperature above range',
			m.devices_status_out_of_range_title(),
			m.devices_status_out_of_range_body()
		],
		['uplink failed', m.devices_status_device_title(), m.devices_status_device_body()],
		['-60', m.devices_status_unknown_title({ status: '-60' }), m.devices_status_unknown_body()]
	])('explains %s', (raw, title, body) => {
		const status = classifyDeviceStatus(raw)!;
		expect(deviceStatusTitle(status)).toBe(title);
		expect(deviceStatusBody(status)).toBe(body);
	});
});
