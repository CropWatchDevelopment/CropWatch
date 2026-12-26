import { isStaffEmail } from '#lib/utils/is-staff.ts';
import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

// Visibility only: the API's StaffGuard is the enforcement point.
export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.jwtString || !isStaffEmail(locals.jwt?.email)) {
		redirect(303, '/');
	}

	try {
		return { users: await locals.services.adminUsers.listUsers(), loadFailed: false };
	} catch (err) {
		console.error('Failed to load the users:', err);
		return { users: [], loadFailed: true };
	}
};
