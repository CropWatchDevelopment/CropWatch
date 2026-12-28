<script lang="ts">
	import { CwButton, CwCard, CwSegmentedControl } from '@cropwatchdevelopment/cwui';
	import type { PreferencesDto } from '#lib/api/api.dtos.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { TREND_FIELDS, type TrendGroup } from './weather-panels';
	import type { WeatherField, WeatherReading } from './weather-readings';
	import WeatherIcon from './WeatherIcon.svelte';
	import WeatherPlot from './WeatherPlot.svelte';

	interface Props {
		/** Readings over some time, oldest first. */
		readings: WeatherReading[];
		/** The period in words. */
		rangeLabel?: string;
		preferences?: PreferencesDto | null;
		onInspect: (fields: WeatherField[]) => void;
	}

	let { readings, rangeLabel, preferences, onInspect }: Props = $props();

	let group = $state<TrendGroup>('air');
</script>

<CwCard padded={false} class="weather-card">
	<div class="weather-trends">
		<h2>
			<WeatherIcon name="trends" size={21} />{m.weather_station_trends()}
			{#if rangeLabel}<span class="cw-visually-hidden">{rangeLabel}</span>{/if}
		</h2>
		<div class="weather-trends__measures">
			<CwSegmentedControl
				id="weather-station-trend-metrics"
				label={m.weather_station_trend_metrics()}
				size="sm"
				options={[
					{ value: 'air', label: m.weather_station_group_air() },
					{ value: 'wind', label: m.weather_station_wind() },
					{ value: 'rain', label: m.weather_station_rain() },
					{ value: 'pressure', label: m.sensor_pressure() },
					{ value: 'light', label: m.weather_station_group_light() }
				] satisfies { value: TrendGroup; label: string }[]}
				bind:value={group}
			/>
		</div>
		<div class="weather-trends__expand">
			<CwButton
				id="weather-station-expand-button"
				variant="ghost"
				size="sm"
				aria-label={m.weather_station_expand()}
				onclick={() => onInspect(TREND_FIELDS[group])}
			>
				<WeatherIcon name="expand" size={17} />
			</CwButton>
		</div>
	</div>
	<div class="weather-trends__plot">
		<WeatherPlot {readings} fields={TREND_FIELDS[group]} {preferences} />
	</div>
</CwCard>

<style>
	.weather-trends {
		display: grid;
		grid-template: 'title expand' auto 'measures measures' auto / minmax(0, 1fr) auto;
		align-items: center;
		gap: 0.5rem;
		padding: 0.875rem 0.875rem 0.625rem;
	}

	h2 {
		grid-area: title;
	}

	.weather-trends__measures {
		grid-area: measures;
		min-width: 0;
		overflow-x: auto;
	}

	.weather-trends__expand {
		grid-area: expand;
	}

	.weather-trends__plot {
		padding: 0 0.5rem 0.875rem;
	}

	@container weather (width >= 56rem) {
		.weather-trends {
			grid-template: 'title measures expand' auto / minmax(0, 1fr) auto auto;
			padding: 1.125rem 0.9375rem 0.625rem 1.375rem;
		}
	}
</style>
