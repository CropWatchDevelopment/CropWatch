import { describe, expect, it } from 'vitest';
import { auditRowChange as rowChange } from '#lib/testing/audit.ts';
import {
	eventOperation,
	fieldChanges,
	formatAuditValue,
	formatRowKey,
	ROW_CHANGE_OPERATION,
	shortRequestId,
	summarizeRowChanges
} from './audit-format';

describe('formatAuditValue', () => {
	it('shows missing as a dash, text as is, the rest as JSON', () => {
		expect(formatAuditValue(null)).toBe('—');
		expect(formatAuditValue(undefined)).toBe('—');
		expect(formatAuditValue('第１冷却槽')).toBe('第１冷却槽');
		expect(formatAuditValue(90)).toBe('90');
		expect(formatAuditValue({ id: 8 })).toBe('{"id":8}');
	});
});

describe('fieldChanges', () => {
	it('lists every old column for a removal and every new one for an addition', () => {
		expect(fieldChanges(rowChange()).map((f) => [f.column, f.before, f.after])).toEqual([
			['id', 8, undefined],
			['name', '警戒温度', undefined],
			['min', 90, undefined],
			['max', 93, undefined]
		]);
		expect(
			fieldChanges(rowChange({ op: 'INSERT', old_values: null, new_values: { id: 9 } }))
		).toEqual([{ column: 'id', before: undefined, after: 9 }]);
	});

	it('lists only the changed columns of an update', () => {
		const change = rowChange({
			op: 'UPDATE',
			old_values: { name: '第１冷却槽（細田ブランチング）' },
			new_values: { name: '第１冷却槽' },
			changed_columns: ['name']
		});
		expect(fieldChanges(change)).toEqual([
			{ column: 'name', before: '第１冷却槽（細田ブランチング）', after: '第１冷却槽' }
		]);
		expect(fieldChanges({ ...change, changed_columns: null })).toHaveLength(1);
	});
});

describe('summarizeRowChanges', () => {
	it('counts additions, changes and removals per table', () => {
		expect(
			summarizeRowChanges([
				rowChange(),
				rowChange({ id: 2 }),
				rowChange({ id: 3, table_name: 'cw_report_template_recipients', op: 'INSERT' }),
				rowChange({ id: 4, table_name: 'cw_report_templates', op: 'UPDATE' })
			])
		).toEqual([
			{ table: 'cw_report_template_alert_points', added: 0, changed: 0, removed: 2 },
			{ table: 'cw_report_template_recipients', added: 1, changed: 0, removed: 0 },
			{ table: 'cw_report_templates', added: 0, changed: 1, removed: 0 }
		]);
	});
});

describe('eventOperation', () => {
	it.each([
		['report_template.create', 'POST', 'create'],
		['report.download', 'GET', 'read'],
		['rule.view', null, 'read'],
		['report_template.update', 'PATCH', 'update'],
		['org.member_suspend', 'POST', 'update'],
		['device.delete', 'DELETE', 'delete'],
		// The last word that means something decides.
		['org.invite_revoke', 'POST', 'delete'],
		['org.unlink_child', 'POST', 'delete'],
		['push.remove_device', 'POST', 'delete']
	] as const)('reads %s (%s) as %s', (action, http_method, operation) => {
		expect(eventOperation({ action, http_method })).toBe(operation);
	});

	it('falls back to the HTTP method when the verb says nothing', () => {
		expect(eventOperation({ action: 'relay.status_request', http_method: 'get' })).toBe('read');
		expect(eventOperation({ action: 'thing.poke', http_method: 'PUT' })).toBe('update');
		expect(eventOperation({ action: 'thing.poke', http_method: 'DELETE' })).toBe('delete');
	});

	it('gives no operation for a login or a POST that is not a create', () => {
		expect(eventOperation({ action: 'auth.login', http_method: 'POST' })).toBeNull();
		expect(eventOperation({ action: 'supabase.logout', http_method: null })).toBeNull();
	});
});

describe('ROW_CHANGE_OPERATION', () => {
	it('names database operations as CRUD', () => {
		expect(ROW_CHANGE_OPERATION).toEqual({ INSERT: 'create', UPDATE: 'update', DELETE: 'delete' });
	});
});

describe('formatRowKey', () => {
	it('shows a single key as its value and a composite key as column=value pairs', () => {
		expect(formatRowKey({ id: 8 })).toBe('8');
		expect(formatRowKey({ dev_eui: '2CF7F1C071900081', id: 3 })).toBe(
			'dev_eui=2CF7F1C071900081, id=3'
		);
	});

	it('shows a missing key as a dash', () => {
		expect(formatRowKey(null)).toBe('—');
		expect(formatRowKey({})).toBe('—');
	});
});

describe('shortRequestId', () => {
	it('keeps the first block of a UUID', () => {
		expect(shortRequestId('11111111-1111-4111-8111-111111111111')).toBe('11111111');
	});

	it('keeps an id without blocks whole', () => {
		expect(shortRequestId('req42')).toBe('req42');
		expect(shortRequestId('-x')).toBe('-x');
	});
});
