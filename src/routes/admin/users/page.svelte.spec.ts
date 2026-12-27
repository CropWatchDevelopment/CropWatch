import { CW_EMPTY_VALUE } from '@cropwatchdevelopment/cwui';
import { flushSync } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AdminUserDto } from '#lib/api/api.dtos.ts';
import { formatDate, formatDateTime } from '#lib/i18n/format.ts';
import { m } from '#lib/paraglide/messages.js';
import { adminUser } from '#lib/testing/admin-users.ts';
import { renderWithServices } from '#lib/testing/render.ts';
import AdminUsersPage from './+page.svelte';

const { refreshAll } = vi.hoisted(() => ({ refreshAll: vi.fn(async () => {}) }));
vi.mock('$app/navigation', () => ({ refreshAll }));

// As the API sends them: the last active first, never logged in last. Ada stayed logged in.
const ADA = adminUser({
	userId: 'user-a',
	email: 'ada@example.com',
	fullName: 'Ada Lovelace',
	createdAt: '2025-03-01T03:00:00Z',
	lastLoginAt: '2026-10-05T03:00:00Z',
	lastActiveAt: '2026-12-26T03:00:00Z',
	requestsToday: 1234,
	refusedToday: 34,
	requestsPerDay: 900
});
const BOB = adminUser({
	userId: 'user-b',
	email: 'bob@example.com',
	createdAt: '2024-06-10T03:00:00Z',
	lastLoginAt: '2026-11-02T03:00:00Z',
	lastActiveAt: '2026-11-03T03:00:00Z',
	requestsToday: 5,
	requestsPerDay: 1000
});
const CAROL = adminUser({
	userId: 'user-c',
	email: 'carol@example.com',
	createdAt: '2026-01-15T03:00:00Z',
	lastLoginAt: null,
	lastActiveAt: null,
	banned: true
});

let view: ReturnType<typeof renderWithServices> | undefined;

afterEach(() => {
	view?.unmount();
	vi.useRealTimers();
	refreshAll.mockClear();
});

function render(users: AdminUserDto[] = [ADA, BOB, CAROL], loadFailed = false) {
	view = renderWithServices(AdminUsersPage, { props: { data: { users, loadFailed } } as never });
	flushSync();
}

const rows = () => [
	...document.querySelectorAll<HTMLTableRowElement>('#admin-users-table tr.cw-data-table__row')
];
const cells = (row: HTMLTableRowElement) =>
	[...row.querySelectorAll('td')].map((td) => td.textContent?.replace(/\s+/g, ' ').trim());
const shown = () => rows().map((row) => cells(row)[0]?.split('@')[0]);
const activeCard = () =>
	document.querySelector('.admin-users__active-card')?.textContent?.replace(/\s+/g, ' ').trim();
const sortBy = (header: string) => {
	[...document.querySelectorAll<HTMLButtonElement>('button.cw-data-table__sort-btn')]
		.find((button) => button.textContent?.includes(header))
		?.click();
	flushSync();
};

