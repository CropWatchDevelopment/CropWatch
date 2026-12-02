<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { AppActionRow, AppFormStack, AppNotice, AppPage } from '#lib/components/layout/index.ts';
	import { cwDropdownLabels } from '#lib/i18n/cwuiLabels.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { CwButton, CwCard, CwCheckbox, CwDropdown, CwInput } from '@cropwatchdevelopment/cwui';
	import AuditEventTable from './AuditEventTable.svelte';
	import AuditTabs from './AuditTabs.svelte';
	import { olderPageSearch } from './audit-filters';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const olderHref = $derived(
		data.next
			? `${resolve('/admin/audit')}${olderPageSearch(page.url.searchParams, data.next)}`
			: null
	);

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
			<AuditEventTable events={data.events} />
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
	.audit-link {
		color: var(--cw-primary-500, var(--cw-text-primary));
		text-decoration: underline;
		align-self: center;
	}
</style>
