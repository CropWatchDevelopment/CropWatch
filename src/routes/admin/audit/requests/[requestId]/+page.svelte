<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { AppNotice, AppPage } from '#lib/components/layout/index.ts';
	import { formatDateTime } from '#lib/i18n/format.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { CwButton, CwCard } from '@cropwatchdevelopment/cwui';
	import AuditChangeTable from '../../AuditChangeTable.svelte';
	import AuditOperationChip from '../../AuditOperationChip.svelte';
	import { eventOperation, formatAuditValue, summarizeRowChanges } from '../../audit-format';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const summary = $derived(summarizeRowChanges(data.trail?.row_changes ?? []));
	const DATE_TIME: Intl.DateTimeFormatOptions = {
		year: 'numeric',
		month: '2-digit',
		day: '2-digit',
		hour: '2-digit',
		minute: '2-digit',
		second: '2-digit'
	};
</script>

<svelte:head>
	<title>{m.admin_audit_request_title({ id: data.requestId })}</title>
</svelte:head>

<AppPage>
	<CwButton variant="secondary" size="sm" onclick={() => goto(resolve('/admin/audit'))}>
		&larr; {m.action_back()}
	</CwButton>

	{#if data.loadFailed || !data.trail}
		<AppNotice tone="danger"><p>{m.admin_audit_load_failed()}</p></AppNotice>
	{:else if data.trail.events.length === 0 && data.trail.row_changes.length === 0}
		<AppNotice tone="neutral"><p>{m.admin_audit_request_not_found()}</p></AppNotice>
	{:else}
		<CwCard title={m.admin_audit_request_actions()} subtitle={data.requestId} elevated>
			<div class="flex flex-col gap-4 p-4">
				{#each data.trail.events as event (event.id)}
					<dl class="audit-facts">
						<dt>{m.admin_audit_col_time()}</dt>
						<dd>{formatDateTime(event.occurred_at, DATE_TIME)}</dd>
						<dt>{m.admin_audit_col_operation()}</dt>
						<dd><AuditOperationChip operation={eventOperation(event)} /></dd>
						<dt>{m.admin_audit_col_user()}</dt>
						<dd>{event.actor_email ?? m.admin_audit_unknown_actor()} ({event.actor_type})</dd>
						<dt>{m.admin_audit_col_action()}</dt>
						<dd><code>{event.action}</code> — {event.outcome} ({event.status_code ?? '—'})</dd>
						<dt>{m.admin_audit_col_item()}</dt>
						<dd>
							{[event.target_type, event.target_id, event.dev_eui].filter(Boolean).join(' · ') ||
								'—'}
						</dd>
						<dt>{m.admin_audit_col_client()}</dt>
						<dd>{event.client ?? '—'} · {event.ip ?? '—'} · {event.user_agent ?? '—'}</dd>
						<dt>{m.admin_audit_request_body()}</dt>
						<dd><pre class="audit-json">{formatAuditValue(event.details)}</pre></dd>
					</dl>
				{/each}
			</div>
		</CwCard>

		<CwCard title={m.admin_audit_request_summary()} elevated>
			<div class="p-4">
				{#if summary.length === 0}
					<p>{m.admin_audit_request_no_changes()}</p>
				{:else}
					<ul class="flex flex-col gap-1">
						{#each summary as row (row.table)}
							<li>
								{m.admin_audit_request_summary_line({
									table: row.table,
									added: String(row.added),
									changed: String(row.changed),
									removed: String(row.removed)
								})}
							</li>
						{/each}
					</ul>
				{/if}
			</div>
		</CwCard>

		{#if data.trail.row_changes.length > 0}
			<CwCard title={m.admin_audit_request_changes()} elevated>
				<AuditChangeTable changes={data.trail.row_changes} showRequest={false} />
			</CwCard>
		{/if}
	{/if}
</AppPage>

<style>
	.audit-facts {
		display: grid;
		grid-template-columns: max-content 1fr;
		gap: 0.25rem 1rem;
		font-size: 0.875rem;
	}
	.audit-facts dt {
		color: var(--cw-text-secondary);
	}
	.audit-facts dd {
		margin: 0;
		word-break: break-word;
	}
	.audit-json {
		margin: 0;
		white-space: pre-wrap;
		font-size: 0.8125rem;
	}
</style>
