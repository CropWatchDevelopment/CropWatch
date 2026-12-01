import { isRedirect } from '@sveltejs/kit';
import { describe, expect, it, vi } from 'vitest';
import type { IJWT } from '#lib/interfaces/jwt.interface.ts';
import { auditRowChange } from '#lib/testing/audit.ts';
import { TEST_USER_ID, testEvent, testLocals } from '#lib/testing/server.ts';
import { load } from './+page.server';

type LoadEvent = Parameters<typeof load>[0];

const staff = () =>
	testLocals({ jwt: { sub: TEST_USER_ID, email: 'ops@cropwatch.io', exp: 4102444800 } as IJWT });

describe('/admin/audit/changes load', () => {
	it('sends customers home', async () => {
		const customer = testLocals({
			jwt: { sub: TEST_USER_ID, email: 'grower@farm.jp', exp: 4102444800 } as IJWT
		});
		await expect(load(testEvent<LoadEvent>({ locals: customer }))).rejects.toSatisfy(isRedirect);
	});

	it('searches row changes with the URL filters', async () => {
		const locals = staff();
		locals.services.audit.searchRowChanges.mockResolvedValue({
			items: [auditRowChange()],
			next: null
		});

		const data = await load(
			testEvent<LoadEvent>({
				locals,
				url: 'http://localhost/admin/audit/changes?template_id=6&without_request=true'
			})
		);

		expect(locals.services.audit.searchRowChanges).toHaveBeenCalledWith(
			expect.objectContaining({ template_id: 6, without_request: true })
		);
		expect(data).toMatchObject({ changes: [auditRowChange()], loadFailed: false });
	});

	it('reports a failed search', async () => {
		const locals = staff();
		locals.services.audit.searchRowChanges.mockRejectedValue(new Error('down'));
		vi.spyOn(console, 'error').mockImplementation(() => {});
		await expect(
			load(testEvent<LoadEvent>({ locals, url: 'http://localhost/admin/audit/changes' }))
		).resolves.toMatchObject({ changes: [], loadFailed: true });
	});
});
