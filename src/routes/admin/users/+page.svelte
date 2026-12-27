<script lang="ts">
	import { refreshAll } from '$app/navigation';
	import type { AdminUserDto } from '#lib/api/api.dtos.ts';
	import Icon from '#lib/components/Icon.svelte';
	import { AppNotice } from '#lib/components/layout/index.ts';
	import { cwDataTableLabels } from '#lib/i18n/cwuiLabels.ts';
	import { formatDate, formatDateTime, formatNumber } from '#lib/i18n/format.ts';
	import STAR_ICON from '#lib/images/icons/star.svg';
	import { m } from '#lib/paraglide/messages.js';
	import { createClientTableLoader } from '#lib/utils/clientTableLoader.ts';
	import {
		CW_EMPTY_VALUE,
		CwCard,
		CwChip,
		CwDataTable,
		type CwColumnDef
	} from '@cropwatchdevelopment/cwui';
	import { onMount } from 'svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const requests = (count: number | null) =>
		count === null ? CW_EMPTY_VALUE : formatNumber(count);

	function lastActive(user: AdminUserDto): string {
		if (user.lastActiveAt) return formatDateTime(user.lastActiveAt);
		// Without a time, only an account that never logged in is sure to be unused.
		return user.lastLoginAt ? CW_EMPTY_VALUE : m.admin_users_never_logged_in();
	}

	const columns: CwColumnDef<AdminUserDto>[] = [
		{
			key: 'email',
			header: m.admin_users_col_user(),
			sortable: true,
			cell: (user) => user.email ?? user.userId
		},
		{
			key: 'lastActiveAt',
			header: m.admin_users_col_last_active(),
			sortable: true,
			cell: lastActive
		},
		{
			key: 'lastLoginAt',
			header: m.admin_users_col_last_login(),
			sortable: true,
			cell: (user) =>
				user.lastLoginAt ? formatDateTime(user.lastLoginAt) : m.admin_users_never_logged_in()
		},
		{
			key: 'createdAt',
			header: m.admin_users_col_created(),
			sortable: true,
			cell: (user) => formatDate(user.createdAt)
		},
		{
			key: 'banned',
			header: m.admin_users_col_banned(),
			sortable: true,
			cell: (user) => (user.banned ? m.admin_users_banned_yes() : m.admin_users_banned_no())
		},
		{
			key: 'requestsToday',
			header: m.admin_users_col_requests_today(),
			sortable: true,
			numeric: true,
			cell: (user) => requests(user.requestsToday)
		},
		{
			key: 'requestsPerDay',
			header: m.admin_users_col_requests_per_day(),
			sortable: true,
			numeric: true,
			cell: (user) => requests(user.requestsPerDay)
		}
	];

	/** Whether the date in the last active column is today's. */
	const activeToday = (user: AdminUserDto) =>
		!!user.lastActiveAt && new Date(user.lastActiveAt).toDateString() === new Date().toDateString();

	// The server's day is not the viewer's, so the number appears once in the browser.
	let mounted = $state(false);
	onMount(() => {
		mounted = true;
	});
	/** How many accounts have a star. Null: not known, as nobody's last activity is. */
	const activeCount = $derived(
		mounted && data.users.some((user) => user.lastActiveAt)
			? data.users.filter(activeToday).length
			: null
	);

	/** The small line below a cell's text. */
	function detailOf(user: AdminUserDto, column: string): string | null {
		if (column === 'email') return user.fullName;
		if (column === 'requestsToday' && user.refusedToday) {
			return m.admin_users_refused({ count: formatNumber(user.refusedToday) });
		}
		return null;
	}

	// Without a chosen column the rows keep the API's order: the last active first.
	const loadData = createClientTableLoader(() => data.users, {
		searchText: (user) => [user.email, user.fullName, user.userId].join(' ')
	});
</script>

<svelte:head>
	<title>{m.admin_users_title()} - CropWatch</title>
</svelte:head>

{#if data.loadFailed}
	<AppNotice tone="danger"><p>{m.admin_users_load_failed()}</p></AppNotice>
{:else}
	<CwCard padded={false} elevated class="admin-users__active-card">
		<div class="admin-users__active">
			<div class="admin-users__active-head">
				{m.admin_users_active_today()}
				<Icon src={STAR_ICON} class="admin-users__today" />
			</div>
			<div class="admin-users__active-value">
				{activeCount === null ? CW_EMPTY_VALUE : formatNumber(activeCount)}
			</div>
			<div class="admin-users__active-of">
				{m.admin_users_active_today_of({ total: formatNumber(data.users.length) })}
			</div>
		</div>
	</CwCard>

	<CwCard title={m.admin_users_title()} subtitle={m.admin_users_subtitle()} elevated>
		<CwDataTable
			id="admin-users-table"
			labels={{ ...cwDataTableLabels(), noSort: m.admin_users_last_active_first() }}
			{columns}
			{loadData}
			rowKey="userId"
			pageSize={25}
			pageSizeOptions={[25, 50, 100]}
			onRefresh={() => refreshAll()}
		>
			{#snippet cell(user: AdminUserDto, col: CwColumnDef<AdminUserDto>, text: string)}
				{@const detail = detailOf(user, col.key)}
				<!-- One element per cell: on phones the table puts the column's name next to it. -->
				<span class="admin-users__cell">
					{#if col.key === 'banned' && user.banned}
						<CwChip label={text} tone="danger" size="sm" />
					{:else}
						{text}
					{/if}
					{#if col.key === 'lastActiveAt' && activeToday(user)}
						<Icon
							src={STAR_ICON}
							alt={m.admin_users_active_today()}
							title={m.admin_users_active_today()}
							class="admin-users__today"
						/>
					{/if}
					{#if detail}<span class="admin-users__detail">{detail}</span>{/if}
				</span>
			{/snippet}
		</CwDataTable>
	</CwCard>
{/if}

<style>
	:global(.admin-users__active-card) {
		flex-shrink: 0;
		width: 100%;
		max-width: 16rem;
	}

	.admin-users__active {
		display: flex;
		flex-direction: column;
		gap: 0.625rem;
	}

	.admin-users__active-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--cw-space-2);
		color: var(--cw-text-muted);
		font-size: 0.8125rem;
		font-weight: var(--cw-font-semibold);
	}

	.admin-users__active-value {
		color: var(--cw-text-primary);
		font-size: var(--cw-text-3xl);
		font-weight: var(--cw-font-bold);
		font-variant-numeric: tabular-nums;
		letter-spacing: -0.02em;
		line-height: 1;
	}

	.admin-users__active-of {
		color: var(--cw-text-muted);
		font-size: 0.8125rem;
	}

	.admin-users__active-head :global(.admin-users__today),
	.admin-users__cell :global(.admin-users__today) {
		width: 1.125rem;
		height: 1.125rem;
		color: var(--cw-accent);
		vertical-align: text-bottom;
	}

	.admin-users__detail {
		display: block;
		color: var(--cw-text-muted);
		font-size: var(--cw-text-xs);
	}
</style>
