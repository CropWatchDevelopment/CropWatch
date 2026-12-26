import { isRedirect } from '@sveltejs/kit';
import { expect, it } from 'vitest';
import { testEvent, testLocals } from '#lib/testing/server.ts';
import { load } from './+page.server';

type LoadEvent = Parameters<typeof load>[0];

it('opens the admin page on its first tab', () => {
	let thrown: unknown;
	try {
		void load(testEvent<LoadEvent>({ locals: testLocals() }));
	} catch (error) {
		thrown = error;
	}

	expect(isRedirect(thrown)).toBe(true);
	expect(thrown).toMatchObject({ status: 303, location: '/admin/billing' });
});
