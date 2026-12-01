import { isHttpError, isRedirect } from '@sveltejs/kit';
import { describe, expect, it, vi } from 'vitest';
import type { IJWT } from '#lib/interfaces/jwt.interface.ts';
import { AUDIT_REQUEST_ID, auditEvent, auditRowChange } from '#lib/testing/audit.ts';
import { TEST_USER_ID, testEvent, testLocals } from '#lib/testing/server.ts';
import { load } from './+page.server';

type LoadEvent = Parameters<typeof load>[0];

const staff = () =>
	testLocals({ jwt: { sub: TEST_USER_ID, email: 'ops@cropwatch.io', exp: 4102444800 } as IJWT });

describe('/admin/audit/requests/[requestId] load', () => {
	it('sends customers home and refuses a malformed id', async () => {
		const customer = testLocals({
			jwt: { sub: TEST_USER_ID, email: 'grower@farm.jp', exp: 4102444800 } as IJWT
		});
		await expect(
			load(testEvent<LoadEvent>({ locals: customer, params: { requestId: AUDIT_REQUEST_ID } }))
		).rejects.toSatisfy(isRedirect);
		await expect(
			load(testEvent<LoadEvent>({ locals: staff(), params: { requestId: 'nope' } }))
		).rejects.toSatisfy(isHttpError);
	});

	it('loads the trail', async () => {
		const locals = staff();
		const trail = { events: [auditEvent()], row_changes: [auditRowChange()] };
		locals.services.audit.getRequestTrail.mockResolvedValue(trail);

		await expect(
			load(testEvent<LoadEvent>({ locals, params: { requestId: AUDIT_REQUEST_ID } }))
		).resolves.toEqual({ requestId: AUDIT_REQUEST_ID, trail, loadFailed: false });
		expect(locals.services.audit.getRequestTrail).toHaveBeenCalledWith(AUDIT_REQUEST_ID);
	});

	it('reports a failure', async () => {
		const locals = staff();
		locals.services.audit.getRequestTrail.mockRejectedValue(new Error('down'));
		vi.spyOn(console, 'error').mockImplementation(() => {});
		await expect(
			load(testEvent<LoadEvent>({ locals, params: { requestId: AUDIT_REQUEST_ID } }))
		).resolves.toMatchObject({ trail: null, loadFailed: true });
	});
});
