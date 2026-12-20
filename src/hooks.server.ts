import { sequence, type Handle, type HandleServerError } from '@sveltejs/kit/hooks';
import { readPublicConfig } from '#lib/config/public.ts';
import { readServerConfig } from '#lib/server/config.ts';
import { createServerServices } from '#lib/server/services.ts';
import { forwardedClientHeaders } from '#lib/server/audit-headers.ts';
import { decodeJwtPayload } from '#lib/server/auth/jwt.ts';
import {
	REFRESH_COOKIE,
	SESSION_COOKIE,
	setSessionCookies
} from '#lib/server/auth/session-cookies.ts';
import { SERVER_REFRESH_WINDOW_SECONDS } from '#lib/auth/session-renewal.ts';
import { buildLoginPath, type LoginReason } from '#lib/utils/auth-redirect.ts';
import { getTextDirection } from '#lib/paraglide/runtime.js';
import { paraglideMiddleware } from '#lib/paraglide/server.js';
import { redirect, type RequestEvent } from '@sveltejs/kit';

const PUBLIC_PATHS = new Set(['/manifest.webmanifest', '/service-worker.js', '/push-sw.js']);

// The service worker caches the offline page and shows it to whoever is offline
// later, so it is always rendered without a session.
const SESSIONLESS_PATHS = new Set(['/offline', '/offline/']);

function getAuthRedirectTarget(event: RequestEvent): string {
	return `${event.url.pathname}${event.url.search}`;
}

export const originalHandle: Handle = async ({ event, resolve }) => {
	// The request's composition root: every load, action and endpoint reads and
	// writes data through these, authenticated as this request's session.
	event.locals.config = { public: readPublicConfig(), server: readServerConfig() };
	event.locals.services = createServerServices({
		fetch: event.fetch,
		authToken: () => event.locals.jwtString,
		clientHeaders: () => forwardedClientHeaders(event, event.locals.config.server.auditForwardKey),
		config: event.locals.config.public,
		serverConfig: event.locals.config.server
	});

	await authenticate(event);

	const response = await resolve(event);

	return finalizeHeaders(response);
};

/**
 * Standard security headers on every response the app renders or serves (#523).
 * An endpoint that sets one of them itself keeps its own value.
 *
 * HSTS is not here: Vercel already sends it on every domain. There is no
 * script or style CSP yet, only `frame-ancestors`, so no other site can frame
 * the app (clickjacking) and nothing the pages load is affected.
 */
export const SECURITY_HEADERS: Readonly<Record<string, string>> = {
	'content-security-policy': "frame-ancestors 'none'",
	'x-frame-options': 'DENY',
	'x-content-type-options': 'nosniff',
	'referrer-policy': 'strict-origin-when-cross-origin',
	// Camera: the device QR scanner. Geolocation: a location's "use my position".
	'permissions-policy': 'camera=(self), geolocation=(self), microphone=(), payment=(), usb=()'
};

/** Adds the security headers, and a UTF-8 charset to HTML that lacks one. */
const finalizeHeaders = (response: Response): Response => {
	const headers = new Headers(response.headers);

	for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
		if (!headers.has(name)) headers.set(name, value);
	}

	const contentType = headers.get('content-type')?.toLowerCase();
	if (contentType?.includes('text/html') && !contentType.includes('charset=')) {
		headers.set('content-type', `${headers.get('content-type')}; charset=utf-8`);
	}

	// A copy, because a response from `fetch` has immutable headers.
	return new Response(response.body, {
		status: response.status,
		statusText: response.statusText,
		headers
	});
};

/**
 * Establishes the request's session from the `jwt` cookie before any load,
 * action or endpoint runs (the SvelteKit `handle` hook is the one place every
 * request passes). A session about to run out is first renewed with its
 * refresh token (`refreshIfDue`). The token is verified with Supabase Auth — its
 * claims are never trusted just because they decode — and protected routes
 * redirect to login without a valid session.
 */
async function authenticate(event: RequestEvent): Promise<void> {
	const { pathname } = event.url;
	const bypassAuth = pathname.startsWith('/auth') || PUBLIC_PATHS.has(pathname);

	event.locals.jwt = null;
	event.locals.jwtString = null;

	if (SESSIONLESS_PATHS.has(pathname)) return;

	let token = event.cookies.get(SESSION_COOKIE) ?? '';
	// Static files and the manifest need no session, and refreshing for them
	// would only rotate the refresh token for nothing.
	if (!PUBLIC_PATHS.has(pathname)) token = await refreshIfDue(event, token);

	const rejectSession = (reason: LoginReason) => {
		if (token) event.cookies.delete(SESSION_COOKIE, { path: '/' });
		if (!bypassAuth) {
			redirect(303, buildLoginPath({ redirectTo: getAuthRedirectTarget(event), reason }));
		}
	};

	if (!token) return rejectSession('auth-required');

	const payload = decodeJwtPayload(token);
	if (!payload) return rejectSession('auth-required');
	if (payload.exp < Math.floor(Date.now() / 1000)) return rejectSession('expired');

	const verification = await event.locals.services.supabaseAuth.verifyAccessToken(token);
	if (verification.status === 'invalid') return rejectSession('auth-required');

	// `unavailable`: Supabase Auth could not be reached. Keep the session on its
	// decoded claims rather than signing everyone out during an Auth outage — the
	// CropWatch API still verifies the token on every data request.
	event.locals.jwt = verification.status === 'valid' ? verification.claims : payload;
	event.locals.jwtString = token;
}

/**
 * Renews the session with its refresh token when the access token is missing
 * (its cookie expires with it) or about to run out. Returns the token to
 * authenticate the request with: the new one, or the old one when there is
 * nothing to refresh or the refresh failed. A refresh token Supabase refuses
 * (used, revoked by a sign-out) is deleted.
 */
async function refreshIfDue(event: RequestEvent, token: string): Promise<string> {
	const refreshToken = event.cookies.get(REFRESH_COOKIE);
	if (!refreshToken) return token;

	const exp = token ? decodeJwtPayload(token)?.exp : undefined;
	if (exp !== undefined && exp - Math.floor(Date.now() / 1000) > SERVER_REFRESH_WINDOW_SECONDS) {
		return token;
	}

	const refreshed = await event.locals.services.supabaseAuth.refreshSession(refreshToken);
	if (refreshed.status === 'refreshed') {
		const secure = event.url.protocol === 'https:';
		if (setSessionCookies(event.cookies, refreshed, secure)) return refreshed.accessToken;
	} else if (refreshed.status === 'invalid') {
		event.cookies.delete(REFRESH_COOKIE, { path: '/' });
	}
	return token;
}

// The locale comes from the cookie (no `url` strategy), so the request the
// middleware hands back has the same URL as `event.request`: pass `event` on.
export const paraglideHandle: Handle = ({ event, resolve }) =>
	paraglideMiddleware(event.request, ({ locale }) =>
		resolve(event, {
			transformPageChunk: ({ html }) =>
				html
					.replace('%paraglide.lang%', locale)
					.replace('%paraglide.dir%', getTextDirection(locale))
		})
	);

export const handle = sequence(paraglideHandle, originalHandle);

// SvelteKit passes every error here. `error(...)` and validation errors are
// expected and keep their status and message. Framework errors (a 404, …) keep
// their status and safe message, and anything else becomes 500 'Internal Error'.
export const handleError: HandleServerError = ({ kind, error }) => {
	if (kind === 'app' || kind === 'validation') return;
	console.error('[CropWatch] Unexpected server error:', error);
};
