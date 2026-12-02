import { flushSync } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { m } from '#lib/paraglide/messages.js';
import { AUDIT_REQUEST_ID, auditEvent, auditRowChange } from '#lib/testing/audit.ts';
import { renderWithServices } from '#lib/testing/render.ts';
import AuditRequestPage from './+page.svelte';

const { goto } = vi.hoisted(() => ({ goto: vi.fn() }));
vi.mock('$app/navigation', () => ({ goto }));

let view: ReturnType<typeof renderWithServices> | undefined;
afterEach(() => view?.unmount());

function render(data: Record<string, unknown>) {
	view = renderWithServices(AuditRequestPage, {
		props: { data: { requestId: AUDIT_REQUEST_ID, loadFailed: false, ...data } } as never
	});
	flushSync();
}

describe('/admin/audit/requests/[requestId] page', () => {
	it('shows the action, a per-table summary and every changed row', () => {
		render({
			trail: {
				events: [auditEvent()],
				row_changes: [auditRowChange(), auditRowChange({ id: 2, row_key: { id: 25 } })]
			}
		});

		expect(document.body.textContent).toContain('report_template.update');
		expect(document.body.textContent).toContain('op@farm.jp (user)');
		expect(document.body.textContent).toContain('web · 198.51.100.9 · Mozilla/5.0');
		expect(document.body.textContent).toContain(
			m.admin_audit_request_summary_line({
				table: 'cw_report_template_alert_points',
				added: '0',
				changed: '0',
				removed: '2'
			})
		);
		expect(document.querySelectorAll('tr.audit-change')).toHaveLength(2);
		// Every row is this request's: no request column.
		expect(document.body.textContent).not.toContain(m.admin_audit_col_request());
		expect(document.body.textContent).toContain(m.admin_audit_op_update());

		const back = [...document.querySelectorAll('button')].find((b) =>
			b.textContent?.includes(m.action_back())
		);
		back?.click();
		expect(goto).toHaveBeenCalledWith('/admin/audit');
	});

	it('says when a request changed nothing, has no record, or failed to load', () => {
		render({
			trail: { events: [auditEvent({ target_type: null, target_id: null })], row_changes: [] }
		});
		expect(document.body.textContent).toContain(m.admin_audit_request_no_changes());
		view?.unmount();

		render({ trail: { events: [], row_changes: [] } });
		expect(document.body.textContent).toContain(m.admin_audit_request_not_found());
		view?.unmount();

		render({ trail: null, loadFailed: true });
		expect(document.body.textContent).toContain(m.admin_audit_load_failed());
	});
});
