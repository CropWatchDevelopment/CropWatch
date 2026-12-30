import { LANGUAGE_CHOSEN_COOKIE } from '#lib/i18n/choose-language.ts';
import { getLocale } from '#lib/paraglide/runtime.js';
import type { LayoutServerLoad } from './$types';

/**
 * The login page asks for the language until someone chose one on this device.
 * A language other than the default (Japanese) was chosen before this was recorded.
 *
 * Not in the login page's own load: the links to it reload the whole page, which
 * would cut off SvelteKit's preload of that load and trip the error recovery.
 */
export const load: LayoutServerLoad = ({ cookies }) => ({
	askLanguage: !cookies.get(LANGUAGE_CHOSEN_COOKIE) && getLocale() === 'ja'
});
