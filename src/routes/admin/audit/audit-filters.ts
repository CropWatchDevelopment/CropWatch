import type {
	AuditCursor,
	AuditEventsQuery,
	AuditOutcome,
	AuditRowChangesQuery
} from '#lib/api/api.dtos.ts';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DEV_EUI = /^[0-9a-f]{16}$/i;
const TABLE = /^[a-z_][a-z0-9_]{0,62}$/;
const POSITIVE_INT = /^[1-9]\d{0,15}$/;
const OUTCOMES: readonly AuditOutcome[] = ['success', 'denied', 'failed'];
const OPS = ['INSERT', 'UPDATE', 'DELETE'] as const;
export const AUDIT_PAGE_SIZE = 100;

/** Dates are days in Japan time; `to` includes its whole day. */
function dayStart(day: string, addDays = 0): string {
	const [year, month, date] = day.split('-').map(Number);
	const utcMidnight = Date.UTC(year, month - 1, date + addDays);
	return new Date(utcMidnight - 9 * 3_600_000).toISOString();
}

interface Reader {
	text(name: string): string;
	/** The value when it matches, else '' (and the field is reported as ignored). */
	valid(name: string, shape: RegExp): string;
	flag(name: string): boolean;
	invalid: string[];
}

function reader(params: URLSearchParams): Reader {
	const invalid: string[] = [];
	const text = (name: string) => (params.get(name) ?? '').trim();
	return {
		text,
		valid(name, shape) {
			const value = text(name);
			if (value && !shape.test(value)) {
				invalid.push(name);
				return '';
			}
			return value;
		},
		// 'on' is what a checkbox without a value submits.
		flag: (name) => ['true', 'on'].includes(params.get(name) ?? ''),
		invalid
	};
}

function cursorOf(read: Reader): Partial<AuditCursor> {
	const beforeAt = read.text('before_at');
	const beforeId = read.valid('before_id', POSITIVE_INT);
	return beforeAt && beforeId && !Number.isNaN(Date.parse(beforeAt))
		? { before_at: beforeAt, before_id: Number(beforeId) }
		: {};
}

function rangeOf(read: Reader): Pick<AuditEventsQuery, 'from' | 'to'> {
	const from = read.valid('from', DATE);
	const to = read.valid('to', DATE);
	return {
		from: from ? dayStart(from) : undefined,
		to: to ? dayStart(to, 1) : undefined
	};
}

export interface EventFilterForm {
	from: string;
	to: string;
	actor_email: string;
	action: string;
	outcome: string;
	client: string;
	dev_eui: string;
	org_id: string;
	request_id: string;
	include_session_refresh: boolean;
}

/** The actions search: what the form shows, what the API is asked, and what was ignored. */
export function readEventFilters(params: URLSearchParams): {
	form: EventFilterForm;
	query: AuditEventsQuery;
	invalid: string[];
} {
	const read = reader(params);
	const outcome = read.text('outcome');
	const form: EventFilterForm = {
		from: read.text('from'),
		to: read.text('to'),
		actor_email: read.text('actor_email').slice(0, 200),
		action: read.text('action').slice(0, 100),
		outcome: (OUTCOMES as readonly string[]).includes(outcome) ? outcome : '',
		client: read.valid('client', /^[a-z0-9-]{1,32}$/),
		dev_eui: read.valid('dev_eui', DEV_EUI).toUpperCase(),
		org_id: read.valid('org_id', UUID),
		request_id: read.valid('request_id', UUID),
		include_session_refresh: read.flag('include_session_refresh')
	};
	const query: AuditEventsQuery = {
		...rangeOf(read),
		actor_email: form.actor_email || undefined,
		action: form.action || undefined,
		outcome: (form.outcome || undefined) as AuditOutcome | undefined,
		client: form.client || undefined,
		dev_eui: form.dev_eui || undefined,
		org_id: form.org_id || undefined,
		request_id: form.request_id || undefined,
		include_session_refresh: form.include_session_refresh || undefined,
		...cursorOf(read),
		limit: AUDIT_PAGE_SIZE
	};
	return { form, query, invalid: [...new Set(read.invalid)] };
}

export interface RowChangeFilterForm {
	from: string;
	to: string;
	table_name: string;
	op: string;
	template_id: string;
	dev_eui: string;
	org_id: string;
	request_id: string;
	without_request: boolean;
}

/** The database-changes search. */
export function readRowChangeFilters(params: URLSearchParams): {
	form: RowChangeFilterForm;
	query: AuditRowChangesQuery;
	invalid: string[];
} {
	const read = reader(params);
	const op = read.text('op').toUpperCase();
	const form: RowChangeFilterForm = {
		from: read.text('from'),
		to: read.text('to'),
		table_name: read.valid('table_name', TABLE),
		op: (OPS as readonly string[]).includes(op) ? op : '',
		template_id: read.valid('template_id', POSITIVE_INT),
		dev_eui: read.valid('dev_eui', DEV_EUI).toUpperCase(),
		org_id: read.valid('org_id', UUID),
		request_id: read.valid('request_id', UUID),
		without_request: read.flag('without_request')
	};
	const query: AuditRowChangesQuery = {
		...rangeOf(read),
		table_name: form.table_name || undefined,
		op: (form.op || undefined) as AuditRowChangesQuery['op'],
		template_id: form.template_id ? Number(form.template_id) : undefined,
		dev_eui: form.dev_eui || undefined,
		org_id: form.org_id || undefined,
		request_id: form.request_id || undefined,
		without_request: form.without_request || undefined,
		...cursorOf(read),
		limit: AUDIT_PAGE_SIZE
	};
	return { form, query, invalid: [...new Set(read.invalid)] };
}

/** The same search, one page further back. */
export function olderPageSearch(
	params: Pick<URLSearchParams, 'toString'>,
	next: AuditCursor
): string {
	const copy = new URLSearchParams(params.toString());
	copy.set('before_at', next.before_at);
	copy.set('before_id', String(next.before_id));
	return `?${copy.toString()}`;
}
