<!-- The comparison itself, on screen and (with `print`) on paper. -->
<script lang="ts">
	import {
		CwButton,
		CwCard,
		CwCompareDays,
		CwCompareHours,
		CwCompareTable
	} from '@cropwatchdevelopment/cwui';
	import type { PreferencesDto } from '#lib/api/api.dtos.ts';
	import Icon from '#lib/components/Icon.svelte';
	import { AppNotice } from '#lib/components/layout/index.ts';
	import { getIntlLocale } from '#lib/i18n/format.ts';
	import CHART_ICON from '#lib/images/icons/bar_chart.svg';
	import CLOUD_ICON from '#lib/images/icons/cloud.svg';
	import LIGHT_ICON from '#lib/images/icons/lightbulb.svg';
	import TABLE_ICON from '#lib/images/icons/table.svg';
	import WATER_ICON from '#lib/images/icons/water.svg';
	import { m } from '#lib/paraglide/messages.js';
	import CompareDailyTable from './CompareDailyTable.svelte';
	import type { CompareReports } from './compare-data.svelte.ts';
	import {
		compareChanges,
		compareDays,
		compareGroups,
		compareHours,
		compareSides,
		cropNames,
		formatDay,
		SHORT_LIST,
		soilOnly
	} from './compare-view';

	interface Props {
		reports: CompareReports;
		preferences?: PreferencesDto | null;
		/** Adds the year to dates that are not in this one's. */
		today: string;
		/** Everything open, without buttons. */
		print?: boolean;
	}

	let { reports, preferences, today, print = false }: Props = $props();

	const locale = getIntlLocale();
	let allChanges = $state(false);
	let showTable = $state(false);

	const sides = $derived(compareSides(reports, today));
	const changes = $derived(compareChanges(reports, preferences));
	const rest = $derived(changes.length - SHORT_LIST);
	const listed = $derived(allChanges || print ? changes : changes.slice(0, SHORT_LIST));
	const icons = {
		climate: climateIcon,
		light: lightIcon,
		weather: climateIcon,
		root: rootIcon,
		water: rootIcon,
		traffic: trafficIcon
	};
	const groups = $derived(
		compareGroups(reports, preferences).map((group) => ({ ...group, icon: icons[group.id] }))
	);
	const days = $derived(compareDays(reports, preferences));
	const hours = $derived(compareHours(reports, preferences));
	const crop = $derived(cropNames(reports));
	const labels = $derived(crop ? { target: m.compare_crop_target({ crop }) } : undefined);
	const dayCount = $derived(Math.max(reports[0].daily.length, reports[1].daily.length));

	const gaps = $derived(
		reports.flatMap((report, side) => {
			if (report.gapDays === 0) return [];
			const name = sides[side].label ?? sides[side].name;
			if (report.gapDays === report.daily.length) {
				return { title: m.compare_no_data_title({ name }), text: m.compare_no_data_text() };
			}
			const title =
				report.gapDays === 1
					? m.compare_gaps_title_one({ name })
					: m.compare_gaps_title_other({ name, count: report.gapDays });
			return { title, text: m.compare_gaps_text() };
		})
	);
</script>

{#snippet climateIcon()}<Icon src={CLOUD_ICON} class="compare-icon" />{/snippet}
{#snippet lightIcon()}<Icon src={LIGHT_ICON} class="compare-icon" />{/snippet}
{#snippet trafficIcon()}<Icon src={CHART_ICON} class="compare-icon" />{/snippet}
{#snippet rootIcon()}<Icon src={WATER_ICON} class="compare-icon" />{/snippet}

<div class="report" class:report--print={print}>
	<CwCard title={m.compare_what_changed()} headingLevel={2}>
		<div class="stack">
			{#if listed.length > 0}
				<CwCompareTable
					label={m.compare_what_changed()}
					{sides}
					groups={[{ id: 'changes', rows: listed }]}
					{locale}
				/>
				{#if rest > 0 && !print}
					<CwButton
						id="compare-more-button"
						class="start"
						variant="ghost"
						size="sm"
						onclick={() => (allChanges = !allChanges)}
					>
						{allChanges ? m.compare_show_less() : m.compare_show_more({ count: rest })}
					</CwButton>
				{/if}
			{:else}
				<p class="quiet">{m.compare_no_changes()}</p>
			{/if}
			{#each gaps as gap, i (i)}
				<AppNotice tone="warning" title={gap.title}><p>{gap.text}</p></AppNotice>
			{/each}
			{#if soilOnly(reports)}
				<AppNotice tone="info"><p>{m.compare_soil_only()}</p></AppNotice>
			{/if}
		</div>
	</CwCard>

	<CwCard title={m.compare_side_by_side()} headingLevel={2}>
		<CwCompareTable label={m.compare_side_by_side()} {sides} {groups} {locale} />
	</CwCard>

	{#if days.length > 0}
		<CwCard title={m.compare_day_by_day()} headingLevel={2} class="compare-days-card">
			<CwCompareDays
				label={m.compare_day_by_day()}
				{sides}
				rows={days}
				dayLabel={(side, day) => {
					const date = reports[side].daily[day]?.date;
					// Two sensors share their dates: their names tell them apart.
					return date && reports[0].from !== reports[1].from
						? formatDay(date)
						: (sides[side].label ?? sides[side].name);
				}}
				{locale}
				{labels}
			/>
		</CwCard>
	{/if}

	{#if !print}
		{#each hours as card (card.id)}
			<CwCard title={card.title} headingLevel={2}>
				<CwCompareHours
					label={card.title}
					{sides}
					values={card.values}
					unit={card.unit}
					digits={card.digits}
					labels={{ warmer: card.higher }}
					{locale}
				/>
			</CwCard>
		{/each}
	{/if}

	{#if days.length > 0}
		<CwCard title={m.compare_daily_values()} headingLevel={2} class="compare-daily-card">
			<div class="stack">
				{#if !print}
					<div class="daily-bar">
						<span class="quiet">
							{dayCount === 1 ? m.compare_days_one() : m.compare_days_other({ count: dayCount })}
						</span>
						<CwButton
							id="compare-table-button"
							variant="secondary"
							size="sm"
							onclick={() => (showTable = !showTable)}
						>
							<Icon src={TABLE_ICON} class="compare-icon" />
							{showTable ? m.compare_hide_table() : m.compare_show_table()}
						</CwButton>
					</div>
				{/if}
				{#if showTable || print}
					<CompareDailyTable {reports} rows={days} {sides} />
				{/if}
			</div>
		</CwCard>
	{/if}
</div>

<style>
	.report {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--cw-space-4);
	}

	.stack {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--cw-space-3);
	}

	.stack > :global(.start) {
		justify-self: start;
	}

	.quiet {
		margin: 0;
		font-size: var(--cw-text-sm);
		color: var(--cw-text-muted);
	}

	.daily-bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--cw-space-3);
	}

	.report :global(.compare-icon) {
		inline-size: 1rem;
		block-size: 1rem;
	}

	/* The tooltip of the first chart may reach above the card. */
	.report :global(.compare-days-card) {
		overflow: visible;
	}

	.report--print {
		--cw-compare-value-size: 1.125rem;
		--compare-daily-size: 0.625rem;
		--compare-daily-pad: 0.1875rem;
		gap: var(--cw-space-3);
	}

	.report--print :global(.cw-card) {
		box-shadow: none;
	}

	.report--print :global(.compare-daily-card) {
		break-inside: avoid;
	}

	/* The colours of the columns say which side it is; the names do not fit. */
	.report--print :global(.daily .name) {
		display: none;
	}
</style>
