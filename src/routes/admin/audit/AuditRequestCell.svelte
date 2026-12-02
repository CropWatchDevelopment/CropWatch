<script lang="ts">
	import { resolve } from '$app/paths';
	import { cwCopyLabels } from '#lib/i18n/cwuiLabels.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { CwCopy } from '@cropwatchdevelopment/cwui';
	import { shortRequestId } from './audit-format';

	let { requestId }: { requestId: string | null } = $props();
</script>

{#if requestId}
	<span class="audit-request">
		<a
			href={resolve('/admin/audit/requests/[requestId]', { requestId })}
			aria-label={m.admin_audit_request_title({ id: requestId })}
		>
			<code>{shortRequestId(requestId)}</code>
		</a>
		<CwCopy value={requestId} size="sm" labels={cwCopyLabels()} />
	</span>
{:else}
	<span class="audit-dash">—</span>
{/if}
