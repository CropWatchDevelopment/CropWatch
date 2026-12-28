<script lang="ts">
	import { CwCard, CwDialog } from '@cropwatchdevelopment/cwui';
	import { getAppContext } from '#lib/appContext.svelte.ts';
	import type { DeviceDisplayProps } from '#lib/interfaces/deviceDisplay.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { fieldName } from './weather-panels';
	import { toWeatherReading, toWeatherReadings, type WeatherField } from './weather-readings';
	import WeatherDetail from './WeatherDetail.svelte';
	import WeatherSummary from './WeatherSummary.svelte';
	import WeatherTable from './WeatherTable.svelte';
	import WeatherTrends from './WeatherTrends.svelte';
	import WeatherWind from './WeatherWind.svelte';

	let {
		devEui,
		latestData,
		historicalData,
		loading,
		canWriteNotes,
		rangeLabel,
		offline = false
	}: DeviceDisplayProps = $props();

	const app = getAppContext();

	let readings = $derived(toWeatherReadings(historicalData, app.preferences));
	// The period can miss the newest reading (an offline station) or already
	// hold a newer one than the page's latest.
	let latest = $derived.by(() => {
		const newest = readings.at(-1) ?? null;
		const reported = latestData ? toWeatherReading(latestData, app.preferences) : null;
		return reported && (!newest || reported.time > newest.time) ? reported : newest;
	});
	// A span of no time (one reading, or copies of one) has no chart to draw.
	let hasSpan = $derived(
		readings.length > 1 && readings[0].time < readings[readings.length - 1].time
	);

	/** The measures whose details are open. */
	let inspected = $state<WeatherField[]>([]);
	let detailOpen = $state(false);
	let detailTitle = $derived(
		inspected.includes('wind_speed')
			? m.weather_station_wind_title()
			: inspected.includes('humidity') && inspected.length > 1
				? m.weather_station_air_title()
				: inspected.includes('lux') && inspected.length > 1
					? m.weather_station_light_title()
					: inspected.length > 0
						? fieldName(inspected[0])
						: ''
	);

	function inspect(fields: WeatherField[]) {
		inspected = fields;
		detailOpen = true;
	}
</script>

<div class="weather-display">
	<WeatherSummary
		{latest}
		{readings}
		{hasSpan}
		{offline}
		preferences={app.preferences}
		onInspect={inspect}
	/>

	{#if hasSpan && latest}
		<div class="weather-display__charts">
			<WeatherTrends {readings} {rangeLabel} preferences={app.preferences} onInspect={inspect} />
			<WeatherWind reading={latest} {readings} preferences={app.preferences} />
		</div>
	{:else if !loading}
		<CwCard class="weather-card">
			<div class="weather-display__empty">
				{#if readings.length === 0}
					<p>{m.weather_station_no_readings()}</p>
				{:else}
					<h2>{m.weather_station_charts_wait_title()}</h2>
					<p>{m.weather_station_charts_wait_body()}</p>
				{/if}
			</div>
		</CwCard>
	{/if}

	{#if readings.length > 0}
		<WeatherTable {devEui} {readings} {canWriteNotes} preferences={app.preferences} />
	{/if}

	<CwDialog
		bind:open={detailOpen}
		title={detailTitle}
		closeLabel={m.action_close()}
		class="weather-detail-dialog"
	>
		{#if detailOpen && hasSpan && latest}
			<WeatherDetail {readings} {latest} fields={inspected} preferences={app.preferences} />
		{/if}
	</CwDialog>
</div>

<style>
	.weather-display {
		--weather-gap: 0.75rem;
		--weather-panel: color-mix(in srgb, var(--cw-chart-card-bg) 55%, var(--cw-bg-base));
		--weather-table-head: color-mix(in srgb, var(--cw-chart-card-bg) 65%, var(--weather-panel));
		--weather-hairline: color-mix(in srgb, var(--cw-border-muted) 60%, transparent);
		--weather-humidity: #65afff;
		--weather-wind: var(--cw-primary-400);
		--weather-rain: #9898ff;
		--weather-pressure: #c199fd;
		--weather-light: var(--cw-warning-400);
		--weather-uv: #ff8c76;

		container: weather / inline-size;
		display: flex;
		flex-direction: column;
		gap: var(--weather-gap);
		min-width: 0;
		font-variant-numeric: tabular-nums;
	}

	:global([data-theme='light']) .weather-display {
		--weather-panel: var(--cw-bg-surface-elevated);
		--weather-table-head: var(--cw-bg-elevated);
		--weather-humidity: #1765bc;
		--weather-wind: var(--cw-primary-800);
		--weather-rain: #5455bf;
		--weather-pressure: #7748b5;
		--weather-light: var(--cw-warning-700);
		--weather-uv: #be4926;
	}

	.weather-display > :global(*) {
		min-width: 0;
	}

	.weather-display :global(.cw-card.weather-card) {
		min-width: 0;
		border-color: var(--weather-hairline);
		background: var(--weather-panel);
		box-shadow: 0 2px 5px rgb(3 15 26 / 0.04);
	}

	/* These cards pad their own content, up to the edge where a chart needs it. */
	.weather-display :global(.cw-card.weather-card:not(.cw-card--padded) > .cw-card__body) {
		height: 100%;
		padding: 0;
	}

	/* The cards' headings. */
	.weather-display :global(.weather-card h2) {
		display: flex;
		align-items: center;
		gap: 0.625rem;
		margin: 0;
		font-size: var(--cw-text-lg);
		font-weight: var(--cw-font-semibold);
		line-height: 1.4;
		letter-spacing: -0.02em;
		color: var(--cw-text-primary);
	}

	.weather-display :global(.weather-card h2 > svg) {
		color: var(--cw-accent-text);
	}

	.weather-display__charts {
		display: grid;
		gap: var(--weather-gap);
	}

	.weather-display__empty {
		padding: 1.5rem 0;
		text-align: center;
	}

	.weather-display__empty h2 {
		justify-content: center;
		margin-bottom: 0.5rem;
	}

	.weather-display__empty p {
		margin: 0;
		font-size: var(--cw-text-sm);
		color: var(--cw-text-muted);
	}

	:global(.weather-detail-dialog) {
		--cw-dialog-width: 68.75rem;
	}

	@container weather (width >= 45.5rem) {
		.weather-display__charts {
			grid-template-columns: minmax(0, 1fr) 18.5rem;
		}
	}

	@container weather (width >= 71rem) {
		.weather-display__charts {
			grid-template-columns: minmax(0, 1.98fr) minmax(21.5rem, 1fr);
		}
	}
</style>
