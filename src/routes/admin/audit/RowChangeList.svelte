<script lang="ts">
	import { resolve } from '$app/paths';
	import type { AuditRowChangeDto } from '#lib/api/api.dtos.ts';
	import { formatDateTime } from '#lib/i18n/format.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { CwChip } from '@cropwatchdevelopment/cwui';
	import { fieldChanges, formatAuditValue } from './audit-format';

	let { changes, linkRequests = true }: { changes: AuditRowChangeDto[]; linkRequests?: boolean } =
		$props();

	const OP = {
		INSERT: { tone: 'success', label: m.admin_audit_op_insert() },
		UPDATE: { tone: 'info', label: m.admin_audit_op_update() },
		DELETE: { tone: 'danger', label: m.admin_audit_op_delete() }
	} as const;
	const DATE_TIME: Intl.DateTimeFormatOptions = {
		year: 'numeric',
		month: '2-digit',
		day: '2-digit',
		hour: '2-digit',
		minute: '2-digit',
		second: '2-digit'
	};
</script>

<ul class="flex flex-col gap-3">
	{#each changes as change (change.id)}
		<li class="row-change">
			<div class="flex flex-wrap items-center gap-2">
				<CwChip size="sm" tone={OP[change.op].tone} label={OP[change.op].label} />
				<code>{change.table_name}</code>
				<code class="row-change__muted">{formatAuditValue(change.row_key)}</code>
				<span class="row-change__muted">{formatDateTime(change.occurred_at, DATE_TIME)}</span>
				<span class="row-change__muted">
					{change.actor_email ??
						change.actor_label ??
						change.db_role ??
						m.admin_audit_unknown_actor()}
					· {change.source}{change.reason ? ` · ${change.reason}` : ''}
				</span>
				{#if linkRequests && change.request_id}
					<a
						class="row-change__link"
						href={resolve('/admin/audit/requests/[requestId]', { requestId: change.request_id })}
					>
						{m.admin_audit_details()}
					</a>
				{/if}
			</div>
			<table class="row-change__values">
				<thead>
					<tr>
						<th>{m.admin_audit_col_values()}</th>
						{#if change.op !== 'INSERT'}<th>{m.admin_audit_before()}</th>{/if}
						{#if change.op !== 'DELETE'}<th>{m.admin_audit_after()}</th>{/if}
					</tr>
				</thead>
				<tbody>
					{#each fieldChanges(change) as field (field.column)}
						<tr>
							<td><code>{field.column}</code></td>
							{#if change.op !== 'INSERT'}<td class="row-change__before">
									{formatAuditValue(field.before)}
								</td>{/if}
							{#if change.op !== 'DELETE'}<td class="row-change__after">
									{formatAuditValue(field.after)}
								</td>{/if}
						</tr>
					{/each}
				</tbody>
			</table>
		</li>
	{/each}
</ul>

<style>
	.row-change {
		border: 1px solid var(--cw-border-default);
		border-radius: var(--cw-radius-md, 0.5rem);
		padding: 0.75rem;
	}
	.row-change__muted {
		color: var(--cw-text-secondary);
		font-size: 0.75rem;
	}
	.row-change__link {
		color: var(--cw-primary-500, var(--cw-text-primary));
		text-decoration: underline;
		font-size: 0.875rem;
	}
	.row-change__values {
		margin-top: 0.5rem;
		width: 100%;
		border-collapse: collapse;
		font-size: 0.8125rem;
	}
	.row-change__values th,
	.row-change__values td {
		padding: 0.25rem 0.5rem;
		border-top: 1px solid var(--cw-border-default);
		text-align: left;
		vertical-align: top;
		word-break: break-word;
	}
	.row-change__values th {
		color: var(--cw-text-secondary);
		font-weight: 600;
	}
	.row-change__before {
		color: var(--cw-danger-600, inherit);
	}
	.row-change__after {
		color: var(--cw-success-600, inherit);
	}
</style>
