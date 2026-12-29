import { describe, expect, it } from 'vitest';
import { classifyDeviceStatus } from './device-status.ts';

describe('classifyDeviceStatus', () => {
	it.each([
		[1, 'no sensor detected', 'sensor'],
		[2, 'sensor 1 failure', 'sensor'],
		[3, 'sensor 2 failure', 'sensor'],
		[4, 'sensor validation failed', 'sensor'],
		[5, 'humidity validation failed', 'sensor'],
		[6, 'temperature below range', 'out_of_range'],
		[7, 'temperature above range', 'out_of_range'],
		[8, 'SHT40/SHT43 temperature mismatch', 'sensor'],
		[9, 'readings stuck', 'sensor'],
		[10, 'FRAM/datalog failure', 'device'],
		[11, 'uplink failed', 'device'],
		[12, 'confirmed uplinks unsupported by modem', 'device'],
		[13, 'sensor rail fault', 'device'],
		[14, 'brown-out back-off', 'restarted'],
		[15, 'CO2 sensor failure', 'sensor'],
		[16, 'soil sensor failure', 'sensor'],
		[17, 'light sensor failure', 'sensor']
	])('reads code %i the same by name (%s) and by number', (code, status, category) => {
		expect(classifyDeviceStatus(status)).toEqual({ category, status });
		expect(classifyDeviceStatus(`unknown error code: ${code}`)).toEqual({ category, status });
	});

	it('ignores case and surrounding spaces', () => {
		const restarted = { category: 'restarted', status: 'brown-out back-off' };
		expect(classifyDeviceStatus('  Brown-Out Back-Off ')).toEqual(restarted);
		expect(classifyDeviceStatus(' Unknown error code: 14 ')).toEqual(restarted);
	});

	it.each(['-55', '-56', '14', '101.5', 'unknown error code: 99', 'probe disconnected'])(
		'keeps the raw text of a status it does not know (%s)',
		(status) => {
			expect(classifyDeviceStatus(` ${status} `)).toEqual({ category: 'unknown', status });
		}
	);

	it.each(['-56.5', '-60'])(
		'reads an impossibly low temperature (%s) as a probe fault',
		(status) => {
			expect(classifyDeviceStatus(` ${status} `)).toEqual({ category: 'sensor', status });
		}
	);

	it.each([null, undefined, '', '   ', 14])('reads %j as nothing reported', (raw) => {
		expect(classifyDeviceStatus(raw)).toBeNull();
	});
});
