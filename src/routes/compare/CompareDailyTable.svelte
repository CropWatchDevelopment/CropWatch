<!-- Every day of both sides, for looking up a value and for print. -->
<script lang="ts">
	import {
		formatCwNumber,
		type CwCompareDaysRow,
		type CwCompareSide
	} from '@cropwatchdevelopment/cwui';
	import { getIntlLocale } from '#lib/i18n/format.ts';
	import { m } from '#lib/paraglide/messages.js';
	import type { CompareReports } from './compare-data.svelte.ts';
	import { formatDay } from './compare-view';

	interface Props {
		reports: CompareReports;
		rows: CwCompareDaysRow[];
		sides: [CwCompareSide, CwCompareSide];
	}

	let { reports, rows, sides }: Props = $props();

	const days = $derived(Math.max(reports[0].daily.length, reports[1].daily.length));
	const sameDates = $derived(reports[0].from === reports[1].from);
	const SIDES = [0, 1] as const;
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div class="daily" role="region" aria-label={m.compare_daily_values()} tabindex="0">
	<table>
		<thead>
			<tr>
				<th scope="col" colspan={sameDates ? 1 : 2}>{m.compare_date()}</th>
				{#each rows as row (row.id)}
					<th scope="colgroup" colspan="2" class="group">
						{row.label}{#if row.unit}<span>{row.unit}</span>{/if}
					</th>
				{/each}
			</tr>
			<tr class="names">
				{#if sameDates}
					<td></td>
				{:else}
					{#each SIDES as side (side)}
						<th scope="col"><i class="dot dot--{side}"></i>{sides[side].label}</th>
					{/each}
				{/if}
				{#each rows as row (row.id)}
					{#each SIDES as side (side)}
						<th scope="col" class:group={side === 0}>
							<i class="dot dot--{side}"></i><span class="name">{sides[side].label}</span>
						</th>
					{/each}
				{/each}
			</tr>
		</thead>
		<tbody>
			{#each { length: days }, day (day)}
				<tr>
					{#each sameDates ? [0] : SIDES as side (side)}
						<th scope="row">
							{reports[side].daily[day] ? formatDay(reports[side].daily[day].date) : ''}
						</th>
					{/each}
					{#each rows as row (row.id)}
						{#each SIDES as side (side)}
							<td class:group={side === 0}>
								{formatCwNumber(row.series[side][day], {
									decimals: row.digits,
									locale: getIntlLocale()
								})}
							</td>
						{/each}
					{/each}
				</tr>
			{/each}
		</tbody>
	</table>
</div>

<style>
	.daily {
		overflow-x: auto;
	}

	table {
		width: 100%;
		border-collapse: collapse;
		font-size: var(--compare-daily-size, var(--cw-text-sm));
		font-variant-numeric: tabular-nums;
		color: var(--cw-text-primary);
	}

	th,
	td {
		padding: 0.375rem var(--compare-daily-pad, 0.625rem);
		text-align: right;
		white-space: nowrap;
	}

	thead th {
		font-weight: var(--cw-font-semibold);
		vertical-align: bottom;
	}

	thead th.group {
		text-align: center;
		white-space: normal;
	}

	.names th {
		font-size: 0.6875rem;
		font-weight: var(--cw-font-medium);
		color: var(--cw-text-muted);
		text-align: right;
	}

	.name {
		display: inline;
	}

	thead th.group > span:not(.name) {
		display: block;
		font-size: var(--cw-text-xs);
		font-weight: var(--cw-font-normal);
		color: var(--cw-text-muted);
	}

	.names th.group {
		text-align: right;
		white-space: nowrap;
	}

	tbody th {
		font-weight: var(--cw-font-medium);
	}

	tbody tr > * {
		border-top: 1px solid var(--cw-border-muted);
	}

	.group {
		border-left: 1px solid var(--cw-border-muted);
	}

	.dot {
		display: inline-block;
		width: 0.5rem;
		height: 0.5rem;
		margin-right: 0.25rem;
		border-radius: 50%;
		background-color: var(--cw-chart-cat-1);
	}

	.dot--1 {
		background-color: var(--cw-chart-cat-2);
	}
</style>
