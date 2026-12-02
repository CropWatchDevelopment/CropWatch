<script lang="ts">
	import type { AuditRowChangeDto } from '#lib/api/api.dtos.ts';
	import { m } from '#lib/paraglide/messages.js';
	import AuditOperationChip from './AuditOperationChip.svelte';
	import AuditRequestCell from './AuditRequestCell.svelte';
	import AuditWhen from './AuditWhen.svelte';
	import {
		fieldChanges,
		formatAuditValue,
		formatRowKey,
		ROW_CHANGE_OPERATION,
		VISIBLE_FIELD_COUNT,
		type FieldChange
	} from './audit-format';
	import './audit-table.css';

	let {
		changes,
		showRequest = true
	}: {
		changes: AuditRowChangeDto[];
		/** Off on a request's own page, where every row shares the request. */
		showRequest?: boolean;
	} = $props();
</script>

<!-- One changed value: struck through when it went, plain when it arrived. -->
{#snippet value(raw: unknown, kind: 'old' | 'new')}
	{#if raw === null || raw === undefined}
		<span class="audit-dash">—</span>
	{:else if kind === 'old'}
		<del>{formatAuditValue(raw)}</del>
	{:else}
		<ins>{formatAuditValue(raw)}</ins>
	{/if}
{/snippet}

{#snippet fields(op: AuditRowChangeDto['op'], list: FieldChange[])}
	<dl class="audit-diff">
		{#each list as field (field.column)}
			<dt>{field.column}</dt>
			<dd>
				{#if op === 'UPDATE'}
					{@render value(field.before, 'old')}<span class="audit-diff__arrow" aria-hidden="true">
						→
					</span><span class="sr-only">{m.admin_audit_changed_to()}</span>{@render value(
						field.after,
						'new'
					)}
				{:else if op === 'INSERT'}
					{@render value(field.after, 'new')}
				{:else}
					{@render value(field.before, 'old')}
				{/if}
			</dd>
		{/each}
	</dl>
{/snippet}

<div class="audit-table-wrap">
	<table class="audit-table">
		<thead>
			<tr>
				<th scope="col" class="audit-table__fit">{m.admin_audit_col_time()}</th>
				<th scope="col" class="audit-table__fit">{m.admin_audit_col_operation()}</th>
				<th scope="col" class="audit-table__change">{m.admin_audit_col_change()}</th>
				<th scope="col">{m.admin_audit_col_user()}</th>
				<th scope="col">{m.admin_audit_col_item()}</th>
				<th scope="col" class="audit-table__narrow">{m.admin_audit_col_id()}</th>
				{#if showRequest}<th scope="col" class="audit-table__fit">
						{m.admin_audit_col_request()}
					</th>{/if}
			</tr>
		</thead>
		<tbody>
			{#each changes as change (change.id)}
				{@const list = fieldChanges(change)}
				{@const context = [
					change.template_id === null
						? null
						: m.admin_audit_template_ref({ id: String(change.template_id) }),
					change.dev_eui,
					change.location_id === null
						? null
						: m.admin_audit_location_ref({ id: String(change.location_id) })
				].filter(Boolean)}
				<tr class="audit-change">
					<td data-label={m.admin_audit_col_time()} class="audit-table__fit">
						<div class="audit-cell">
							<AuditWhen at={change.occurred_at} />
						</div>
					</td>
					<td data-label={m.admin_audit_col_operation()} class="audit-table__fit">
						<div class="audit-cell">
							<AuditOperationChip operation={ROW_CHANGE_OPERATION[change.op]} />
						</div>
					</td>
					<td data-label={m.admin_audit_col_change()} class="audit-table__change">
						<div class="audit-cell">
							{#if list.length === 0}
								<span class="audit-dash">—</span>
							{:else}
								{@render fields(change.op, list.slice(0, VISIBLE_FIELD_COUNT))}
								{#if list.length > VISIBLE_FIELD_COUNT}
									<details class="audit-diff__more">
										<summary>
											{m.admin_audit_more_fields({
												count: String(list.length - VISIBLE_FIELD_COUNT)
											})}
										</summary>
										{@render fields(change.op, list.slice(VISIBLE_FIELD_COUNT))}
									</details>
								{/if}
							{/if}
						</div>
					</td>
					<td data-label={m.admin_audit_col_user()} class="audit-wrap">
						<div class="audit-cell">
							{change.actor_email ??
								change.actor_label ??
								change.db_role ??
								m.admin_audit_unknown_actor()}
							<span class="audit-sub">
								{[change.source, change.reason].filter(Boolean).join(' · ')}
							</span>
						</div>
					</td>
					<td data-label={m.admin_audit_col_item()}>
						<div class="audit-cell">
							<code class="audit-wrap">{change.table_name}</code>
							{#if context.length > 0}
								<span class="audit-sub">{context.join(' · ')}</span>
							{/if}
						</div>
					</td>
					<td data-label={m.admin_audit_col_id()} class="audit-table__narrow">
						<div class="audit-cell">
							<code class="audit-wrap">{formatRowKey(change.row_key)}</code>
						</div>
					</td>
					{#if showRequest}
						<td data-label={m.admin_audit_col_request()} class="audit-table__fit">
							<div class="audit-cell">
								<AuditRequestCell requestId={change.request_id} />
							</div>
						</td>
					{/if}
				</tr>
			{/each}
		</tbody>
	</table>
</div>
