import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getLocale, setLocale } from '#lib/paraglide/runtime.js';
import { chooseLanguage, syncLanguage } from './choose-language';

// A real setLocale writes the cookie and reloads the page.
vi.mock('#lib/paraglide/runtime.js', async (importOriginal) => {
	const runtime = await importOriginal<typeof import('#lib/paraglide/runtime.js')>();
	return { ...runtime, getLocale: vi.fn(() => 'ja'), setLocale: vi.fn() };
});

const account = { updatePreferences: vi.fn() };
const store = new Map<string, string>();

beforeEach(() => {
	store.clear();
	vi.stubGlobal('localStorage', {
		getItem: (key: string) => store.get(key) ?? null,
		setItem: (key: string, value: string) => store.set(key, value),
		removeItem: (key: string) => store.delete(key)
	});
	vi.stubGlobal('document', { cookie: '' });
	account.updatePreferences.mockResolvedValue({});
});

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
	vi.mocked(getLocale).mockReset().mockReturnValue('ja');
	vi.mocked(setLocale).mockReset();
	account.updatePreferences.mockReset();
});

describe('choosing a language', () => {
	it('saves it with the account and switches the app', async () => {
		await chooseLanguage('vi', account);
		expect(account.updatePreferences).toHaveBeenCalledWith({ language: 'vi' });
		expect(setLocale).toHaveBeenCalledWith('vi');
		expect(document.cookie).toContain('cw_language_chosen=1');

		// Nothing is left to save.
		await syncLanguage('vi', account);
		expect(account.updatePreferences).toHaveBeenCalledTimes(1);
	});

	it('ignores a language the app does not have', async () => {
		await chooseLanguage('fr', account);
		expect(account.updatePreferences).not.toHaveBeenCalled();
		expect(setLocale).not.toHaveBeenCalled();
	});

	it('before signing in: wins over the language of the account, once', async () => {
		await chooseLanguage('es');
		expect(setLocale).toHaveBeenCalledWith('es');
		vi.mocked(getLocale).mockReturnValue('es');
		vi.mocked(setLocale).mockClear();

		await syncLanguage('en', account);
		expect(account.updatePreferences).toHaveBeenCalledWith({ language: 'es' });
		expect(setLocale).not.toHaveBeenCalled();

		await syncLanguage('en', account);
		expect(setLocale).toHaveBeenCalledWith('en');
	});

	it('still switches when saving fails, and saves on the next visit', async () => {
		const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
		account.updatePreferences.mockRejectedValueOnce(new Error('offline'));
		await chooseLanguage('es', account);
		expect(setLocale).toHaveBeenCalledWith('es');
		expect(consoleError).toHaveBeenCalled();

		vi.mocked(getLocale).mockReturnValue('es');
		await syncLanguage('ja', account);
		expect(account.updatePreferences).toHaveBeenLastCalledWith({ language: 'es' });
	});
});

describe('signing in on a new device', () => {
	it("switches to the account's language", async () => {
		await syncLanguage('vi', account);
		expect(setLocale).toHaveBeenCalledWith('vi');
		expect(account.updatePreferences).not.toHaveBeenCalled();
	});

	it.each([null, undefined, 'fr', 'ja'])('changes nothing for %s', async (saved) => {
		await syncLanguage(saved, account);
		expect(setLocale).not.toHaveBeenCalled();
		expect(account.updatePreferences).not.toHaveBeenCalled();
	});

	it("counts the account's language as chosen, so signing out does not ask again", async () => {
		await syncLanguage('ja', account);
		expect(document.cookie).toContain('cw_language_chosen=1');
	});
});
