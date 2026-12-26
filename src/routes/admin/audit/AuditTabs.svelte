<script lang="ts">
	import { resolve } from '$app/paths';
	import { m } from '#lib/paraglide/messages.js';
	import { CwTabs } from '@cropwatchdevelopment/cwui';

	let { current }: { current: 'events' | 'changes' } = $props();

	const tabs = [
		{ id: 'events', label: m.admin_audit_tab_events(), href: resolve('/admin/audit') },
		{ id: 'changes', label: m.admin_audit_tab_changes(), href: resolve('/admin/audit/changes') }
	];
</script>

<CwTabs variant="pill" label={m.admin_audit_title()} {tabs} value={current} />
