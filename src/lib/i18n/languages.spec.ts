import { describe, expect, it } from 'vitest';
import { appLanguageOf, intlLocaleOf, isAppLanguage, LANGUAGE_OPTIONS } from './languages';

describe('languages', () => {
	it('names each language in its own words', () => {
		expect(LANGUAGE_OPTIONS).toEqual([
			{ locale: 'ja', label: '日本語' },
			{ locale: 'en', label: 'English' },
			{ locale: 'es', label: 'Español' },
			{ locale: 'vi', label: 'Tiếng Việt' }
		]);
	});

	it('finds the app language of a locale, Japanese for one it does not have', () => {
		expect(['es-MX', 'es_HN', 'VI', ' en-GB', 'ja-JP', 'fr', ''].map(appLanguageOf)).toEqual([
			'es',
			'es',
			'vi',
			'en',
			'ja',
			'ja',
			'ja'
		]);
		expect(isAppLanguage('es')).toBe(true);
		expect(isAppLanguage('fr')).toBe(false);
		expect(isAppLanguage(null)).toBe(false);
	});

	it('writes decimals with a point in Spanish and a comma in Vietnamese', () => {
		const format = (locale: string) => new Intl.NumberFormat(intlLocaleOf(locale)).format(12.5);
		expect(['ja', 'en', 'es', 'vi'].map(format)).toEqual(['12.5', '12.5', '12.5', '12,5']);
	});
});
