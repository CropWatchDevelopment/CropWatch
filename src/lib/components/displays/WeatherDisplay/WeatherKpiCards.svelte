<script lang="ts">
	import { CwCard } from '@cropwatchdevelopment/cwui';
	import type { PreferencesDto } from '#lib/api/api.dtos.ts';
	import { m } from '#lib/paraglide/messages.js';
	import WeatherIcon, { type WeatherIconName } from './WeatherIcon.svelte';
	import { WEATHER_COLORS, directionName, formatPeakTime } from './weather-panels';
	import {
		formatWeatherValue,
		lowest,
		peak,
		pressureChange,
		type WeatherField,
		type WeatherReading
	} from './weather-readings';

	interface Props {
		/** The newest reading, also when it is outside the selected period. */
		latest: WeatherReading | null;
		/** The period's readings, oldest first. */
		readings: WeatherReading[];
		preferences?: PreferencesDto | null;
	}

	let { latest, readings, preferences }: Props = $props();

	const format = (field: WeatherField, value: number | null) =>
		formatWeatherValue(field, value, preferences);

	let calm = $derived(latest?.wind_speed === 0);
	let direction = $derived(latest?.wind_direction ?? null);

	let temperatureNote = $derived.by(() => {
		const low = lowest(readings, 'temperature_c');
		const high = peak(readings, 'temperature_c');
		if (low === null || high === null) return '';
		return readings.length === 1
			? m.weather_station_single()
			: m.weather_station_low_high({
					low: format('temperature_c', low).value,
					high: format('temperature_c', high.value).value
				});
	});
	let rainNote = $derived.by(() => {
		const wettest = peak(readings, 'rainfall');
		if (!wettest || !latest) return '';
		return wettest.value > 0
			? m.weather_station_peak_at({
					value: format('rainfall', wettest.value).display,
					time: formatPeakTime(wettest.time, latest.time, preferences)
				})
			: m.weather_station_no_rain();
	});
	let windNote = $derived.by(() => {
		if (!latest || latest.wind_speed === null || direction === null) return '';
		return calm
			? m.weather_station_vane({
					speed: format('wind_speed', 0).display,
					direction: directionName(direction)
				})
			: m.weather_station_wind_from({
					direction: directionName(direction),
					degrees: format('wind_direction', direction).display
				});
	});
	let pressureNote = $derived.by(() => {
		if (!latest || latest.pressure === null) return '';
		const change = pressureChange(readings, latest);
		if (change === null) return m.weather_station_pressure_wait();
		const value = format('pressure', Math.abs(change)).value;
		// Too small to show in this unit: "Up 0.0" would say nothing.
		if (!/[1-9]/.test(value)) return m.weather_station_pressure_steady();
		return change > 0
			? m.weather_station_pressure_up({ value })
			: m.weather_station_pressure_down({ value });
	});
	let lightNote = $derived.by(() => {
		if (!latest || latest.uv_index === null) return '';
		const uv = format('uv_index', latest.uv_index).display;
		const brightest = peak(readings, 'lux');
		return brightest && brightest.value > 0
			? m.weather_station_uv_peak({ uv, peak: format('lux', brightest.value).display })
			: m.weather_station_uv({ value: uv });
	});
</script>

