<!-- The Admin page: its tabs, with the open page inside them. Staff only; every page's load checks that. -->
<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { AppPage } from '#lib/components/layout/index.ts';
	import GROUP_ICON from '#lib/images/icons/group.svg';
	import HISTORY_ICON from '#lib/images/icons/history.svg';
	import RECEIPT_ICON from '#lib/images/icons/receipt.svg';
	import { m } from '#lib/paraglide/messages.js';
	import { CwButton, CwTabs } from '@cropwatchdevelopment/cwui';
	import type { LayoutProps } from './$types';

	// `children` is the open page: SvelteKit hands it over as a snippet.
	let { children }: LayoutProps = $props();

	const tabs = [
		{
			id: 'billing',
			label: m.admin_billing_title(),
			icon: RECEIPT_ICON,
			href: resolve('/admin/billing')
		},
		{
			id: 'audit',
			label: m.admin_audit_title(),
			icon: HISTORY_ICON,
			href: resolve('/admin/audit')
		},
		{ id: 'users', label: m.admin_users_title(), icon: GROUP_ICON, href: resolve('/admin/users') }
	];
	// Every page of a tab is below /admin/<tab>.
	const openTab = $derived(page.route.id?.split('/')[2]);

	// One request of the audit log goes back to the log, everything else to the dashboard.
	const backTo = $derived(page.params.requestId ? '/admin/audit' : '/');
</script>

<AppPage>
	<CwButton
		id="admin-back-button"
		variant="secondary"
		size="sm"
		onclick={() => goto(resolve(backTo))}
	>
		&larr; {m.action_back()}
	</CwButton>

	<CwTabs id="admin-tabs" label={m.nav_admin()} {tabs} value={openTab}>
		<div class="flex flex-col gap-4">
			{@render children()}
		</div>
	</CwTabs>
</AppPage>
