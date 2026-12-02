import { flushSync } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import type { AuditRowChangeDto } from '#lib/api/api.dtos.ts';
import { m } from '#lib/paraglide/messages.js';
import { AUDIT_REQUEST_ID, auditRowChange } from '#lib/testing/audit.ts';
import { renderWithServices } from '#lib/testing/render.ts';
import AuditChangeTable from './AuditChangeTable.svelte';

let view: ReturnType<typeof renderWithServices> | undefined;
afterEach(() => view?.unmount());

function render(changes: AuditRowChangeDto[], showRequest?: boolean) {
	view = renderWithServices(AuditChangeTable, { props: { changes, showRequest } });
	flushSync();
	return [...document.querySelectorAll<HTMLTableRowElement>('tr.audit-change')];
}

/** A row's cells by column header. */
function cells(row: HTMLTableRowElement): Record<string, HTMLElement> {
	return Object.fromEntries(
		[...row.querySelectorAll<HTMLElement>('td')].map((td) => [td.dataset.label, td])
	);
}

const text = (el: Element | null | undefined) => el?.textContent?.replace(/\s+/g, ' ').trim();

describe('AuditChangeTable', () => {
	it('heads the columns operation, change, user, item, ID and request', () => {
		render([auditRowChange()]);
		expect([...document.querySelectorAll('th')].map((th) => text(th))).toEqual([
			m.admin_audit_col_time(),
			m.admin_audit_col_operation(),
			m.admin_audit_col_change(),
			m.admin_audit_col_user(),
			m.admin_audit_col_item(),
			m.admin_audit_col_id(),
			m.admin_audit_col_request()
		]);
	});

	it('shows an update as each changed field going from old to new', () => {
		const [row] = render([
			auditRowChange({
				op: 'UPDATE',
				table_name: 'cw_report_templates',
				row_key: { id: 6 },
				old_values: { name: '第１冷却槽（細田ブランチング）', note: null },
				new_values: { name: '第１冷却槽', note: 'checked' },
				changed_columns: ['name', 'note']
			})
		]);
		const cell = cells(row);

		expect(text(cell[m.admin_audit_col_operation()])).toBe(m.admin_audit_op_update());
		const fields = [...cell[m.admin_audit_col_change()].querySelectorAll('dt')].map(text);
		expect(fields).toEqual(['name', 'note']);
		const [name, note] = [...cell[m.admin_audit_col_change()].querySelectorAll('dd')];
		expect(text(name.querySelector('del'))).toBe('第１冷却槽（細田ブランチング）');
		expect(text(name.querySelector('ins'))).toBe('第１冷却槽');
		expect(name.textContent).toContain(m.admin_audit_changed_to());
		// Nothing before: a dash, not a struck-out value.
		expect(note.querySelector('del')).toBeNull();
		expect(text(note.querySelector('ins'))).toBe('checked');
		expect(text(cell[m.admin_audit_col_item()])).toContain('cw_report_templates');
		expect(text(cell[m.admin_audit_col_id()])).toBe('6');
	});

	it('shows a delete as the values that went, struck out', () => {
		const [row] = render([auditRowChange()]);
		const change = cells(row)[m.admin_audit_col_change()];

		expect(text(cells(row)[m.admin_audit_col_operation()])).toBe(m.admin_audit_op_delete());
		expect(change.querySelectorAll('ins')).toHaveLength(0);
		expect([...change.querySelectorAll('del')].map(text)).toEqual(['8', '警戒温度', '90', '93']);
	});

	it('shows a create as the values that arrived, and folds the fields past four', () => {
		const [row] = render([
			auditRowChange({
				op: 'INSERT',
				old_values: null,
				new_values: { id: 30, name: '警戒温度', min: 90, max: 93, unit: '°C', sort: 2 }
			})
		]);
		const change = cells(row)[m.admin_audit_col_change()];

		expect(text(cells(row)[m.admin_audit_col_operation()])).toBe(m.admin_audit_op_create());
		expect(change.querySelectorAll('del')).toHaveLength(0);
		expect(change.querySelectorAll(':scope > .audit-cell > dl > dt')).toHaveLength(4);
		const more = change.querySelector('details')!;
		expect(text(more.querySelector('summary'))).toBe(m.admin_audit_more_fields({ count: '2' }));
		expect([...more.querySelectorAll('dt')].map(text)).toEqual(['unit', 'sort']);
	});

	it('shows a dash for a change that names no fields', () => {
		const [row] = render([
			auditRowChange({ op: 'UPDATE', old_values: null, new_values: null, changed_columns: [] })
		]);
		expect(text(cells(row)[m.admin_audit_col_change()])).toBe('—');
	});

	it('names who made the change, from where, and what it belonged to', () => {
		const [app, sql] = render([
			auditRowChange({ dev_eui: '2CF7F1C071900081', location_id: 12 }),
			auditRowChange({
				id: 2,
				request_id: null,
				source: 'sql-ops',
				actor_email: null,
				actor_label: 'kevin',
				reason: 'fix.sql',
				template_id: null
			})
		]);

		expect(text(cells(app)[m.admin_audit_col_user()])).toBe('op@farm.jp api');
		expect(text(cells(app)[m.admin_audit_col_item()])).toBe(
			`cw_report_template_alert_points ${m.admin_audit_template_ref({ id: '6' })} · 2CF7F1C071900081 · ${m.admin_audit_location_ref({ id: '12' })}`
		);
		expect(text(cells(sql)[m.admin_audit_col_user()])).toBe('kevin sql-ops · fix.sql');
		expect(text(cells(sql)[m.admin_audit_col_item()])).toBe('cw_report_template_alert_points');
		expect(text(cells(sql)[m.admin_audit_col_request()])).toBe('—');
	});

	it('falls back to the database role, then to unknown, for who', () => {
		const [role, nobody] = render([
			auditRowChange({ actor_email: null, actor_label: null, db_role: 'postgres' }),
			auditRowChange({ id: 2, actor_email: null, actor_label: null, db_role: null })
		]);
		expect(text(cells(role)[m.admin_audit_col_user()])).toContain('postgres');
		expect(text(cells(nobody)[m.admin_audit_col_user()])).toContain(m.admin_audit_unknown_actor());
	});

	it('links the short request id to the request and copies the full one', () => {
		const [row] = render([auditRowChange()]);
		const request = cells(row)[m.admin_audit_col_request()];
		const link = request.querySelector('a')!;

		expect(text(link)).toBe('11111111');
		expect(link.getAttribute('href')).toBe(`/admin/audit/requests/${AUDIT_REQUEST_ID}`);
		expect(link.getAttribute('aria-label')).toBe(
			m.admin_audit_request_title({ id: AUDIT_REQUEST_ID })
		);
		expect(request.querySelector('button')).not.toBeNull();
	});

	it('leaves the request column out on a request’s own page', () => {
		const [row] = render([auditRowChange()], false);
		expect(document.querySelectorAll('th')).toHaveLength(6);
		expect(cells(row)[m.admin_audit_col_request()]).toBeUndefined();
	});
});
