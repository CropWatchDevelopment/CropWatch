<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { AppActionRow, AppFormStack, AppNotice, AppPage } from '#lib/components/layout/index.ts';
	import { cwDropdownLabels } from '#lib/i18n/cwuiLabels.ts';
	import { formatDateTime } from '#lib/i18n/format.ts';
	import { m } from '#lib/paraglide/messages.js';
	import {
		CwButton,
		CwCard,
		CwCheckbox,
		CwChip,
		CwDropdown,
		CwInput
	} from '@cropwatchdevelopment/cwui';
	import AuditTabs from './AuditTabs.svelte';
	import { olderPageSearch } from './audit-filters';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const olderHref = $derived(
		data.next
			? `${resolve('/admin/audit')}${olderPageSearch(page.url.searchParams, data.next)}`
			: null
	);

	const DATE_TIME: Intl.DateTimeFormatOptions = {
		year: 'numeric',
		month: '2-digit',
		day: '2-digit',
		hour: '2-digit',
		minute: '2-digit',
		second: '2-digit'
	};
	const outcomeOptions = [
		{ label: m.admin_audit_any(), value: '' },
		{ label: m.admin_audit_outcome_success(), value: 'success' },
		{ label: m.admin_audit_outcome_denied(), value: 'denied' },
		{ label: m.admin_audit_outcome_failed(), value: 'failed' }
	];
	const clientOptions = [
		{ label: m.admin_audit_any(), value: '' },
		...['web', 'android', 'widget', 'api'].map((value) => ({ label: value, value }))
	];
	const OUTCOME = {
		success: { tone: 'success', label: m.admin_audit_outcome_success() },
		denied: { tone: 'warning', label: m.admin_audit_outcome_denied() },
		failed: { tone: 'danger', label: m.admin_audit_outcome_failed() }
	} as const;

	const exportHref = $derived(`${resolve('/admin/audit/export')}${page.url.search}`);
</script>

<svelte:head>
	<title>{m.admin_audit_title()}</title>
</svelte:head>

<AppPage>
	<AuditTabs current="events" />

	<CwCard title={m.admin_audit_title()} subtitle={m.admin_audit_subtitle()} elevated>
		<!-- Re-mounted on every search, so "Clear" really clears the fields. -->
		{#key page.url.search}
			<form method="GET" data-sveltekit-keepfocus>
				<AppFormStack padded>
					<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
						<CwInput
							name="from"
							label={m.admin_audit_filter_from()}
							value={data.form.from}
							placeholder="2026-11-24"
						/>
						<CwInput
							name="to"
							label={m.admin_audit_filter_to()}
							value={data.form.to}
							placeholder="2026-11-30"
						/>
						<CwInput
							name="actor_email"
							label={m.admin_audit_filter_actor()}
							value={data.form.actor_email}
						/>
						<CwInput name="action" label={m.admin_audit_filter_action()} value={data.form.action} />
						<CwDropdown
							name="outcome"
							label={m.admin_audit_filter_outcome()}
							options={outcomeOptions}
							value={data.form.outcome}
							labels={cwDropdownLabels()}
						/>
						<CwDropdown
							name="client"
							label={m.admin_audit_filter_client()}
							options={clientOptions}
							value={data.form.client}
							labels={cwDropdownLabels()}
						/>
						<CwInput
							name="dev_eui"
							label={m.admin_audit_filter_dev_eui()}
							value={data.form.dev_eui}
						/>
						<CwInput name="org_id" label={m.admin_audit_filter_org()} value={data.form.org_id} />
						<CwInput
							name="request_id"
							label={m.admin_audit_filter_request()}
							value={data.form.request_id}
						/>
					</div>
					<CwCheckbox
						name="include_session_refresh"
						label={m.admin_audit_filter_session_refresh()}
						checked={data.form.include_session_refresh}
					/>
					<AppActionRow>
						<a class="audit-link" href={resolve('/admin/audit')}>{m.admin_audit_reset()}</a>
						<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved path plus this page's own query -->
						<a class="audit-link" href={exportHref} data-sveltekit-reload download>
							{m.admin_audit_export()}
						</a>
						<CwButton type="submit" variant="primary">{m.admin_audit_search()}</CwButton>
					</AppActionRow>
				</AppFormStack>
			</form>
		{/key}
	</CwCard>

	{#if data.invalid.length > 0}
		<AppNotice tone="warning">
			<p>{m.admin_audit_invalid_filters({ fields: data.invalid.join(', ') })}</p>
		</AppNotice>
	{/if}

	{#if data.loadFailed}
		<AppNotice tone="danger"><p>{m.admin_audit_load_failed()}</p></AppNotice>
	{:else if data.events.length === 0}
		<AppNotice tone="neutral"><p>{m.admin_audit_empty()}</p></AppNotice>
	{:else}
		<CwCard>
			<div class="overflow-x-auto">
				<table class="audit-table">
					<thead>
						<tr>
							<th>{m.admin_audit_col_time()}</th>
							<th>{m.admin_audit_col_actor()}</th>
							<th>{m.admin_audit_col_action()}</th>
							<th>{m.admin_audit_col_outcome()}</th>
							<th>{m.admin_audit_col_target()}</th>
							<th>{m.admin_audit_col_client()}</th>
							<th><span class="sr-only">{m.admin_audit_details()}</span></th>
						</tr>
					</thead>
					<tbody>
						{#each data.events as event (event.id)}
							<tr>
								<td class="whitespace-nowrap">{formatDateTime(event.occurred_at, DATE_TIME)}</td>
								<td>
									{event.actor_email ?? m.admin_audit_unknown_actor()}
									<span class="audit-muted">{event.actor_type}</span>
								</td>
								<td><code>{event.action}</code></td>
								<td>
									<CwChip
										size="sm"
										tone={OUTCOME[event.outcome].tone}
										label={OUTCOME[event.outcome].label}
									/>
								</td>
								<td>
									{#if event.target_type}
										{event.target_type}{event.target_id ? ` ${event.target_id}` : ''}
									{/if}
									{#if event.dev_eui && event.dev_eui !== event.target_id}
										<span class="audit-muted">{event.dev_eui}</span>
									{/if}
								</td>
								<td>
									{event.client ?? ''}
									<span class="audit-muted">{event.ip ?? ''}</span>
								</td>
								<td>
									{#if event.request_id}
										<a
											class="audit-link"
											href={resolve('/admin/audit/requests/[requestId]', {
												requestId: event.request_id
											})}
										>
											{m.admin_audit_details()}
										</a>
									{/if}
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</CwCard>

		{#if olderHref}
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved path plus this page's own query -->
			<a class="audit-link self-start" href={olderHref}>
				{m.admin_audit_load_more()} &rarr;
			</a>
		{/if}
	{/if}
</AppPage>

<style>
	.audit-table {
		width: 100%;
		border-collapse: collapse;
		font-size: 0.875rem;
	}
	.audit-table th,
	.audit-table td {
		padding: 0.5rem 0.75rem;
		border-bottom: 1px solid var(--cw-border-default);
		text-align: left;
		vertical-align: top;
	}
	.audit-table th {
		color: var(--cw-text-secondary);
		font-weight: 600;
		white-space: nowrap;
	}
	.audit-muted {
		display: block;
		color: var(--cw-text-secondary);
		font-size: 0.75rem;
	}
	.audit-link {
		color: var(--cw-primary-500, var(--cw-text-primary));
		text-decoration: underline;
		align-self: center;
	}
</style>
