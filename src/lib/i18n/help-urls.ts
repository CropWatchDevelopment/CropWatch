import { getLocale } from '#lib/paraglide/runtime.js';
import { getUiLocale } from './format';

const KNOWLEDGE_BASE_ORIGIN = 'https://kb.cropwatch.io';

/** The knowledge base in each UI language; English until its Spanish and Vietnamese are live. */
const KNOWLEDGE_BASE_LANGUAGE = { ja: 'ja', en: 'en', es: 'en', vi: 'en' } as const;

/**
 * A knowledge base article in the language of the UI, at one of its sections.
 * All languages keep the same paths and section ids.
 */
export function knowledgeBaseUrl(path: string, section?: string, locale = getLocale()): string {
	return `${KNOWLEDGE_BASE_ORIGIN}/${KNOWLEDGE_BASE_LANGUAGE[getUiLocale(locale)]}/${path}${section ? `#${section}` : ''}`;
}

/** Why a rule needs a reset value: the section the rule form's help mark opens. */
export const ruleResetHelpUrl = (locale = getLocale()) =>
	knowledgeBaseUrl('software/setting-up-alert-rules', 'trigger-and-reset', locale);
