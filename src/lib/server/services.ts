import { FetchHttpClient, type FetchFn } from '#lib/api/http/fetch-http-client.ts';
import { getLocale } from '#lib/paraglide/runtime.js';
import { readPublicConfig, type PublicConfig } from '#lib/config/public.ts';
import { createAppServices, type AppServices } from '#lib/services/app-services.ts';
import { readServerConfig, type ServerConfig } from './config';
import { createLibellusGateway, type LibellusGateway } from './libellus';
import { createRecaptchaVerifier, type RecaptchaVerifier } from './recaptcha';
import { createSupabaseAuthGateway, type SupabaseAuthGateway } from './supabase';

/**
 * What every server load, action and endpoint receives as `locals.services`:
 * the API repositories plus the server-only gateways.
 */
export interface ServerServices extends AppServices {
	recaptcha: RecaptchaVerifier;
	supabaseAuth: SupabaseAuthGateway;
	libellus: LibellusGateway;
}

export interface ServerServicesOptions {
	/** The request's `event.fetch`. */
	fetch: FetchFn;
	/** Read on every request (the session token from `locals`). */
	authToken: () => string | null | undefined;
	/** Headers naming the person's browser for the API's audit log (see `audit-headers.ts`). */
	clientHeaders?: () => Record<string, string>;
	config?: PublicConfig;
	serverConfig?: ServerConfig;
}

/** The request-scoped composition root, called once per request by `hooks.server.ts`. */
export function createServerServices({
	fetch,
	authToken,
	clientHeaders,
	config = readPublicConfig(),
	serverConfig = readServerConfig()
}: ServerServicesOptions): ServerServices {
	// Runs inside `paraglideMiddleware`, so `getLocale` is this request's language.
	const client = (baseUrl: string) =>
		new FetchHttpClient({
			baseUrl,
			fetch,
			authToken,
			locale: getLocale,
			clientHeaders
		});

	return {
		...createAppServices(
			{ v1: client(config.apiBaseUrl), v2: client(config.apiV2BaseUrl) },
			config.endpoints
		),
		recaptcha: createRecaptchaVerifier(serverConfig.recaptcha),
		supabaseAuth: createSupabaseAuthGateway(serverConfig.supabase, fetch),
		libellus: createLibellusGateway(serverConfig.libellus, fetch)
	};
}
