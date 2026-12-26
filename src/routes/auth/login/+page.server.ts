import { m } from '#lib/paraglide/messages.js';
import { forwardedClientHeaders } from '#lib/server/audit-headers.ts';
import { handleLoginAction } from '#lib/server/auth/login-action.ts';
import type { Actions } from './$types';

export const actions: Actions = {
	default: (event) => {
		const { config, services } = event.locals;
		return handleLoginAction(event, {
			publicApiBaseUrl: config.public.apiBaseUrl.trim(),
			publicLoginEndpoint: config.public.endpoints.login,
			secureCookies: event.url.protocol === 'https:',
			clientHeaders: forwardedClientHeaders(event, config.server.auditForwardKey),
			verifyRecaptchaToken: (...args) => services.recaptcha.verify(...args),
			messages: m
		});
	}
};
