<script lang="ts">
	import { CwCard } from '@cropwatchdevelopment/cwui';
	import type { PreferencesDto } from '#lib/api/api.dtos.ts';
	import STATION_IMAGE from '#lib/images/weather-station.webp';
	import { m } from '#lib/paraglide/messages.js';
	import { fieldName } from './weather-panels';
	import {
		formatWeatherValue,
		lowest,
		peak,
		type WeatherField,
		type WeatherReading
	} from './weather-readings';
	import WeatherIcon, { type WeatherIconName } from './WeatherIcon.svelte';
	import WeatherSparkline from './WeatherSparkline.svelte';

	interface Props {
		/** The newest reading, also when it is outside the selected period. */
		latest: WeatherReading | null;
		/** The period's readings, oldest first. */
		readings: WeatherReading[];
		/** The readings cover some time, so there are lines to draw and details to open. */
		hasSpan: boolean;
		/** The station missed its last report: its values are old. */
		offline: boolean;
		preferences?: PreferencesDto | null;
		onInspect: (fields: WeatherField[]) => void;
	}

	let { latest, readings, hasSpan, offline, preferences, onInspect }: Props = $props();

	const TILES = [
		{ field: 'humidity', icon: 'humidity' },
		{ field: 'wind_speed', icon: 'wind' },
		{ field: 'rainfall', icon: 'rain' },
		{ field: 'pressure', icon: 'pressure' },
		{ field: 'lux', icon: 'light' },
		{ field: 'uv_index', icon: 'uv' }
	] as const satisfies { field: WeatherField; icon: WeatherIconName }[];

	const format = (field: WeatherField, value: number | null | undefined) =>
		formatWeatherValue(field, value ?? null, preferences);

	let temperature = $derived(format('temperature_c', latest?.temperature_c));
</script>

<section
	class={['weather-summary', offline && 'weather-summary--offline']}
	aria-label={m.weather_station_summary_aria()}