{#snippet card(
	icon: WeatherIconName,
	color: string,
	name: string,
	shown: { value: string; unit: string },
	note: string,
	vane = false
)}
	<CwCard padded={false} class="weather-kpi-card">
		<div class="weather-kpi">
			<h2 class="weather-kpi__name"><WeatherIcon name={icon} {color} />{name}</h2>
			<div class="weather-kpi__row">
				<div class="weather-kpi__value">
					{shown.value}{#if shown.unit}<span class="weather-kpi__unit">
							{` ${shown.unit}`}
						</span>{/if}
				</div>
				{#if vane && direction !== null}
					<svg
						class="weather-kpi__vane"
						class:weather-kpi__vane--calm={calm}
						width="56"
						height="56"
						viewBox="0 0 56 56"
						role="img"
						aria-label={m.weather_station_vane_aria({ direction: directionName(direction) })}
					>
						<circle cx="28" cy="28" r="26" />
						<path class="weather-kpi__vane-marks" d="M28 4v5M52 28h-5M28 52v-5M4 28h5" />
						<path
							class="weather-kpi__vane-arrow"
							d="M28 12l6 18-6-4-6 4z"
							transform="rotate({direction} 28 28)"
						/>
					</svg>
				{/if}
			</div>
			<p class="weather-kpi__note">{note}</p>
		</div>
	</CwCard>
{/snippet}

<div class="weather-kpis">
	{@render card(
		'temperature',
		WEATHER_COLORS.temperature,
		m.sensor_temperature(),
		format('temperature_c', latest?.temperature_c ?? null),
		temperatureNote
	)}
	{@render card(
		'humidity',
		WEATHER_COLORS.humidity,
		m.sensor_humidity(),
		format('humidity', latest?.humidity ?? null),
		latest && latest.dew_point !== null
			? m.weather_station_dew_point({ value: format('dew_point', latest.dew_point).display })
			: ''
	)}
	{@render card(
		'rain',
		WEATHER_COLORS.rain,
		m.weather_station_rain(),
		format('rainfall', latest?.rainfall ?? null),
		rainNote
	)}
	{@render card(
		'wind',
		WEATHER_COLORS.wind,
		m.weather_station_wind(),
		calm
			? { value: m.weather_station_calm(), unit: '' }
			: format('wind_speed', latest?.wind_speed ?? null),
		windNote,
		true
	)}
	{@render card(
		'pressure',
		WEATHER_COLORS.pressure,
		m.sensor_pressure(),
		format('pressure', latest?.pressure ?? null),
		pressureNote
	)}
	{@render card(
		'light',
		WEATHER_COLORS.light,
		m.weather_station_light_uv(),
		format('lux', latest?.lux ?? null),
		lightNote
	)}
</div>

<style>
	.weather-kpis {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 1rem;
	}

	/* Six cards: always full rows of two, three or six. */
	@container weather (width >= 35rem) {
		.weather-kpis {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
	}

	@container weather (width >= 65rem) {
		.weather-kpis {
			grid-template-columns: repeat(6, minmax(0, 1fr));
		}
	}

	.weather-kpis :global(.weather-kpi-card) {
		min-width: 0;
	}

	.weather-kpi {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		min-width: 0;
	}

	.weather-kpi__name {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		margin: 0;
		font-size: var(--cw-text-sm);
		font-weight: var(--cw-font-semibold);
		color: var(--cw-text-secondary);
	}

	.weather-kpi__row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
	}

	.weather-kpi__value {
		font-size: var(--cw-text-3xl);
		font-weight: var(--cw-font-bold);
		line-height: 1.2;
		white-space: nowrap;
		color: var(--cw-text-primary);
	}

	.weather-kpi__unit {
		font-size: var(--cw-text-base);
		font-weight: var(--cw-font-medium);
		color: var(--cw-text-muted);
	}

	.weather-kpi__note {
		margin: 0;
		font-size: var(--cw-text-sm);
		line-height: 1.4;
		color: var(--cw-text-muted);
	}

	.weather-kpi__vane {
		flex: none;
		fill: var(--cw-chart-card-bg);
		stroke: var(--cw-border-default);
	}

	.weather-kpi__vane-marks {
		stroke: var(--cw-text-muted);
		stroke-width: 1.5;
	}

	.weather-kpi__vane-arrow {
		fill: var(--cw-chart-cat-5);
		stroke: none;
	}

	.weather-kpi__vane--calm .weather-kpi__vane-arrow {
		fill: var(--cw-border-strong);
	}
</style>
