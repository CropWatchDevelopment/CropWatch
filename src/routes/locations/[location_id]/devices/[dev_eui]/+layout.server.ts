import { toCoordinates } from '#lib/agronomy/solar.ts';
import { PermissionLevel } from '#lib/constants/permissions.ts';
import { compareKind } from '../../../../compare/compare-kind';
import { isOwnSensor } from '../../../../compare/own-sensors';
import type { LayoutServerLoad } from './$types';

/**
 * Device-level layout data loader.
 *
 * Resolves the device's metadata (including which data table it belongs to)
 * and exposes it to every child route (+page, settings, etc.) via `parent()`.
 *
 * The `dataTable` string (e.g. 'cw_air_data', 'cw_traffic2') drives which
 * display component the dispatcher page renders.
 */
export const load: LayoutServerLoad = async ({ params, locals }) => {
	const authToken = locals.jwtString ?? null;
	const userId = locals.jwt?.sub ?? null;
	const { dev_eui, location_id } = params;

	if (!authToken || !dev_eui) {
		return {
			authToken: null,
			devEui: dev_eui ?? '',
			locationId: location_id ?? '',
			device: null,
			dataTable: null as string | null,
			permissionLevel: PermissionLevel.DISABLED,
			canWriteNotes: false,
			canCompare: false,
			locationCoordinates: null
		};
	}

	const { devices, locations } = locals.services;

	try {
		const locationId = Number.parseInt(location_id, 10);
		const [device, location] = await Promise.all([
			devices.getDevice(dev_eui),
			Number.isFinite(locationId)
				? locations.getLocation(locationId).catch(() => null)
				: Promise.resolve(null)
		]);

		const owners = Array.isArray(location?.cw_location_owners) ? location.cw_location_owners : [];
		const currentOwner = userId ? owners.find((o) => o.user_id === userId) : null;
		const permissionLevel = Number(currentOwner?.permission_level) || PermissionLevel.DISABLED;

		// The API response includes a `data_table` field (string) that identifies
		// which Supabase table this device stores telemetry in. Fall back to null
		// (also for a device without a device type) so the dispatcher uses
		// DefaultDisplay.
		const deviceDataTable = device.cw_device_type?.data_table_v2 ?? null;

		return {
			authToken,
			devEui: dev_eui,
			locationId: location_id,
			device,
			dataTable: deviceDataTable,
			permissionLevel,
			// The API's own NoteWrite decision (owner, org role, staff, grant).
			canWriteNotes: device.can_write_notes === true,
			// The compare page would not list any other sensor.
			canCompare: compareKind(device.cw_device_type) !== null && isOwnSensor(device, locals.jwt),
			// The location's latitude/longitude (sunrise/sunset for light targets).
			locationCoordinates: toCoordinates(location?.lat, location?.long)
		};
	} catch (err) {
		console.error(`[layout] Failed to load device ${dev_eui}:`, err);
		return {
			authToken,
			devEui: dev_eui,
			locationId: location_id,
			device: null,
			dataTable: null as string | null,
			permissionLevel: PermissionLevel.DISABLED,
			canWriteNotes: false,
			canCompare: false,
			locationCoordinates: null
		};
	}
};
