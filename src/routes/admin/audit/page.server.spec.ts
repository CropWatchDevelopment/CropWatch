import { isRedirect } from '@sveltejs/kit';
import { describe, expect, it, vi } from 'vitest';
import type { IJWT } from '#lib/interfaces/jwt.interface.ts';
import { auditEvent } from '#lib/testing/audit.ts';
import { TEST_USER_ID, testEvent, testLocals } from '#lib/testing/server.ts';
import { AUDIT_PAGE_SIZE } from './audit-filters';
import { load } from './+page.server';

type LoadEvent = Parameters<typeof load>[0];

const staff = () =>
	testLocals({ jwt: { sub: TEST_USER_ID, email: 'ops@cropwatch.io', exp: 4102444800 } as IJWT });

async function redirected(run: () => unknown): Promise<boolean> {
	try {
		await run();
		return false;
	} catch (error) {
		return isRedirect(error);
	}
}

describe('/admin/audit load', () => {
	it('sends customers and signed-out visitors home', async () => {
		const customer = testLocals({
			jwt: { sub: TEST_USER_ID, email: 'grower@farm.jp', exp: 4102444800 } as IJWT
		});
		expect(await redirected(() => load(testEvent<LoadEvent>({ locals: customer })))).toBe(true);
		expect(
			await redirected(() =>
				load(testEvent<LoadEvent>({ locals: testLocals({ jwtString: null }) }))
			)
		).toBe(true);
		expect(customer.services.audit.searchEvents).not.toHaveBeenCalled();
	});

	it('searches with the URL filters', async () => {
		const locals = staff();
		const next = { before_at: '2026-11-23T00:00:00Z', before_id: 3 };
		locals.services.audit.searchEvents.mockResolvedValue({ items: [auditEvent()], next });

		const data = await load(
			testEvent<LoadEvent>({
				locals,
				url: 'http://localhost/admin/audit?action=report_template.&dev_eui=nope'
			})
		);

		expect(locals.services.audit.searchEvents).toHaveBeenCalledWith(
			expect.objectContaining({ action: 'report_template.', limit: AUDIT_PAGE_SIZE })
		);
		expect(data).toMatchObject({
			events: [auditEvent()],
			next,
			loadFailed: false,
			invalid: ['dev_eui']
		});
	});

	it('reports a failed search', async () => {
		const locals = staff();
		locals.services.audit.searchEvents.mockRejectedValue(new Error('down'));
		vi.spyOn(console, 'error').mockImplementation(() => {});

		const data = await load(testEvent<LoadEvent>({ locals, url: 'http://localhost/admin/audit' }));
		expect(data).toMatchObject({ events: [], next: null, loadFailed: true });
	});
});
