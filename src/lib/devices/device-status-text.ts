import { m } from '#lib/paraglide/messages.js';
import type { DeviceStatus, DeviceStatusCategory } from './device-status.ts';

const TITLES: Record<DeviceStatusCategory, (inputs: { status: string }) => string> = {
	restarted: () => m.devices_status_restarted_title(),
	sensor: () => m.dashboard_sensor_error(),
	out_of_range: () => m.devices_status_out_of_range_title(),
	device: () => m.devices_status_device_title(),
	unknown: ({ status }) => m.devices_status_unknown_title({ status })
};

const BODIES: Record<DeviceStatusCategory, () => string> = {
	restarted: () => m.devices_status_restarted_body(),
	sensor: () => m.devices_error_status_body(),
	out_of_range: () => m.devices_status_out_of_range_body(),
	device: () => m.devices_status_device_body(),
	unknown: () => m.devices_status_unknown_body()
};

/** A few words for a device's status; an unknown one names the raw status. */
export function deviceStatusTitle(status: DeviceStatus): string {
	return TITLES[status.category](status);
}

/** What the status means for the user, and what to do about it. */
export function deviceStatusBody(status: DeviceStatus): string {
	return BODIES[status.category]();
}
