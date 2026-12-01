import type { RequestEvent } from '@sveltejs/kit';

const MAX_USER_AGENT = 512;

/** Header values must be visible ASCII (fetch rejects anything else). */
function headerSafe(value: string): string {
	return value.replace(/[^\x20-\x7e]/g, '?').slice(0, MAX_USER_AGENT);
}

/**
 * Headers for API calls made from this server on a person's behalf. The API
 * would otherwise record this server's address in its audit log, so we forward
 * the browser's address and user agent, with the shared key that lets the API
 * trust them. Without a key only the client name is sent.
 */
export function forwardedClientHeaders(
	event: Pick<RequestEvent, 'getClientAddress' | 'request'>,
	forwardKey: string
): Record<string, string> {
	const headers: Record<string, string> = { 'x-cw-client': 'web' };
	if (!forwardKey) return headers;

	headers['x-cw-forward-key'] = forwardKey;
	try {
		headers['x-cw-client-ip'] = event.getClientAddress();
	} catch {
		// Prerendering and some adapters cannot tell; the API then uses its own view.
	}
	const userAgent = event.request.headers.get('user-agent');
	if (userAgent) headers['x-cw-client-ua'] = headerSafe(userAgent);
	return headers;
}
