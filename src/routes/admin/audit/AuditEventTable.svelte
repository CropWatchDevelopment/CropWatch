<script lang="ts">
	import type { AuditEventDto } from '#lib/api/api.dtos.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { CwChip } from '@cropwatchdevelopment/cwui';
	import AuditOperationChip from './AuditOperationChip.svelte';
	import AuditRequestCell from './AuditRequestCell.svelte';
	import AuditWhen from './AuditWhen.svelte';
	import { eventOperation } from './audit-format';
	import './audit-table.css';

	let { events }: { events: AuditEventDto[] } = $props();

	// Only a denied or failed action gets a coloured chip; success stays quiet.
	const PROBLEM = {
		denied: { tone: 'warning', label: m.admin_audit_outcome_denied() },
		failed: { tone: 'danger', label: m.admin_audit_outcome_failed() }
	} as const;
</script>

<div class="audit-table-wrap">
	<table class="audit-table">
		<thead>
			<tr>
				<th scope="col" class="audit-table__fit">{m.admin_audit_col_time()}</th>
				<th scope="col" class="audit-table__fit">{m.admin_audit_col_operation()}</th>
				<th scope="col">{m.admin_audit_col_action()}</th>
				<th scope="col">{m.admin_audit_col_user()}</th>
				<th scope="col">{m.admin_audit_col_item()}</th>
				<th scope="col" class="audit-table__narrow">{m.admin_audit_col_id()}</th>
				<th scope="col" class="audit-table__fit">{m.admin_audit_col_request()}</th>
			</tr>
		</thead>
		<tbody>
			{#each events as event (event.id)}
				{@const context = [
					event.dev_eui && event.dev_eui !== event.target_id ? event.dev_eui : null,
					event.location_id === null
						? null
						: m.admin_audit_location_ref({ id: String(event.location_id) })
				].filter(Boolean)}
				<tr class="audit-event">
					<td data-label={m.admin_audit_col_time()} class="audit-table__fit">
						<div class="audit-cell">
							<AuditWhen at={event.occurred_at} />
						</div>
					</td>
					<td data-label={m.admin_audit_col_operation()} class="audit-table__fit">
						<div class="audit-cell">
							<AuditOperationChip operation={eventOperation(event)} />
						</div>
					</td>
					<td data-label={m.admin_audit_col_action()}>
						<div class="audit-cell">
							<code class="audit-wrap">{event.action}</code>
							{#if event.outcome === 'success'}
								<span class="audit-sub audit-num">
									{[m.admin_audit_outcome_success(), event.status_code].filter(Boolean).join(' · ')}
								</span>
							{:else}
								<span class="audit-event__problem">
									<CwChip
										size="sm"
										variant="soft"
										tone={PROBLEM[event.outcome].tone}
										label={PROBLEM[event.outcome].label}
									/>
									{#if event.status_code}
										<span class="audit-sub audit-num">{event.status_code}</span>
									{/if}
								</span>
							{/if}
						</div>
					</td>
					<td data-label={m.admin_audit_col_user()} class="audit-wrap">
						<div class="audit-cell">
							{event.actor_email ?? m.admin_audit_unknown_actor()}
							<span class="audit-sub">
								{[event.actor_type, event.client, event.ip].filter(Boolean).join(' · ')}
							</span>
						</div>
					</td>
					<td data-label={m.admin_audit_col_item()}>
						<div class="audit-cell">
							{#if event.target_type}
								<code class="audit-wrap">{event.target_type}</code>
							{:else if context.length === 0}
								<span class="audit-dash">—</span>
							{/if}
							{#if context.length > 0}
								<span class="audit-sub">{context.join(' · ')}</span>
							{/if}
						</div>
					</td>
					<td data-label={m.admin_audit_col_id()} class="audit-table__narrow">
						<div class="audit-cell">
							{#if event.target_id}
								<code class="audit-wrap">{event.target_id}</code>
							{:else}
								<span class="audit-dash">—</span>
							{/if}
						</div>
					</td>
					<td data-label={m.admin_audit_col_request()} class="audit-table__fit">
						<div class="audit-cell">
							<AuditRequestCell requestId={event.request_id} />
						</div>
					</td>
				</tr>
			{/each}
		</tbody>
	</table>
</div>

<style>
	.audit-event__problem {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--cw-space-1) var(--cw-space-2);
		margin-top: var(--cw-space-1);
	}

	.audit-event__problem .audit-sub {
		margin-top: 0;
	}
</style>
