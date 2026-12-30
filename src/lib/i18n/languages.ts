import type { CwLanguageOption } from '@cropwatchdevelopment/cwui';
import { locales } from '#lib/paraglide/runtime.js';

/** A language of the app (`project.inlang/settings.json`). The API accepts the same ones. */
export type AppLanguage = (typeof locales)[number];

/** Each language in its own words, so its readers find it whatever the app is set to. */
const LANGUAGES: Record<AppLanguage, { name: string; intl: string }> = {
	ja: { name: '日本語', intl: 'ja-JP' },
	en: { name: 'English', intl: 'en-US' },
	// Latin American Spanish: decimals with a point, as in Mexico and Honduras.
	es: { name: 'Español', intl: 'es-MX' },
	vi: { name: 'Tiếng Việt', intl: 'vi-VN' }
};

export const LANGUAGE_OPTIONS: CwLanguageOption[] = locales.map((locale) => ({
	locale,
	label: LANGUAGES[locale].name
}));

export function isAppLanguage(value: unknown): value is AppLanguage {
	return (locales as readonly unknown[]).includes(value);
}

/** The app language of a locale ("es-MX" → "es"); Japanese when the app does not have it. */
export function appLanguageOf(locale: string): AppLanguage {
	const language = locale.trim().toLowerCase().split(/[-_]/)[0];
	return isAppLanguage(language) ? language : 'ja';
}

/** The locale dates and numbers are written in. */
export const intlLocaleOf = (locale: string): string => LANGUAGES[appLanguageOf(locale)].intl;
