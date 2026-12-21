export const LOGIN_REASONS = [
	'auth-required',
	'expired',
	'signed-out',
	'password-reset',
	'error-recovery'
] as const;

export type LoginReason = (typeof LOGIN_REASONS)[number];

const APP_ORIGIN = 'https://cropwatch.local';
const ROOT_PATH = '/';

function isLoginReason(value: string | null | undefined): value is LoginReason {
	return typeof value === 'string' && LOGIN_REASONS.includes(value as LoginReason);
}

/** Pages a redirect must not return to: it would loop back into the auth flow. */
const AUTH_LOOP_PATHS = ['/auth/login', '/auth/logout', '/auth/accept-terms'];

/**
 * `value` as a path on `origin`: the pathname, search and hash it resolves to,
 * or null when a browser sent there would leave the site.
 *
 * The check runs on the parsed result, not on the raw value, because parsing
 * can itself produce a protocol-relative path: `/.//evil.com`, `/..//evil.com`,
 * `/%2e//evil.com` and `https://<origin>//evil.com` all resolve to
 * `//evil.com`, which a browser sends to evil.com.
 */
export function sameOriginPath(value: string, origin: string): string | null {
	try {
		const url = new URL(value, origin);
		if (url.origin !== origin) return null;

		const path = `${url.pathname}${url.search}${url.hash}`;
		return /^\/(?![/\\])/.test(path) ? path : null;
	} catch {
		return null;
	}
}

export function sanitizeRedirectPath(
	value: string | null | undefined,
	fallback: string = ROOT_PATH
): string {
	if (typeof value !== 'string') return fallback;

	const trimmed = value.trim();
	if (!trimmed) return fallback;

	const path = sameOriginPath(trimmed, APP_ORIGIN);
	if (!path || AUTH_LOOP_PATHS.some((loopPath) => path.startsWith(loopPath))) {
		return fallback;
	}

	return path;
}

export function readRedirectPath(
	searchParams: Pick<URLSearchParams, 'get'>,
	fallback: string = ROOT_PATH
): string {
	return sanitizeRedirectPath(searchParams.get('redirect'), fallback);
}

export function readRedirectPathFromUrl(url: URL, fallback: string = ROOT_PATH): string {
	return readRedirectPath(url.searchParams, fallback);
}

export function readLoginReason(searchParams: Pick<URLSearchParams, 'get'>): LoginReason | null {
	const rawReason = searchParams.get('reason');
	return isLoginReason(rawReason) ? rawReason : null;
}

function withSearchParams(path: string, params: URLSearchParams): string {
	const search = params.toString();
	return search ? `${path}?${search}` : path;
}

export function withRedirectParam(path: string, redirectTo: string | null | undefined): string {
	const params = new URLSearchParams();
	const sanitizedRedirect = sanitizeRedirectPath(redirectTo, '');

	if (sanitizedRedirect) {
		params.set('redirect', sanitizedRedirect);
	}

	return withSearchParams(path, params);
}

export function buildLoginPath(
	options: {
		path?: string;
		redirectTo?: string | null | undefined;
		reason?: LoginReason | null | undefined;
	} = {}
): string {
	const { path = '/auth/login', redirectTo, reason } = options;
	const params = new URLSearchParams();
	const sanitizedRedirect = sanitizeRedirectPath(redirectTo, '');

	if (sanitizedRedirect) {
		params.set('redirect', sanitizedRedirect);
	}

	if (reason && isLoginReason(reason)) {
		params.set('reason', reason);
	}

	return withSearchParams(path, params);
}

export function buildLogoutPath(
	options: {
		path?: string;
		redirectTo?: string | null | undefined;
	} = {}
): string {
	const { path = '/auth/logout', redirectTo } = options;
	return withRedirectParam(path, redirectTo);
}
