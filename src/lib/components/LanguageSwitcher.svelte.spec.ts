import { flushSync } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getLocale, setLocale } from '#lib/paraglide/runtime.js';
import { renderWithServices } from '#lib/testing/render.ts';
import LanguageSwitcher from './LanguageSwitcher.svelte';

// A real setLocale writes the PARAGLIDE_LOCALE cookie and reloads the page,
// which would take the test runner down with it: stub it at the Paraglide
// boundary. getLocale keeps its real answer (ja in tests).
vi.mock('#lib/paraglide/runtime.js', async (importOriginal) => {
	const runtime = await importOriginal<typeof import('#lib/paraglide/runtime.js')>();
	return { ...runtime, setLocale: vi.fn() };
});

let view: ReturnType<typeof renderWithServices> | null = null;

function render(props: Record<string, unknown> = {}, accessToken?: string) {
	view = renderWithServices(LanguageSwitcher, { props, app: { accessToken } });
	const trigger = view.target.querySelector('button')!;
	const pick = (name: string) => {
		trigger.click();
		flushSync();
		const options = [...view!.target.querySelectorAll<HTMLElement>('[role="option"]')];
		options.find((option) => option.textContent?.includes(name))!.click();
		flushSync();
		return options;
	};
	return { view, trigger, pick };
}

afterEach(() => {
	view?.unmount();
	view = null;
	localStorage.clear();
	vi.mocked(setLocale).mockReset();
	vi.restoreAllMocks();
});

describe('LanguageSwitcher', () => {
	it('shows the language in use and offers all four, each in its own words', () => {
		const { trigger, pick } = render({ class: 'mr-3' });
		expect(trigger.textContent).toContain('日本語');
		expect(trigger.closest('.language-switcher.mr-3')).not.toBeNull();
		expect(pick('English').map((option) => option.querySelector('[lang]')?.textContent)).toEqual([
			'日本語',
			'English',
			'Español',
			'Tiếng Việt'
		]);
	});

	it('can be only the language sign', () => {
		const { trigger } = render({ variant: 'icon' });
		expect(trigger.textContent).not.toContain('日本語');
		expect(trigger.querySelector('.cw-language-icon')).not.toBeNull();
		expect(trigger.getAttribute('aria-label')).toContain('日本語');
	});

	it('switches the app, and saves the language with the account when signed in', async () => {
		const { view, pick } = render({}, 'jwt');
		pick('Español');
		await vi.waitFor(() => expect(setLocale).toHaveBeenCalledWith('es'));
		expect(view.services.account.updatePreferences).toHaveBeenCalledWith({ language: 'es' });
	});

	it('does not call the API without a session', async () => {
		const { view, pick } = render();
		pick('Tiếng Việt');
		await vi.waitFor(() => expect(setLocale).toHaveBeenCalledWith('vi'));
		expect(view.services.account.updatePreferences).not.toHaveBeenCalled();
	});

	it('goes back to the language in use when the switch fails', async () => {
		const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
		const failure = new Error('locale unavailable');
		vi.mocked(setLocale).mockRejectedValue(failure);
		const { trigger, pick } = render();
		pick('English');
		await vi.waitFor(() =>
			expect(consoleError).toHaveBeenCalledWith('Failed to change locale:', failure)
		);
		flushSync();
		expect(trigger.textContent).toContain('日本語');
		expect(getLocale()).toBe('ja');
	});
});
