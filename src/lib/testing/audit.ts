import type { AuditEventDto, AuditRowChangeDto } from '#lib/api/api.dtos.ts';

export const AUDIT_REQUEST_ID = '11111111-1111-4111-8111-111111111111';

/** An audit event: the Nov 24 save of report template 6. */
export function auditEvent(overrides: Partial<AuditEventDto> = {}): AuditEventDto {
	return {
		id: 1,
		occurred_at: '2026-11-23T23:43:35Z',
		source: 'api',
		request_id: AUDIT_REQUEST_ID,
		session_id: null,
		actor_type: 'user',
		actor_user_id: 'u-1',
		actor_email: 'op@farm.jp',
		org_id: 'org-1',
		action: 'report_template.update',
		outcome: 'success',
		http_method: 'PATCH',
		route: '/v1/reports/:id',
		status_code: 200,
		target_type: 'report_template',
		target_id: '6',
		dev_eui: null,
		location_id: null,
		client: 'web',
		ip: '198.51.100.9',
		user_agent: 'Mozilla/5.0',
		details: { body: { name: '第１冷却槽' } },
		duration_ms: 120,
		...overrides
	};
}

/** A row change: one alert point removed by that save. */
export function auditRowChange(overrides: Partial<AuditRowChangeDto> = {}): AuditRowChangeDto {
	return {
		id: 1,
		occurred_at: '2026-11-23T23:43:35Z',
		tx_id: 7,
		request_id: AUDIT_REQUEST_ID,
		source: 'api',
		actor_user_id: 'u-1',
		actor_email: 'op@farm.jp',
		actor_label: null,
		reason: null,
		db_role: 'service_role',
		application_name: null,
		table_name: 'cw_report_template_alert_points',
		op: 'DELETE',
		row_key: { id: 8 },
		org_id: null,
		dev_eui: null,
		location_id: null,
		template_id: 6,
		old_values: { id: 8, name: '警戒温度', min: 90, max: 93 },
		new_values: null,
		changed_columns: null,
		...overrides
	};
}
