<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { AppActionRow, AppFormStack, AppNotice, AppPage } from '#lib/components/layout/index.ts';
	import { cwDropdownLabels } from '#lib/i18n/cwuiLabels.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { CwButton, CwCard, CwCheckbox, CwDropdown, CwInput } from '@cropwatchdevelopment/cwui';
	import AuditChangeTable from '../AuditChangeTable.svelte';
	import AuditTabs from '../AuditTabs.svelte';
	import { olderPageSearch } from '../audit-filters';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const olderHref = $derived(
		data.next
			? `${resolve('/admin/audit/changes')}${olderPageSearch(page.url.searchParams, data.next)}`
			: null
	);

	const opOptions = [
		{ label: m.admin_audit_any(), value: '' },
		{ label: m.admin_audit_op_create(), value: 'INSERT' },
		{ label: m.admin_audit_op_update(), value: 'UPDATE' },
		{ label: m.admin_audit_op_delete(), value: 'DELETE' }
	];
</script>

<svelte:head>
	<title>{m.admin_audit_tab_changes()}</title>
</svelte:head>

<AppPage>
	<AuditTabs current="changes" />

	<CwCard title={m.admin_audit_tab_changes()} subtitle={m.admin_audit_changes_subtitle()} elevated>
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
							name="table_name"
							label={m.admin_audit_filter_table()}
							value={data.form.table_name}
							placeholder="cw_report_template_alert_points"
						/>
						<CwDropdown
							name="op"
							label={m.admin_audit_filter_op()}
							options={opOptions}
							value={data.form.op}
							labels={cwDropdownLabels()}
						/>
						<CwInput
							name="template_id"
							label={m.admin_audit_filter_template()}
							value={data.form.template_id}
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
						name="without_request"
						label={m.admin_audit_filter_without_request()}
						checked={data.form.without_request}
					/>
					<AppActionRow>
						<a class="audit-link" href={resolve('/admin/audit/changes')}>{m.admin_audit_reset()}</a>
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
	{:else if data.changes.length === 0}
		<AppNotice tone="neutral"><p>{m.admin_audit_empty()}</p></AppNotice>
	{:else}
		<CwCard>
			<AuditChangeTable changes={data.changes} />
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
