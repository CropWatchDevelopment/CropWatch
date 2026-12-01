import { isHttpError } from '@sveltejs/kit';
import { describe, expect, it } from 'vitest';
import { ApiError } from '#lib/api/api-error.ts';
import type { IJWT } from '#lib/interfaces/jwt.interface.ts';
import { TEST_USER_ID, testEvent, testLocals } from '#lib/testing/server.ts';
import { GET } from './+server';

type GetEvent = Parameters<typeof GET>[0];

const staff = () =>
	testLocals({ jwt: { sub: TEST_USER_ID, email: 'ops@cropwatch.io', exp: 4102444800 } as IJWT });

describe('/admin/audit/export', () => {
	it('refuses customers', async () => {
		const customer = testLocals({
			jwt: { sub: TEST_USER_ID, email: 'grower@farm.jp', exp: 4102444800 } as IJWT
		});
		await expect(GET(testEvent<GetEvent>({ locals: customer }))).rejects.toSatisfy(isHttpError);
	});

	it('downloads every match as CSV, without the page cursor', async () => {
		const locals = staff();
		locals.services.audit.exportEventsCsv.mockResolvedValue('﻿occurred_at,action\r\n');

		const response = await GET(
			testEvent<GetEvent>({
				locals,
				url: 'http://localhost/admin/audit/export?action=auth.&before_id=5&before_at=2026-11-24T00:00:00Z'
			})
		);

		expect(locals.services.audit.exportEventsCsv).toHaveBeenCalledWith({ action: 'auth.' });
		expect(response.headers.get('content-type')).toBe('text/csv; charset=utf-8');
		expect(response.headers.get('content-disposition')).toMatch(
			/^attachment; filename="audit-events-\d{4}-\d{2}-\d{2}\.csv"$/
		);
		expect(await response.text()).toContain('occurred_at,action');
	});

	it('passes on the API error', async () => {
		const locals = staff();
		locals.services.audit.exportEventsCsv.mockRejectedValue(
			new ApiError(403, 'Forbidden', { url: 'x', payload: { message: 'Staff only' } })
		);
		await expect(
			GET(testEvent<GetEvent>({ locals, url: 'http://localhost/admin/audit/export' }))
		).rejects.toSatisfy((e: unknown) => isHttpError(e) && e.status === 403);
	});
});
