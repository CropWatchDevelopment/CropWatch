import type { PageServerLoad } from './$types';
import { compareKind, type CompareKind } from './compare-kind';
import { isOwnSensor } from './own-sensors';

/** A sensor in the pickers. */
export interface CompareSensor {
	devEui: string;
	name: string;
	/** Null for a sensor without a location. */
	locationId: number | null;
	locationName: string | null;
	/** Only sensors of the same kind are compared. */
	kind: CompareKind;
}

/**
 * The caller's sensors that can be compared. The readings load in the browser: only it knows
 * the time zone when the settings have none.
 */
export const load: PageServerLoad = async ({ locals, parent }) => {
	const { authToken } = await parent();
	if (!authToken) return { sensors: [] as CompareSensor[], failed: false };

	try {
		// The list has only the id of each sensor's type.
		const [devices, types] = await Promise.all([
			locals.services.devices.getAllDevices(),
			locals.services.devices.getDeviceTypes()
		]);
		const kinds = new Map(types.map((type) => [type.id, compareKind(type)]));
		const sensors = devices.flatMap((device): CompareSensor[] => {
			const kind = device.type == null ? null : kinds.get(device.type);
			if (!kind || !isOwnSensor(device, locals.jwt)) return [];
			const location = [device.cw_locations].flat()[0];
			return [
				{
					devEui: device.dev_eui,
					name: device.name || device.dev_eui,
					locationId: device.location_id ?? null,
					locationName: typeof location?.name === 'string' ? location.name : null,
					kind
				}
			];
		});
		return { sensors, failed: false };
	} catch (error) {
		console.error('[compare] Failed to load the sensors:', error);
		return { sensors: [] as CompareSensor[], failed: true };
	}
};
