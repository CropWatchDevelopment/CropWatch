import { isStaffEmail } from '#lib/utils/is-staff.ts';
import { error, redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// One request: the action it performed and every database row it changed.
export const load: PageServerLoad = async ({ locals, params }) => {
	if (!locals.jwtString || !isStaffEmail(locals.jwt?.email)) {
		redirect(303, '/');
	}
	if (!UUID.test(params.requestId)) {
		error(404, 'Not found');
	}

	try {
		const trail = await locals.services.audit.getRequestTrail(params.requestId);
		return { requestId: params.requestId, trail, loadFailed: false };
	} catch (err) {
		console.error('Failed to load audit request trail:', err);
		return { requestId: params.requestId, trail: null, loadFailed: true };
	}
};
