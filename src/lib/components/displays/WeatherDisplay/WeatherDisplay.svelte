<script lang="ts">
	import { CwCard } from '@cropwatchdevelopment/cwui';
	import { getAppContext } from '#lib/appContext.svelte.ts';
	import type { DeviceDisplayProps } from '#lib/interfaces/deviceDisplay.ts';
	import { m } from '#lib/paraglide/messages.js';
	import WeatherCharts from './WeatherCharts.svelte';
	import WeatherKpiCards from './WeatherKpiCards.svelte';
	import WeatherTable from './WeatherTable.svelte';
	import { toWeatherReading, toWeatherReadings } from './weather-readings';

	let {
		devEui,
		latestData,
		historicalData,
		loading,
		canWriteNotes,
		rangeLabel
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
</script>

<div class="weather-display">
	<WeatherKpiCards {latest} {readings} preferences={app.preferences} />

	{#if hasSpan}
		<WeatherCharts
			{readings}
			title={rangeLabel || m.display_time_series()}
			preferences={app.preferences}
		/>
	{:else if !loading}
		<CwCard>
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
</div>

<style>
	.weather-display {
		container: weather / inline-size;
		display: flex;
		flex-direction: column;
		gap: 1rem;
		min-width: 0;
	}

	.weather-display > :global(*) {
		min-width: 0;
	}

	.weather-display__empty {
		padding: 1.5rem 0;
		text-align: center;
	}

	.weather-display__empty h2 {
		margin: 0 0 0.5rem;
		font-size: var(--cw-text-lg);
		font-weight: var(--cw-font-semibold);
		color: var(--cw-text-primary);
	}

	.weather-display__empty p {
		margin: 0;
		font-size: var(--cw-text-sm);
		color: var(--cw-text-muted);
	}
</style>
