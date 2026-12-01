import type {
	AuditEventDto,
	AuditEventsQuery,
	AuditPageDto,
	AuditRequestTrailDto,
	AuditRowChangeDto,
	AuditRowChangesQuery
} from '../api.dtos';
import type { HttpClient } from '../http/http-client';

const AUDIT_ENDPOINT = '/admin/audit';

/** The audit log (CropWatch staff only; the API's StaffGuard enforces it). */
export interface AuditRepository {
	searchEvents(query: AuditEventsQuery): Promise<AuditPageDto<AuditEventDto>>;
	searchRowChanges(query: AuditRowChangesQuery): Promise<AuditPageDto<AuditRowChangeDto>>;
	/** One request: its action and every database row it changed. */
	getRequestTrail(requestId: string): Promise<AuditRequestTrailDto>;
	/** The matching events as CSV text (the export itself is recorded). */
	exportEventsCsv(query: AuditEventsQuery): Promise<string>;
}

export class HttpAuditRepository implements AuditRepository {
	readonly #http: HttpClient;

	public constructor(http: HttpClient) {
		this.#http = http;
	}

	public searchEvents(query: AuditEventsQuery): Promise<AuditPageDto<AuditEventDto>> {
		return this.#http.request<AuditPageDto<AuditEventDto>>(`${AUDIT_ENDPOINT}/events`, {
			method: 'GET',
			query: { ...query }
		});
	}

	public searchRowChanges(query: AuditRowChangesQuery): Promise<AuditPageDto<AuditRowChangeDto>> {
		return this.#http.request<AuditPageDto<AuditRowChangeDto>>(`${AUDIT_ENDPOINT}/row-changes`, {
			method: 'GET',
			query: { ...query }
		});
	}

	public getRequestTrail(requestId: string): Promise<AuditRequestTrailDto> {
		return this.#http.request<AuditRequestTrailDto>(
			`${AUDIT_ENDPOINT}/requests/${encodeURIComponent(requestId)}`,
			{ method: 'GET' }
		);
	}

	public exportEventsCsv(query: AuditEventsQuery): Promise<string> {
		return this.#http.request<string>(`${AUDIT_ENDPOINT}/events/export`, {
			method: 'GET',
			query: { ...query },
			responseType: 'text'
		});
	}
}
