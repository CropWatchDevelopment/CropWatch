import { browser } from '$app/env';
import { FetchHttpClient } from '#lib/api/http/fetch-http-client.ts';
import { getLocale } from '#lib/paraglide/runtime.js';
import type { PublicConfig } from '#lib/config/public.ts';
import { createAppServices, type AppServices } from './app-services';

export interface ClientServicesOptions {
	config: PublicConfig;
	/** Read on every request, so the services follow login, logout and token refresh. */
	authToken: () => string | null | undefined;
}

/**
 * The services the root layout provides to every component (see
 * `setServices`). Requests use the global `fetch`, looked up per request —
 * in the browser that is SvelteKit's wrapper around `window.fetch` — and a
 * browser 401 is retried once (see `FetchHttpClient`).
 */
export function createClientServices({ config, authToken }: ClientServicesOptions): AppServices {
	const client = (baseUrl: string) =>
		new FetchHttpClient({
			baseUrl,
			fetch: (input, init) => globalThis.fetch(input, init),
			authToken,
			locale: getLocale,
			// The browser calls the API directly, so the API sees the real address.
			clientHeaders: () => ({ 'x-cw-client': 'web' }),
			retryUnauthorizedOnce: browser
		});
	return createAppServices(
		{ v1: client(config.apiBaseUrl), v2: client(config.apiV2BaseUrl) },
		config.endpoints
	);
}
