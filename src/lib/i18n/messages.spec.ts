import { describe, expect, it } from 'vitest';
import settings from '../../../project.inlang/settings.json';

const FILES = import.meta.glob<Record<string, string>>('../../../messages/*.json', {
	eager: true,
	import: 'default'
});
const messagesOf = (locale: string) => FILES[`../../../messages/${locale}.json`];
const placeholders = (text: string) => [...new Set(text.match(/\{\w+\}/g))].sort();

// A message a language does not have would silently appear in Japanese (the base locale).
describe.each(settings.locales)('messages in %s', (locale) => {
	const english = messagesOf('en');
	const messages = messagesOf(locale);

	it('are the same ones as in English, none missing or empty', () => {
		expect(Object.keys(messages).sort()).toEqual(Object.keys(english).sort());
		// The Japanese consent sentence is whole in the link text.
		const empty = locale === 'ja' ? ['auth_agree_to'] : [];
		expect(Object.keys(messages).filter((key) => !messages[key].trim())).toEqual(empty);
	});

	it('have the placeholders of the English text', () => {
		const wrong = Object.keys(english).filter(
			(key) => String(placeholders(messages[key])) !== String(placeholders(english[key]))
		);
		expect(wrong).toEqual([]);
	});
});
