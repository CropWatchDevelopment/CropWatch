import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

// The Admin page opens on its first tab.
export const load: PageServerLoad = () => redirect(303, '/admin/billing');
