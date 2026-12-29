/**
 * What a device's `error_status` is about. Only `sensor` means a sensor may be
 * broken; the others say something about the device or a reading.
 */
export type DeviceStatusCategory = 'restarted' | 'sensor' | 'out_of_range' | 'device' | 'unknown';

export interface DeviceStatus {
	category: DeviceStatusCategory;
	/** The decoder's name for the status, or the raw text when it is not a known one. */
	status: string;
}

/**
 * The status codes our boards send, by number, as the newest decoder names them
 * (`port10Map` in the firmware's decoder.js; codes are only ever appended).
 */
const KNOWN_STATUSES: Record<number, DeviceStatus> = {
	1: { category: 'sensor', status: 'no sensor detected' },
	2: { category: 'sensor', status: 'sensor 1 failure' },
	3: { category: 'sensor', status: 'sensor 2 failure' },
	4: { category: 'sensor', status: 'sensor validation failed' },
	5: { category: 'sensor', status: 'humidity validation failed' },
	6: { category: 'out_of_range', status: 'temperature below range' },
	7: { category: 'out_of_range', status: 'temperature above range' },
	8: { category: 'sensor', status: 'SHT40/SHT43 temperature mismatch' },
	9: { category: 'sensor', status: 'readings stuck' },
	10: { category: 'device', status: 'FRAM/datalog failure' },
	11: { category: 'device', status: 'uplink failed' },
	12: { category: 'device', status: 'confirmed uplinks unsupported by modem' },
	13: { category: 'device', status: 'sensor rail fault' },
	14: { category: 'restarted', status: 'brown-out back-off' },
	15: { category: 'sensor', status: 'CO2 sensor failure' },
	16: { category: 'sensor', status: 'soil sensor failure' },
	17: { category: 'sensor', status: 'light sensor failure' }
};

const STATUS_BY_NAME = new Map(
	Object.values(KNOWN_STATUSES).map((known) => [known.status.toLowerCase(), known])
);

/** How a decoder older than the device's firmware reports a code it has no name for. */
const UNNAMED_CODE = /^unknown error code: *(\d+)$/i;

/**
 * The decoder sends an impossible reading as a bare number. Below this
 * temperature (°C) that is a probe fault; other numbers may be a temperature or
 * a humidity, so they stay `unknown`.
 */
const COLDEST_REAL_READING = -56;

/**
 * Reads `error_status`, free text that depends on the decoder: the same event
 * can arrive as `brown-out back-off` or as `unknown error code: 14`. Null when
 * the device reports nothing.
 */
export function classifyDeviceStatus(raw: unknown): DeviceStatus | null {
	const status = typeof raw === 'string' ? raw.trim() : '';
	if (!status) return null;

	const code = UNNAMED_CODE.exec(status)?.[1];
	const known = code ? KNOWN_STATUSES[Number(code)] : STATUS_BY_NAME.get(status.toLowerCase());
	if (known) return known;
	return { category: Number(status) < COLDEST_REAL_READING ? 'sensor' : 'unknown', status };
}
