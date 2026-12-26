import { createRawSnippet, flushSync } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { m } from '#lib/paraglide/messages.js';
import { renderWithServices } from '#lib/testing/render.ts';
import AdminLayout from './+layout.svelte';

const nav = vi.hoisted(() => ({
	goto: vi.fn(),
	page: { route: { id: '' }, params: {} as Record<string, string> }
}));
vi.mock('$app/navigation', () => ({ goto: nav.goto }));
vi.mock('$app/state', () => ({ page: nav.page }));

const children = createRawSnippet(() => ({ render: () => '<p id="open-page">The page</p>' }));

let view: ReturnType<typeof renderWithServices> | undefined;

afterEach(() => {
	view?.unmount();
	nav.goto.mockReset();
});

function render(routeId: string, params: Record<string, string> = {}) {
	nav.page.route.id = routeId;
	nav.page.params = params;
	view = renderWithServices(AdminLayout, { props: { children } as never });
	flushSync();
}

const tabs = () => [...document.querySelectorAll<HTMLAnchorElement>('#admin-tabs > nav a')];
const currentTabs = () =>
	tabs()
		.filter((tab) => tab.getAttribute('aria-current') === 'page')
		.map((tab) => tab.textContent?.trim());
const goBack = () => document.querySelector<HTMLButtonElement>('#admin-back-button')?.click();

describe('admin layout', () => {
	it('shows billing customers, the audit log and the users as tabs, with the open page inside', () => {
		render('/admin/billing');

		expect(tabs().map((tab) => [tab.textContent?.trim(), tab.getAttribute('href')])).toEqual([
			[m.admin_billing_title(), '/admin/billing'],
			[m.admin_audit_title(), '/admin/audit'],
			[m.admin_users_title(), '/admin/users']
		]);
		expect(document.querySelector('#admin-tabs #open-page')?.textContent).toBe('The page');
		// Each with an icon of its own.
		const icons = tabs().map((tab) => tab.querySelector('.cw-tabs__icon')?.getAttribute('style'));
		expect(new Set(icons.filter(Boolean)).size).toBe(3);
	});

	it.each([
		['/admin/billing', m.admin_billing_title()],
		['/admin/audit', m.admin_audit_title()],
		['/admin/audit/changes', m.admin_audit_title()],
		['/admin/audit/requests/[requestId]', m.admin_audit_title()],
		['/admin/users', m.admin_users_title()]
	])('marks the current tab on %s', (routeId, label) => {
		render(routeId);

		expect(currentTabs()).toEqual([label]);
	});

	it('goes back to the dashboard, or from one request to the audit log', () => {
		render('/admin/users');
		goBack();
		expect(nav.goto).toHaveBeenLastCalledWith('/');
		view?.unmount();

		render('/admin/audit/requests/[requestId]', { requestId: 'request-1' });
		goBack();
		expect(nav.goto).toHaveBeenLastCalledWith('/admin/audit');
	});
});
