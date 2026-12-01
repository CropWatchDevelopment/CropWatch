import { isStaffEmail } from '#lib/utils/is-staff.ts';
import { redirect } from '@sveltejs/kit';
import { readEventFilters } from './audit-filters';
import type { PageServerLoad } from './$types';

// Visibility only: the API's StaffGuard is the enforcement point. The page is a
// search: its filters live in the URL, so a result can be bookmarked and shared.
export const load: PageServerLoad = async ({ locals, url }) => {
	if (!locals.jwtString || !isStaffEmail(locals.jwt?.email)) {
		redirect(303, '/');
	}

	const { form, query, invalid } = readEventFilters(url.searchParams);
	try {
		const page = await locals.services.audit.searchEvents(query);
		return { form, invalid, events: page.items, next: page.next, loadFailed: false };
	} catch (err) {
		console.error('Failed to load audit events:', err);
		return { form, invalid, events: [], next: null, loadFailed: true };
	}
};
