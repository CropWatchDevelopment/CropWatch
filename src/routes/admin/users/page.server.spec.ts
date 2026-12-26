import { isRedirect } from '@sveltejs/kit';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { IJWT } from '#lib/interfaces/jwt.interface.ts';
import { adminUser } from '#lib/testing/admin-users.ts';
import { TEST_USER_ID, testEvent, testLocals, type TestLocals } from '#lib/testing/server.ts';
import { load } from './+page.server';

type LoadEvent = Parameters<typeof load>[0];

const signedInAs = (email: string) =>
	testLocals({ jwt: { sub: TEST_USER_ID, email, exp: 4102444800 } as IJWT });
const run = async (locals: TestLocals) => load(testEvent<LoadEvent>({ locals }));

afterEach(() => vi.restoreAllMocks());

describe('/admin/users load', () => {
	it('sends customers and signed-out visitors home, without asking the API', async () => {
		for (const locals of [signedInAs('grower@farm.jp'), testLocals({ jwtString: null })]) {
			const thrown = await run(locals).catch((error: unknown) => error);

			expect(isRedirect(thrown)).toBe(true);
			expect(thrown).toMatchObject({ status: 303, location: '/' });
			expect(locals.services.adminUsers.listUsers).not.toHaveBeenCalled();
		}
	});

	it('lists the users for staff, in the order of the API', async () => {
		const locals = signedInAs('ops@cropwatch.io');
		const users = [adminUser({ userId: 'b' }), adminUser({ userId: 'a' })];
		locals.services.adminUsers.listUsers.mockResolvedValue(users);

		await expect(run(locals)).resolves.toEqual({ users, loadFailed: false });
	});

	it('says when the users could not be loaded', async () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		const locals = signedInAs('ops@cropwatch.io');
		locals.services.adminUsers.listUsers.mockRejectedValue(new Error('API down'));

		await expect(run(locals)).resolves.toEqual({ users: [], loadFailed: true });
		expect(error).toHaveBeenCalledWith('Failed to load the users:', expect.any(Error));
	});
});
