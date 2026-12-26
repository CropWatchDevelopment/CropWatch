import { flushSync } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import { m } from '#lib/paraglide/messages.js';
import { renderWithServices } from '#lib/testing/render.ts';
import AuditTabs from './AuditTabs.svelte';

let view: ReturnType<typeof renderWithServices> | undefined;
afterEach(() => view?.unmount());

describe('AuditTabs', () => {
	it.each(['events', 'changes'] as const)('links both logs and marks %s', (current) => {
		view = renderWithServices(AuditTabs, { props: { current } as never });
		flushSync();

		const links = [...document.querySelectorAll('nav a')].map((link) => [
			link.textContent?.trim(),
			link.getAttribute('href'),
			link.getAttribute('aria-current')
		]);
		expect(links).toEqual([
			[m.admin_audit_tab_events(), '/admin/audit', current === 'events' ? 'page' : null],
			[m.admin_audit_tab_changes(), '/admin/audit/changes', current === 'changes' ? 'page' : null]
		]);
	});
});
