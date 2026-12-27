import type { PageServerLoad } from './$types';

/** A soil sensor in the pickers. */
export interface CompareSensor {
	devEui: string;
	name: string;
	locationName: string | null;
}

/**
 * The caller's soil sensors. The readings load in the browser: only it knows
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
		const soilTypes = new Set(
			types.filter((type) => type.data_table_v2 === 'cw_soil_data').map((type) => type.id)
		);
		const sensors = devices
			.filter((device) => device.type != null && soilTypes.has(device.type))
			.map((device): CompareSensor => {
				const location = [device.cw_locations].flat()[0];
				return {
					devEui: device.dev_eui,
					name: device.name || device.dev_eui,
					locationName: typeof location?.name === 'string' ? location.name : null
				};
			});
		return { sensors, failed: false };
	} catch (error) {
		console.error('[compare] Failed to load the sensors:', error);
		return { sensors: [] as CompareSensor[], failed: true };
	}
};
