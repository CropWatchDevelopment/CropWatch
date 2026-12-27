<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { CwButton, CwCard } from '@cropwatchdevelopment/cwui';
	import { apiErrorMessage } from '#lib/api/api-error.ts';
	import { getAppContext } from '#lib/appContext.svelte.ts';
	import Icon from '#lib/components/Icon.svelte';
	import { AppNotice, AppPage } from '#lib/components/layout/index.ts';
	import { getUiLocale } from '#lib/i18n/format.ts';
	import PRINT_ICON from '#lib/images/icons/print.svg';
	import { backHref } from '#lib/navigation/backTo.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { getServices } from '#lib/services/context.ts';
	import { naturalSort } from '#lib/utils/natural-sort.ts';
	import { printElement } from '#lib/utils/print-element.ts';
	import type { PageProps } from './$types';
	import CompareControls from './CompareControls.svelte';
	import CompareReport from './CompareReport.svelte';
	import { CompareData } from './compare-data.svelte.ts';
	import { readSelection, todayIn, writeSelection, type CompareSelection } from './compare-params';
	import { compareSides, cropNames } from './compare-view';

	let { data }: PageProps = $props();

	const app = getAppContext();
	const services = getServices();
	const compare = new CompareData({
		fetcher: (query, options) => services.soilAnalytics.getAnalytics(query, options)
	});

	/** Empty on the server, which does not know the browser's time zone. */
	let timezone = $state('');
	let printing = $state(false);
	let sheet = $state<HTMLElement>();

	onMount(() => {
		timezone = app.preferences?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
		return () => compare.cancel();
	});

	const sensors = $derived(
		naturalSort(data.sensors, (sensor) => sensor.name, { locale: getUiLocale() })
	);
	const today = $derived(timezone ? todayIn(timezone) : '');
	const selection = $derived(
		today
			? readSelection(
					page.url.searchParams,
					sensors.map((sensor) => sensor.devEui),
					today
				)
			: null
	);

	function load() {
		if (!selection) return;
		const { sensorA, sensorB, periodA, periodB } = selection;
		void compare.load(
			{ devEui: sensorA, ...periodA, timezone },
			{ devEui: sensorB, ...periodB, timezone }
		);
	}

	$effect(load);

	function select(next: CompareSelection) {
		void goto(
			resolve(`/compare${writeSelection(next, page.url.searchParams.get('backTo'))}` as '/compare'),
			{ replace: true, reset: false }
		);
	}

	/** Lays the report out at the width of the paper, prints that and removes it again. */
	async function print() {
		if (printing) return;
		printing = true;
		try {
			await tick();
			// The charts measure their width after the first layout.
			await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
			if (sheet) await printElement(sheet, { title: m.compare_title() });
		} finally {
			printing = false;
		}
	}
</script>

<svelte:head>
	<title>{m.compare_title()}</title>
</svelte:head>

<AppPage>
	{#if page.url.searchParams.has('backTo')}
		<CwButton
			id="compare-back-button"
			variant="secondary"
			size="sm"
			onclick={() => goto(resolve(backHref(page.url, '/') as '/'))}
		>
			&larr; {m.action_back()}
		</CwButton>
	{/if}
	<header class="head">
		<h1>{m.compare_title()}</h1>
		<CwButton
			id="compare-print-button"
			variant="secondary"
			size="sm"
			disabled={!compare.shown || compare.loading}
			loading={printing}
			onclick={print}
		>
			<Icon src={PRINT_ICON} class="print-icon" />
			{m.compare_print()}
		</CwButton>
	</header>

	{#if data.failed}
		<AppNotice tone="danger"><p>{m.compare_load_failed()}</p></AppNotice>
	{:else if sensors.length === 0}
		<AppNotice tone="info"><p>{m.compare_no_sensors()}</p></AppNotice>
	{:else if !selection}
		<CwCard loading />
	{:else}
		<CompareControls
			{sensors}
			{selection}
			{today}
			note={compare.shown ? cropNames(compare.shown) : undefined}
			onchange={select}
		/>
		{#if compare.error}
			<AppNotice tone="danger" role="alert">
				<p>{apiErrorMessage(compare.error, m.compare_load_failed())}</p>
				<CwButton id="compare-retry-button" variant="secondary" size="sm" onclick={load}>
					{m.action_try_again()}
				</CwButton>
			</AppNotice>
		{:else if compare.shown}
			<div class="result" class:result--old={compare.loading} aria-busy={compare.loading}>
				<CompareReport reports={compare.shown} preferences={app.preferences} {today} />
			</div>
		{:else}
			<CwCard title={m.compare_what_changed()} headingLevel={2} loading />
		{/if}
	{/if}
</AppPage>

{#if printing && compare.shown}
	{@const sides = compareSides(compare.shown, today)}
	<div class="paper" inert>
		<div bind:this={sheet} class="sheet">
			<h1>{m.compare_title()}</h1>
			<p>
				{#each sides as side, i (i)}
					{i > 0 ? ' / ' : ''}{[side.name, side.detail].filter(Boolean).join(' · ')}
				{/each}
			</p>
			{#if cropNames(compare.shown)}<p>{cropNames(compare.shown)}</p>{/if}
			<CompareReport reports={compare.shown} preferences={app.preferences} {today} print />
		</div>
	</div>
{/if}

<style>
	.head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--cw-space-3);
	}

	.head :global(.print-icon) {
		inline-size: 1rem;
		block-size: 1rem;
	}

	h1 {
		margin: 0;
		font-size: var(--cw-text-2xl);
		font-weight: var(--cw-font-bold);
		color: var(--cw-text-primary);
	}

	.result {
		transition: opacity var(--cw-duration-fast) var(--cw-ease-default);
	}

	.result--old {
		opacity: 0.55;
	}

	/* A4 without its margins, out of sight while it is laid out. */
	.paper {
		position: fixed;
		top: 0;
		left: -200vw;
		width: 186mm;
	}

	.sheet p {
		margin: 0;
		font-size: var(--cw-text-sm);
		color: var(--cw-text-secondary);
	}

	.sheet > :global(.report) {
		margin-top: var(--cw-space-3);
	}

	/* Phones: the shell is edge-to-edge; the title keeps off the edge. */
	@media (max-width: 639px) {
		.head {
			padding-inline: var(--cw-space-3);
		}
	}
</style>
