import type { AccountRepository } from '#lib/api/repositories/account.repository.ts';
import { getLocale, setLocale } from '#lib/paraglide/runtime.js';
import { isAppLanguage, type AppLanguage } from './languages';

type Account = Pick<AccountRepository, 'updatePreferences'>;

/** Set while a language picked on this device is not saved with the account yet. */
const PICKED_KEY = 'cropwatch.language-picked';

/**
 * Tells the server that this device's language was chosen by a person.
 * Paraglide's own cookie does not: it is written with Japanese on every first visit.
 */
export const LANGUAGE_CHOSEN_COOKIE = 'cw_language_chosen';

function rememberChosen(): void {
	document.cookie = `${LANGUAGE_CHOSEN_COOKIE}=1; path=/; max-age=34560000; samesite=lax`;
}

/** Saves the language with the account. On failure it is tried again on the next visit. */
async function save(language: AppLanguage, account: Account): Promise<void> {
	try {
		await account.updatePreferences({ language });
		localStorage.removeItem(PICKED_KEY);
	} catch (error) {
		console.error('Failed to save the language with the account:', error);
	}
}

/**
 * Switches the app to a language someone picked; the page reloads. Signed in
 * (`account` given), it is saved with the account; else after the next sign-in.
 */
export async function chooseLanguage(language: string, account?: Account): Promise<void> {
	if (!isAppLanguage(language)) return;
	rememberChosen();
	localStorage.setItem(PICKED_KEY, language);
	if (account) await save(language, account);
	await setLocale(language);
}

/**
 * After signing in: the language just picked on this device is saved with the
 * account; without one, the app switches to the account's language.
 */
export async function syncLanguage(
	saved: string | null | undefined,
	account: Account
): Promise<void> {
	if (localStorage.getItem(PICKED_KEY)) {
		await save(getLocale(), account);
	} else if (isAppLanguage(saved)) {
		rememberChosen();
		if (saved !== getLocale()) await setLocale(saved);
	}
}
