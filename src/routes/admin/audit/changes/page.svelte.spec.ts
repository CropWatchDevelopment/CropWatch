import { flushSync } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { m } from '#lib/paraglide/messages.js';
import { auditRowChange } from '#lib/testing/audit.ts';
import { renderWithServices } from '#lib/testing/render.ts';
import type { RowChangeFilterForm } from '../audit-filters';
import AuditChangesPage from './+page.svelte';

const { appPage } = vi.hoisted(() => ({
	appPage: { url: new URL('http://localhost/admin/audit/changes?template_id=6') }
}));
vi.mock('$app/state', () => ({ page: appPage }));

const FORM: RowChangeFilterForm = {
	from: '',
	to: '',
	table_name: '',
	op: '',
	template_id: '6',
	dev_eui: '',
	org_id: '',
	request_id: '',
	without_request: false
};

let view: ReturnType<typeof renderWithServices> | undefined;
afterEach(() => view?.unmount());

function render(data: Record<string, unknown>) {
	view = renderWithServices(AuditChangesPage, {
		props: {
			data: { form: FORM, invalid: [], changes: [], next: null, loadFailed: false, ...data }
		} as never
	});
	flushSync();
}

describe('/admin/audit/changes page', () => {
	it('shows each change in the audit table with its old and new values', () => {
		render({
			changes: [
				auditRowChange(),
				auditRowChange({
					id: 2,
					op: 'UPDATE',
					table_name: 'cw_report_templates',
					old_values: { name: '第１冷却槽（細田ブランチング）' },
					new_values: { name: '第１冷却槽' },
					changed_columns: ['name']
				}),
				auditRowChange({
					id: 3,
					op: 'INSERT',
					request_id: null,
					source: 'sql-ops',
					actor_email: null,
					actor_label: 'kevin',
					reason: 'fix.sql',
					old_values: null,
					new_values: { id: 30 }
				})
			],
			next: { before_at: '2026-11-23T00:00:00Z', before_id: 3 }
		});

		const rows = [...document.querySelectorAll('tr.audit-change')];
		expect(rows).toHaveLength(3);
		expect(rows[0].textContent).toContain(m.admin_audit_op_delete());
		expect(rows[0].querySelector('del')?.textContent).toBe('8');
		expect(rows[0].textContent).toContain('警戒温度');
		expect(rows[1].querySelector('del')?.textContent).toBe('第１冷却槽（細田ブランチング）');
		expect(rows[1].querySelector('ins')?.textContent).toBe('第１冷却槽');
		expect(rows[2].textContent?.replace(/\s+/g, ' ')).toContain('kevin sql-ops · fix.sql');
		expect(rows[2].querySelector('a')).toBeNull();
		expect(rows[0].querySelector('a')?.getAttribute('href')).toBe(
			'/admin/audit/requests/11111111-1111-4111-8111-111111111111'
		);
		// The change filter speaks CRUD too.
		expect(document.body.textContent).not.toContain('Added');
		expect(document.body.textContent).toContain(m.admin_audit_load_more());
	});

	it('handles empty, ignored filters and failures', () => {
		render({ invalid: ['table_name'] });
		expect(document.body.textContent).toContain(m.admin_audit_empty());
		expect(document.body.textContent).toContain('table_name');
		view?.unmount();
		render({ loadFailed: true });
		expect(document.body.textContent).toContain(m.admin_audit_load_failed());
	});
});