>
	<CwCard padded={false} class="weather-card weather-hero-card">
		<button
			id="weather-station-temperature-button"
			type="button"
			class="weather-hero"
			style:--weather-hero-image="url({STATION_IMAGE})"
			disabled={!hasSpan}
			onclick={() => onInspect(['temperature_c', 'dew_point'])}
		>
			<span class="weather-hero__name">
				<WeatherIcon name="temperature" size={21} />{fieldName('temperature_c')}
			</span>
			<span class="weather-hero__value">
				{temperature.value}{#if temperature.unit}<span>{temperature.unit}</span>{/if}
			</span>
			<span class="weather-hero__facts">
				<span class="weather-hero__high">
					<WeatherIcon name="high" size={16} />
					<span class="cw-visually-hidden">{m.weather_station_high()}</span>
					{format('temperature_c', peak(readings, 'temperature_c')?.value).display}
				</span>
				<span class="weather-hero__low">
					<WeatherIcon name="low" size={16} />
					<span class="cw-visually-hidden">{m.weather_station_low()}</span>
					{format('temperature_c', lowest(readings, 'temperature_c')).display}
				</span>
			</span>
			<span class="weather-hero__dew">
				<WeatherIcon name="dewPoint" size={18} />
				{fieldName('dew_point')}
				<strong>{format('dew_point', latest?.dew_point).display}</strong>
			</span>
		</button>
	</CwCard>

	<div class="weather-tiles">
		{#each TILES as { field, icon } (field)}
			{@const calm = field === 'wind_speed' && latest?.wind_speed === 0}
			{@const shown = format(field, latest?.[field])}
			<CwCard padded={false} class="weather-card">
				<button
					id="weather-station-{field}-button"
					type="button"
					class="weather-tile weather-tile--{icon}"
					disabled={!hasSpan}
					onclick={() => onInspect([field])}
				>
					<span class="weather-tile__name"><WeatherIcon name={icon} />{fieldName(field)}</span>
					<span class="weather-tile__value">
						{#if calm}
							{m.weather_station_calm()}
						{:else}
							{shown.value}{#if shown.unit}<span>{shown.unit}</span>{/if}
						{/if}
					</span>
					{#if hasSpan}
						<span class="weather-tile__spark"><WeatherSparkline {readings} {field} /></span>
					{/if}
				</button>
			</CwCard>
		{/each}
	</div>
</section>

<style>
	.weather-summary {
		display: grid;
		gap: var(--weather-gap);
		min-width: 0;
	}

	.weather-tiles {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		grid-auto-rows: 1fr;
		gap: 0.75rem;
		min-width: 0;
	}

	button {
		width: 100%;
		height: 100%;
		border: none;
		border-radius: inherit;
		background: none;
		color: inherit;
		font: inherit;
		text-align: left;
		cursor: pointer;
	}

	button:disabled {
		cursor: default;
	}

	button:focus-visible {
		outline: var(--cw-focus-ring-width) solid var(--cw-focus-ring-color);
		outline-offset: calc(var(--cw-focus-ring-width) * -1);
	}

	/* ── Temperature, over the station's picture ── */
	/* White text on the picture in both themes. */
	.weather-hero {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		min-height: 13rem;
		padding: 1.25rem;
		border-radius: calc(var(--cw-card-radius) - 1px);
		color: white;
		background:
			linear-gradient(90deg, #071526ac 0%, #081a315e 41%, #0a172704 71%),
			linear-gradient(0deg, #05111eb8, transparent 40%),
			var(--weather-hero-image) 96% 24% / cover no-repeat;
	}

	.weather-hero:not(:disabled):hover {
		filter: brightness(1.07);
	}

	.weather-hero__name,
	.weather-hero__facts,
	.weather-hero__facts > span,
	.weather-hero__dew {
		display: flex;
		align-items: center;
	}

	.weather-hero__name {
		gap: 0.5rem;
		margin-left: -0.25rem;
		font-weight: var(--cw-font-medium);
	}

	.weather-hero__value {
		margin-top: 0.75rem;
		font-size: 3.25rem;
		font-weight: var(--cw-font-semibold);
		line-height: 1.14;
		letter-spacing: -0.05em;
		white-space: nowrap;
	}

	.weather-hero__value > span {
		position: relative;
		top: 0.2em;
		margin-left: 0.25rem;
		font-size: 0.55em;
		font-weight: var(--cw-font-medium);
		vertical-align: top;
	}

	.weather-hero__facts {
		gap: 1rem;
		margin-top: 0.625rem;
		font-size: 0.9375rem;
		font-weight: var(--cw-font-medium);
	}

	.weather-hero__facts > span {
		gap: 0.1875rem;
	}

	.weather-hero__high > :global(svg) {
		color: #ffb59b;
	}

	.weather-hero__low > :global(svg),
	.weather-hero__dew > :global(svg) {
		color: #86d6ff;
	}

	.weather-hero__dew {
		gap: 0.375rem;
		margin-top: auto;
		padding-top: 1rem;
		font-size: var(--cw-text-sm);
	}

	.weather-hero__dew strong {
		font-weight: var(--cw-font-semibold);
	}

	/* ── The other measures ── */
	.weather-tile {
		position: relative;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		min-height: 6.75rem;
		padding: 0.8125rem 0.875rem 2.25rem;
	}

	.weather-tile--humidity {
		--weather-tint: var(--weather-humidity);
	}
	.weather-tile--wind {
		--weather-tint: var(--weather-wind);
	}
	.weather-tile--rain {
		--weather-tint: var(--weather-rain);
	}
	.weather-tile--pressure {
		--weather-tint: var(--weather-pressure);
	}
	.weather-tile--light {
		--weather-tint: var(--weather-light);
	}
	.weather-tile--uv {
		--weather-tint: var(--weather-uv);
	}

	.weather-tile:not(:disabled):hover {
		box-shadow: 0 0 0 1px color-mix(in srgb, var(--weather-tint) 70%, transparent);
	}

	.weather-tile__name {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		font-size: var(--cw-text-sm);
		font-weight: var(--cw-font-medium);
		color: var(--cw-text-secondary);
	}

	.weather-tile__name > :global(svg),
	.weather-tile__spark {
		color: var(--weather-tint);
	}

	.weather-tile__value {
		font-size: 1.5rem;
		font-weight: var(--cw-font-semibold);
		line-height: 1.1;
		letter-spacing: -0.04em;
		white-space: nowrap;
		color: var(--cw-text-primary);
	}

	.weather-tile__value > span {
		margin-left: 0.375rem;
		font-size: 0.9375rem;
		font-weight: var(--cw-font-normal);
		letter-spacing: -0.01em;
		color: var(--cw-text-muted);
	}

	.weather-tile__spark {
		position: absolute;
		right: 0;
		bottom: 0.25rem;
		left: 0;
		height: 1.75rem;
		pointer-events: none;
	}

	.weather-tile--rain .weather-tile__spark {
		right: 0.4375rem;
		bottom: 0.4375rem;
		left: 0.4375rem;
	}

	.weather-summary--offline :is(.weather-hero__value, .weather-tile__value) {
		opacity: 0.65;
	}

	/* ── By the width of the page's content, which the side navigation narrows ── */
	@container weather (width >= 35rem) {
		.weather-tiles {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
	}

	@container weather (width >= 45.5rem) {
		.weather-summary {
			grid-template-columns: minmax(0, 1fr) minmax(0, 1.14fr);
		}

		.weather-tiles {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}

		.weather-hero {
			background-position:
				0 0,
				0 0,
				91% 44%;
		}

		/* Beside the station in the picture, not over it. */
		.weather-hero__facts {
			flex-direction: column;
			align-items: flex-start;
			gap: 0.25rem;
		}
	}

	@container weather (width >= 56rem) {
		.weather-summary {
			grid-template-columns: minmax(0, 0.94fr) minmax(0, 1.72fr);
		}

		.weather-tiles {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
	}

	@container weather (width >= 71rem) {
		.weather-summary {
			grid-template-columns: minmax(0, 1fr) minmax(0, 1.98fr);
		}

		.weather-tiles {
			gap: 1rem;
		}

		.weather-hero {
			min-height: 15.625rem;
			padding: 1.75rem;
		}

		.weather-hero__value {
			font-size: 3.875rem;
		}

		.weather-hero__facts {
			flex-direction: row;
			gap: 1rem;
		}

		.weather-tile {
			min-height: 8rem;
			padding: 1.0625rem 1.25rem 2.8125rem;
		}

		.weather-tile__value {
			font-size: 1.95rem;
		}

		.weather-tile__spark {
			height: 2.1875rem;
		}
	}
</style>
