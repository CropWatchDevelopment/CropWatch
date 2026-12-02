import { flushSync } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import type { AuditEventDto } from '#lib/api/api.dtos.ts';
import { m } from '#lib/paraglide/messages.js';
import { AUDIT_REQUEST_ID, auditEvent } from '#lib/testing/audit.ts';
import { renderWithServices } from '#lib/testing/render.ts';
import AuditEventTable from './AuditEventTable.svelte';

let view: ReturnType<typeof renderWithServices> | undefined;
afterEach(() => view?.unmount());

function render(events: AuditEventDto[]) {
	view = renderWithServices(AuditEventTable, { props: { events } });
	flushSync();
	return [...document.querySelectorAll<HTMLTableRowElement>('tr.audit-event')].map((row) =>
		Object.fromEntries(
			[...row.querySelectorAll<HTMLElement>('td')].map((td) => [
				td.dataset.label,
				td.textContent?.replace(/\s+/g, ' ').trim()
			])
		)
	);
}

describe('AuditEventTable', () => {
	it('shows the operation, action, user, item, ID and request of an action', () => {
		const [row] = render([auditEvent()]);

		expect(row[m.admin_audit_col_operation()]).toBe(m.admin_audit_op_update());
		expect(row[m.admin_audit_col_action()]).toBe(
			`report_template.update ${m.admin_audit_outcome_success()} · 200`
		);
		expect(row[m.admin_audit_col_user()]).toBe('op@farm.jp user · web · 198.51.100.9');
		expect(row[m.admin_audit_col_item()]).toBe('report_template');
		expect(row[m.admin_audit_col_id()]).toBe('6');
		expect(row[m.admin_audit_col_request()]).toContain('11111111');
		expect(
			document.querySelector(`a[href="/admin/audit/requests/${AUDIT_REQUEST_ID}"]`)
		).not.toBeNull();
	});

	it('marks a denied or failed action with a chip and its status code', () => {
		const [denied, failed] = render([
			auditEvent({ outcome: 'denied', status_code: 403 }),
			auditEvent({ id: 2, outcome: 'failed', status_code: null })
		]);

		expect(denied[m.admin_audit_col_action()]).toBe(
			`report_template.update ${m.admin_audit_outcome_denied()} 403`
		);
		expect(failed[m.admin_audit_col_action()]).toBe(
			`report_template.update ${m.admin_audit_outcome_failed()}`
		);
	});

	it('shows dashes where an action has no operation, target or request', () => {
		const [login] = render([
			auditEvent({
				action: 'auth.login',
				http_method: 'POST',
				actor_email: null,
				actor_type: 'anonymous',
				client: null,
				ip: null,
				target_type: null,
				target_id: null,
				request_id: null,
				status_code: null
			})
		]);

		expect(login[m.admin_audit_col_operation()]).toBe('—');
		expect(login[m.admin_audit_col_action()]).toBe(`auth.login ${m.admin_audit_outcome_success()}`);
		expect(login[m.admin_audit_col_user()]).toBe(`${m.admin_audit_unknown_actor()} anonymous`);
		expect(login[m.admin_audit_col_item()]).toBe('—');
		expect(login[m.admin_audit_col_id()]).toBe('—');
		expect(login[m.admin_audit_col_request()]).toBe('—');
	});

	it('adds the device and location an action touched under its item', () => {
		const [onDevice, devicePage, byDevice] = render([
			auditEvent({ dev_eui: '2CF7F1C071900081', location_id: 12 }),
			auditEvent({
				id: 2,
				target_type: 'device',
				target_id: '2CF7F1C071900081',
				dev_eui: '2CF7F1C071900081'
			}),
			auditEvent({ id: 3, target_type: null, target_id: null, dev_eui: '2CF7F1C071900081' })
		]);

		expect(onDevice[m.admin_audit_col_item()]).toBe(
			`report_template 2CF7F1C071900081 · ${m.admin_audit_location_ref({ id: '12' })}`
		);
		// The DevEUI is the target itself: not repeated.
		expect(devicePage[m.admin_audit_col_item()]).toBe('device');
		expect(byDevice[m.admin_audit_col_item()]).toBe('2CF7F1C071900081');
	});
});
