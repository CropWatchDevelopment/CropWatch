import { describe, expect, it } from 'vitest';
import {
	AUDIT_PAGE_SIZE,
	olderPageSearch,
	readEventFilters,
	readRowChangeFilters
} from './audit-filters';

const params = (query: string) => new URLSearchParams(query);

describe('readEventFilters', () => {
	it('asks for the first page with no filters', () => {
		const { form, query, invalid } = readEventFilters(params(''));
		expect(query).toEqual({ limit: AUDIT_PAGE_SIZE });
		expect(form.outcome).toBe('');
		expect(invalid).toEqual([]);
	});

	it('turns days into Japan-time bounds, the end day included', () => {
		const { query } = readEventFilters(params('from=2026-11-24&to=2026-11-30'));
		expect(query.from).toBe('2026-11-23T15:00:00.000Z');
		expect(query.to).toBe('2026-11-30T15:00:00.000Z');
	});

	it('passes valid filters and the cursor through', () => {
		const { form, query } = readEventFilters(
			params(
				'actor_email=op@&action=report_template.&outcome=denied&client=web&dev_eui=2cf7f1c071900081' +
					'&org_id=60c05483-db90-4da3-9f33-6024da1b1c50&request_id=11111111-1111-4111-8111-111111111111' +
					'&include_session_refresh=on&before_at=2026-11-24T00:00:00Z&before_id=42'
			)
		);
		expect(form.dev_eui).toBe('2CF7F1C071900081');
		expect(form.include_session_refresh).toBe(true);
		expect(query).toMatchObject({
			actor_email: 'op@',
			action: 'report_template.',
			outcome: 'denied',
			client: 'web',
			dev_eui: '2CF7F1C071900081',
			org_id: '60c05483-db90-4da3-9f33-6024da1b1c50',
			request_id: '11111111-1111-4111-8111-111111111111',
			include_session_refresh: true,
			before_at: '2026-11-24T00:00:00Z',
			before_id: 42
		});
	});

	it('ignores and reports invalid values', () => {
		const { query, invalid, form } = readEventFilters(
			params(
				'from=yesterday&dev_eui=xyz&org_id=1&outcome=maybe&client=Web App&before_id=-1&before_at=x'
			)
		);
		expect(query).toEqual({ limit: AUDIT_PAGE_SIZE });
		expect(form.outcome).toBe('');
		expect([...invalid].sort()).toEqual(['before_id', 'client', 'dev_eui', 'from', 'org_id']);
	});
});

describe('readRowChangeFilters', () => {
	it('reads table, change, template and outside-the-app filters', () => {
		const { query, form } = readRowChangeFilters(
			params(
				'table_name=cw_report_template_alert_points&op=delete&template_id=6&without_request=true&to=2026-12-01'
			)
		);
		expect(form.op).toBe('DELETE');
		expect(query).toEqual({
			to: '2026-12-01T15:00:00.000Z',
			table_name: 'cw_report_template_alert_points',
			op: 'DELETE',
			template_id: 6,
			without_request: true,
			limit: AUDIT_PAGE_SIZE
		});
	});

	it('ignores bad values', () => {
		const { query, invalid } = readRowChangeFilters(
			params('table_name=DROP TABLE&op=truncate&template_id=0')
		);
		expect(query).toEqual({ limit: AUDIT_PAGE_SIZE });
		expect([...invalid].sort()).toEqual(['table_name', 'template_id']);
	});
});

describe('olderPageSearch', () => {
	it('keeps the filters and moves the cursor', () => {
		expect(
			olderPageSearch(params('action=auth.&before_id=9'), {
				before_at: '2026-11-24T00:00:00Z',
				before_id: 5
			})
		).toBe('?action=auth.&before_id=5&before_at=2026-11-24T00%3A00%3A00Z');
	});
});
