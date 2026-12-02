import { flushSync } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { m } from '#lib/paraglide/messages.js';
import { auditEvent } from '#lib/testing/audit.ts';
import { renderWithServices } from '#lib/testing/render.ts';
import type { EventFilterForm } from './audit-filters';
import AuditEventsPage from './+page.svelte';

const { appPage } = vi.hoisted(() => ({
	appPage: { url: new URL('http://localhost/admin/audit?action=report_template.') }
}));
vi.mock('$app/state', () => ({ page: appPage }));

const FORM: EventFilterForm = {
	from: '',
	to: '',
	actor_email: '',
	action: 'report_template.',
	outcome: '',
	client: '',
	dev_eui: '',
	org_id: '',
	request_id: '',
	include_session_refresh: false
};

let view: ReturnType<typeof renderWithServices> | undefined;
afterEach(() => view?.unmount());

function render(data: Record<string, unknown>) {
	view = renderWithServices(AuditEventsPage, {
		props: {
			data: { form: FORM, invalid: [], events: [], next: null, loadFailed: false, ...data }
		} as never
	});
	flushSync();
}

describe('/admin/audit page', () => {
	it('lists events in the audit table, each linked to its request', () => {
		render({
			events: [
				auditEvent(),
				auditEvent({
					id: 2,
					action: 'auth.login',
					outcome: 'denied',
					actor_email: null,
					target_type: null,
					request_id: null,
					dev_eui: '2CF7F1C071900081'
				}),
				auditEvent({ id: 3, action: 'device.delete', outcome: 'failed' })
			],
			next: { before_at: '2026-11-23T00:00:00Z', before_id: 3 }
		});

		const rows = [...document.querySelectorAll('tbody tr')];
		expect(rows).toHaveLength(3);
		expect(rows[0].textContent).toContain('op@farm.jp');
		expect(rows[0].textContent).toContain('report_template.update');
		expect(rows[0].textContent).toContain(m.admin_audit_op_update());
		expect(rows[0].textContent).toContain('198.51.100.9');
		expect(rows[1].textContent).toContain(m.admin_audit_unknown_actor());
		expect(rows[1].textContent).toContain(m.admin_audit_outcome_denied());
		expect(rows[1].textContent).toContain('2CF7F1C071900081');
		expect(rows[2].textContent).toContain(m.admin_audit_outcome_failed());
		expect(rows[2].textContent).toContain(m.admin_audit_op_delete());

		const requests = [...document.querySelectorAll('a[href^="/admin/audit/requests/"]')];
		expect(requests.map((a) => a.getAttribute('href'))).toEqual([
			'/admin/audit/requests/11111111-1111-4111-8111-111111111111',
			'/admin/audit/requests/11111111-1111-4111-8111-111111111111'
		]);

		const older = [...document.querySelectorAll('a')].find((a) =>
			a.textContent?.includes(m.admin_audit_load_more())
		);
		expect(older?.getAttribute('href')).toBe(
			'/admin/audit?action=report_template.&before_at=2026-11-23T00%3A00%3A00Z&before_id=3'
		);
		const exportLink = [...document.querySelectorAll('a')].find(
			(a) => a.textContent?.trim() === m.admin_audit_export()
		);
		expect(exportLink?.getAttribute('href')).toBe('/admin/audit/export?action=report_template.');
	});

	it('says when nothing matches, when filters were ignored, and when loading failed', () => {
		render({ invalid: ['dev_eui'] });
		expect(document.body.textContent).toContain(m.admin_audit_empty());
		expect(document.body.textContent).toContain(
			m.admin_audit_invalid_filters({ fields: 'dev_eui' })
		);
		view?.unmount();

		render({ loadFailed: true });
		expect(document.body.textContent).toContain(m.admin_audit_load_failed());
	});
});
