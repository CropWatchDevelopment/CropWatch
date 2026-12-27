import type { DeviceDto } from '#lib/api/api.dtos.ts';
import { canRead } from '#lib/constants/permissions.ts';
import { isStaffEmail } from '#lib/utils/is-staff.ts';

interface User {
	sub?: string;
	email?: string;
}

/**
 * Whether a sensor belongs on the user's compare page: it is theirs or shared
 * with them. The API already lists only those for customers, but gives
 * CropWatch staff every customer's sensors.
 */
export function isOwnSensor(
	device: Pick<DeviceDto, 'user_id' | 'cw_device_owners'>,
	user: User | null | undefined
): boolean {
	if (!isStaffEmail(user?.email)) return true;
	if (!user?.sub) return false;
	return (
		device.user_id === user.sub ||
		(device.cw_device_owners ?? []).some(
			(owner) => owner.user_id === user.sub && canRead(owner.permission_level)
		)
	);
}
