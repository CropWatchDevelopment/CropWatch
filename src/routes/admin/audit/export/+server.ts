import { apiErrorMessage, apiErrorStatus } from '#lib/api/api-error.ts';
import { m } from '#lib/paraglide/messages.js';
import { isStaffEmail } from '#lib/utils/is-staff.ts';
import { error } from '@sveltejs/kit';
import { readEventFilters } from '../audit-filters';
import type { RequestHandler } from './$types';

/** The actions search as a CSV download (up to 10,000 rows; the API records the export). */
export const GET: RequestHandler = async ({ locals, url }) => {
	if (!locals.jwtString || !isStaffEmail(locals.jwt?.email)) {
		error(403, m.error_forbidden_description());
	}

	// Every match, not one page of it.
	const filters = {
		...readEventFilters(url.searchParams).query,
		before_at: undefined,
		before_id: undefined,
		limit: undefined
	};
	try {
		const csv = await locals.services.audit.exportEventsCsv(filters);
		const day = new Date().toISOString().slice(0, 10);
		return new Response(csv, {
			headers: {
				'content-type': 'text/csv; charset=utf-8',
				'content-disposition': `attachment; filename="audit-events-${day}.csv"`
			}
		});
	} catch (err) {
		error(apiErrorStatus(err), apiErrorMessage(err, m.generic_error()));
	}
};
