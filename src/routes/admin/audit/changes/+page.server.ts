import { isStaffEmail } from '#lib/utils/is-staff.ts';
import { redirect } from '@sveltejs/kit';
import { readRowChangeFilters } from '../audit-filters';
import type { PageServerLoad } from './$types';

// Visibility only: the API's StaffGuard is the enforcement point.
export const load: PageServerLoad = async ({ locals, url }) => {
	if (!locals.jwtString || !isStaffEmail(locals.jwt?.email)) {
		redirect(303, '/');
	}

	const { form, query, invalid } = readRowChangeFilters(url.searchParams);
	try {
		const page = await locals.services.audit.searchRowChanges(query);
		return { form, invalid, changes: page.items, next: page.next, loadFailed: false };
	} catch (err) {
		console.error('Failed to load audit row changes:', err);
		return { form, invalid, changes: [], next: null, loadFailed: true };
	}
};
