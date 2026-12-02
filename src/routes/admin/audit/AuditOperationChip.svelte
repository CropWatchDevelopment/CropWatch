<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import { CwChip } from '@cropwatchdevelopment/cwui';
	import type { AuditOperation } from './audit-format';

	let { operation }: { operation: AuditOperation | null } = $props();

	// Each chip carries its word; the tone only backs it up.
	const OPERATION = {
		create: { tone: 'success', label: m.admin_audit_op_create() },
		read: { tone: 'secondary', label: m.admin_audit_op_read() },
		update: { tone: 'info', label: m.admin_audit_op_update() },
		delete: { tone: 'danger', label: m.admin_audit_op_delete() }
	} as const;
</script>

{#if operation}
	<CwChip
		size="sm"
		variant="soft"
		tone={OPERATION[operation].tone}
		label={OPERATION[operation].label}
	/>
{:else}
	<span class="audit-dash">—</span>
{/if}
