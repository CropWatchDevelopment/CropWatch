import type { DeviceTypeDto } from '#lib/api/api.dtos.ts';
import { isWeatherStation } from '#lib/config/deviceTables.ts';

/** Sensors of one kind measure the same things, so they can be compared. */
export type CompareKind = 'air' | 'co2' | 'temperature' | 'weather' | 'soil' | 'water' | 'traffic';

type SensorType = Pick<
	DeviceTypeDto,
	'data_table_v2' | 'primary_data_v2' | 'secondary_data_v2' | 'model'
>;

/** The kind of a sensor's type; null for what cannot be compared, like a relay. */
export function compareKind(type: SensorType | null | undefined): CompareKind | null {
	switch (type?.data_table_v2) {
		case 'cw_soil_data':
			return 'soil';
		case 'cw_water_data':
			return 'water';
		case 'cw_traffic2':
			return 'traffic';
		case 'cw_air_data':
			// Different models are the same kind when they measure the same.
			if (isWeatherStation(type.data_table_v2, { cw_device_type: type })) return 'weather';
			if (type.primary_data_v2 === 'co2') return 'co2';
			if (type.primary_data_v2 !== 'temperature_c') return null;
			return type.secondary_data_v2 === 'humidity' ? 'air' : 'temperature';
		default:
			return null;
	}
}
