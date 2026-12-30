import { afterEach, describe, expect, it } from 'vitest';
import { LANGUAGE_CHOSEN_COOKIE } from '#lib/i18n/choose-language.ts';
import { getLocale, overwriteGetLocale } from '#lib/paraglide/runtime.js';
import { load } from './+layout.server';

const originalGetLocale = getLocale;
const ask = (cookies: Record<string, string> = {}) =>
	load({ cookies: { get: (name: string) => cookies[name] } } as never);

afterEach(() => overwriteGetLocale(originalGetLocale));

describe('auth layout load', () => {
	it('asks for the language until someone chose one on this device', () => {
		overwriteGetLocale(() => 'ja');
		expect(ask()).toEqual({ askLanguage: true });
		// Written by Paraglide on the first visit, not by a choice.
		expect(ask({ PARAGLIDE_LOCALE: 'ja' })).toEqual({ askLanguage: true });
		expect(ask({ [LANGUAGE_CHOSEN_COOKIE]: '1' })).toEqual({ askLanguage: false });
	});

	it('does not ask someone who already uses another language', () => {
		overwriteGetLocale(() => 'en');
		expect(ask()).toEqual({ askLanguage: false });
	});
});
