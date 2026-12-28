<script lang="ts">
	import { CwButton, CwStatCard } from '@cropwatchdevelopment/cwui';
	import type { PreferencesDto } from '#lib/api/api.dtos.ts';
	import { cwStatCardLabels } from '#lib/i18n/cwuiLabels.ts';
	import { getIntlLocale } from '#lib/i18n/format.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { computeStats } from '#lib/utils/computeStats.ts';
	import { fieldName, formatReadingTime, weatherNote } from './weather-panels';
	import {
		nearestIndex,
		weatherUnit,
		type WeatherField,
		type WeatherReading
	} from './weather-readings';
	import WeatherPlot from './WeatherPlot.svelte';
	import WeatherWind from './WeatherWind.svelte';

	interface Props {
		/** Readings over some time, oldest first. */
		readings: WeatherReading[];
		/** The newest reading, also when it is outside the period. */
		latest: WeatherReading;
		fields: WeatherField[];
		preferences?: PreferencesDto | null;
	}

	let { readings, latest, fields, preferences }: Props = $props();

	let hasWind = $derived(fields.includes('wind_speed'));
	let notes = $derived(
		[
			...fields.map((field) => ({
				field,
				text: weatherNote(field, latest, readings, preferences)
			})),
			{ field: 'rain', text: fields.includes('rainfall') ? m.weather_station_rain_note() : '' }
		].filter(({ text }) => text)
	);

	// The time on the dial; null follows the newest reading. Kept as a time, so
	// a refresh that adds readings does not move it.
	let cursorTime = $state<number | null>(null);
	let last = $derived(readings.length - 1);
	let index = $derived(cursorTime === null ? last : nearestIndex(readings, cursorTime));
	let cursorLabel = $derived(formatReadingTime(readings[index].time, preferences));

	function statsOf(field: WeatherField) {
		const values = readings.map((reading) => reading[field]).filter((value) => value !== null);
		// A value the newest reading left out is missing, not the one before it.
		return { ...computeStats(values), lastReading: readings[last][field] ?? undefined };
	}
</script>

<div class="weather-detail">
	<p>
		{formatReadingTime(readings[0].time, preferences)} – {formatReadingTime(
			readings[last].time,
			preferences
		)} · {m.weather_station_readings_other({ count: readings.length })}
	</p>
	<div class={['weather-detail__charts', hasWind && 'weather-detail__charts--wind']}>
		<WeatherPlot {readings} {fields} {preferences} large={!hasWind} />
		{#if hasWind}
			<WeatherWind reading={readings[index]} {preferences} />
		{/if}
	</div>
	{#if hasWind}
		<div class="weather-detail__time">
			<label for="weather-detail-time">
				{m.weather_station_observation()} · {cursorLabel}
			</label>
			<input
				id="weather-detail-time"
				type="range"
				min="0"
				max={last}
				step="1"
				value={index}
				aria-valuetext={cursorLabel}
				oninput={(event) => {
					const next = event.currentTarget.valueAsNumber;
					cursorTime = next >= last ? null : readings[next].time;
				}}
			/>
			<CwButton
				id="weather-detail-latest-button"
				variant="secondary"
				size="sm"
				disabled={index === last}
				onclick={() => (cursorTime = null)}
			>
				{m.weather_station_jump_latest()}
			</CwButton>
		</div>
	{/if}
	{#each notes as note (note.field)}
		<p class="weather-detail__note">{note.text}</p>
	{/each}
	<div class="weather-detail__stats">
		{#each fields as field (field)}
			{@const { unit, decimals } = weatherUnit(field, preferences)}
			<CwStatCard
				title={fieldName(field)}
				{unit}
				{decimals}
				stats={statsOf(field)}
				locale={getIntlLocale()}
				labels={cwStatCardLabels()}
			/>
		{/each}
	</div>
</div>

<style>
	.weather-detail {
		container: weather-detail / inline-size;
		display: grid;
		gap: 1rem;
		min-width: 0;
	}

	p {
		margin: 0;
		font-size: var(--cw-text-sm);
		color: var(--cw-text-muted);
	}

	.weather-detail__note {
		color: var(--cw-text-secondary);
	}

	.weather-detail__charts {
		display: grid;
		align-items: center;
		gap: 1rem;
		min-width: 0;
	}

	.weather-detail__time {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 1rem;
		font-size: var(--cw-text-sm);
	}

	.weather-detail__time label {
		width: 100%;
	}

	.weather-detail__time input {
		flex: 1;
		min-width: 8rem;
		accent-color: var(--cw-accent);
		cursor: pointer;
	}

	.weather-detail__stats {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(18rem, 100%), 1fr));
		align-items: start;
		gap: 1rem;
	}

	@container weather-detail (width >= 50rem) {
		.weather-detail__charts--wind {
			grid-template-columns: minmax(0, 1fr) minmax(21rem, 36%);
		}

		.weather-detail__time label {
			width: auto;
		}
	}
</style>
