<script lang="ts">
	import { resolve } from '$app/paths';
	import { m } from '#lib/paraglide/messages.js';

	let { current }: { current: 'events' | 'changes' } = $props();
</script>

<nav class="flex gap-2" aria-label={m.admin_audit_title()}>
	<a
		class="audit-tab"
		class:audit-tab--current={current === 'events'}
		aria-current={current === 'events' ? 'page' : undefined}
		href={resolve('/admin/audit')}
	>
		{m.admin_audit_tab_events()}
	</a>
	<a
		class="audit-tab"
		class:audit-tab--current={current === 'changes'}
		aria-current={current === 'changes' ? 'page' : undefined}
		href={resolve('/admin/audit/changes')}
	>
		{m.admin_audit_tab_changes()}
	</a>
</nav>

<style>
	.audit-tab {
		border-radius: var(--cw-radius-md, 0.5rem);
		padding: 0.375rem 0.75rem;
		color: var(--cw-text-secondary);
		text-decoration: none;
	}
	.audit-tab:hover {
		background: var(--cw-bg-muted);
	}
	.audit-tab--current {
		background: var(--cw-bg-muted);
		color: var(--cw-text-primary);
		font-weight: 600;
	}
</style>