describe('admin users page', () => {
	it('shows activity, logins, creation dates, requests and bans, the last active first', async () => {
		render();

		await vi.waitFor(() => expect(rows()).toHaveLength(3));
		expect(document.title).toBe(`${m.admin_users_title()} - CropWatch`);
		// Phones choose the order in a box: it names the order the list starts with.
		expect(document.querySelector('.cw-data-table__mobile-sort')?.textContent).toContain(
			m.admin_users_last_active_first()
		);
		expect(rows().map(cells)).toEqual([
			[
				'ada@example.com Ada Lovelace',
				formatDateTime('2026-12-26T03:00:00Z'),
				formatDateTime('2026-10-05T03:00:00Z'),
				formatDate('2025-03-01T03:00:00Z'),
				m.admin_users_banned_no(),
				`1,234 ${m.admin_users_refused({ count: '34' })}`,
				'900'
			],
			[
				'bob@example.com',
				formatDateTime('2026-11-03T03:00:00Z'),
				formatDateTime('2026-11-02T03:00:00Z'),
				formatDate('2024-06-10T03:00:00Z'),
				m.admin_users_banned_no(),
				'5',
				'1,000'
			],
			[
				'carol@example.com',
				m.admin_users_never_logged_in(),
				m.admin_users_never_logged_in(),
				formatDate('2026-01-15T03:00:00Z'),
				m.admin_users_banned_yes(),
				'0',
				'0'
			]
		]);
		// Only a ban stands out.
		expect(rows().map((row) => row.querySelectorAll('.cw-chip--danger').length)).toEqual([0, 0, 1]);
	});

	it.each([
		[m.admin_users_col_user(), ['ada', 'bob', 'carol'], ['carol', 'bob', 'ada']],
		[m.admin_users_col_last_active(), ['carol', 'bob', 'ada'], ['ada', 'bob', 'carol']],
		[m.admin_users_col_last_login(), ['carol', 'ada', 'bob'], ['bob', 'ada', 'carol']],
		[m.admin_users_col_created(), ['bob', 'ada', 'carol'], ['carol', 'ada', 'bob']],
		[m.admin_users_col_banned(), ['ada', 'bob', 'carol'], ['carol', 'ada', 'bob']],
		[m.admin_users_col_requests_today(), ['carol', 'bob', 'ada'], ['ada', 'bob', 'carol']],
		[m.admin_users_col_requests_per_day(), ['carol', 'ada', 'bob'], ['bob', 'ada', 'carol']]
	])('sorts by "%s", up and down, then goes back to the last active', async (header, up, down) => {
		render();
		await vi.waitFor(() => expect(rows()).toHaveLength(3));

		sortBy(header);
		await vi.waitFor(() => expect(shown()).toEqual(up));
		sortBy(header);
		await vi.waitFor(() => expect(shown()).toEqual(down));
		sortBy(header);
		await vi.waitFor(() => expect(shown()).toEqual(['ada', 'bob', 'carol']));
	});

	it('marks who was active today with a star, whenever they logged in', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date(2026, 11, 27, 9));
		const midnight = new Date(2026, 11, 27).getTime();
		const lastActive = [midnight, midnight - 1, null];
		render(
			lastActive.map((at, index) =>
				adminUser({
					userId: `user-${index}`,
					lastActiveAt: at === null ? null : new Date(at).toISOString()
				})
			)
		);
		await vi.waitFor(() => expect(rows()).toHaveLength(3));

		const stars = rows().map((row) =>
			[...row.querySelectorAll('[role="img"]')].map((icon) => icon.getAttribute('aria-label'))
		);
		expect(stars).toEqual([[m.admin_users_active_today()], [], []]);
		expect(activeCard()).toBe(
			`${m.admin_users_active_today()} 1 ${m.admin_users_active_today_of({ total: '3' })}`
		);
	});

	it('counts nobody on a day without activity', () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date(2027, 0, 1, 9));
		render();

		expect(activeCard()).toContain(` 0 ${m.admin_users_active_today_of({ total: '3' })}`);
	});

	it('searches by email, name or user id, ignoring case', async () => {
		render();
		await vi.waitFor(() => expect(rows()).toHaveLength(3));
		const search = document.querySelector<HTMLInputElement>(
			'.cw-data-table__search-wrapper input'
		)!;

		for (const [text, found] of [
			[' BOB@ ', ['bob']],
			['lovelace', ['ada']],
			['USER-C', ['carol']],
			['nobody', []],
			['', ['ada', 'bob', 'carol']]
		] as const) {
			search.value = text;
			search.dispatchEvent(new Event('input', { bubbles: true }));
			await vi.waitFor(() => expect(shown()).toEqual(found));
		}
	});

	it('loads the users again with the Refresh button of the table', async () => {
		render();
		await vi.waitFor(() => expect(rows()).toHaveLength(3));

		document.querySelector<HTMLButtonElement>('.cw-data-table__toolbar-menu button')?.click();
		flushSync();
		[...document.querySelectorAll<HTMLButtonElement>('.cw-data-table__toolbar-menu button')]
			.find((button) => button.textContent?.trim() === m.cwui_table_refresh())
			?.click();

		await vi.waitFor(() => expect(refreshAll).toHaveBeenCalledOnce());
	});

	it('shows a dash for activity and requests that are not known, and the id of an account without email', async () => {
		render([
			adminUser({
				userId: 'user-d',
				email: null,
				lastActiveAt: null,
				requestsToday: null,
				refusedToday: null,
				requestsPerDay: null
			})
		]);

		await vi.waitFor(() => expect(rows()).toHaveLength(1));
		expect(cells(rows()[0])[0]).toBe('user-d');
		expect(activeCard()).toContain(` ${CW_EMPTY_VALUE} `);
		expect(cells(rows()[0])[1]).toBe(CW_EMPTY_VALUE);
		expect(cells(rows()[0]).slice(5)).toEqual([CW_EMPTY_VALUE, CW_EMPTY_VALUE]);
	});

	it('says when the users could not be loaded', () => {
		render([], true);

		expect(document.querySelector('.app-notice--danger')?.textContent).toContain(
			m.admin_users_load_failed()
		);
		expect(document.getElementById('admin-users-table')).toBeNull();
		expect(activeCard()).toBeUndefined();
	});
});
