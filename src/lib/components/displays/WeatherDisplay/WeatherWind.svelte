<script lang="ts">
	import { CwCard, CwWindCompass, type CwWindSpeedUnit } from '@cropwatchdevelopment/cwui';
	import type { PreferencesDto } from '#lib/api/api.dtos.ts';
	import { cwWindCompassLabels } from '#lib/i18n/cwuiLabels.ts';
	import { getIntlLocale } from '#lib/i18n/format.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { computeStats } from '#lib/utils/computeStats.ts';
	import { directionName } from './weather-panels';
	import { formatWeatherValue, type WeatherReading } from './weather-readings';
	import WeatherIcon from './WeatherIcon.svelte';

	interface Props {
		/** The reading on the dial. */
		reading: WeatherReading;
		/** The period's readings, for the average and the highest speed; without them, the reading's own figures. */
		readings?: WeatherReading[];
		preferences?: PreferencesDto | null;
	}

	let { reading, readings, preferences }: Props = $props();

	const COMPASS_UNITS: Record<string, CwWindSpeedUnit> = {
		m_s: 'm/s',
		km_h: 'km/h',
		mph: 'mph',
		kt: 'knots'
	};

	let calm = $derived(reading.wind_speed === 0);
	// Without wind this is where the vane last stopped: shown, but not as where wind comes from.
	let direction = $derived(reading.wind_direction);
	let stats = $derived(
		readings
			? computeStats(readings.map(({ wind_speed }) => wind_speed).filter((speed) => speed !== null))
			: null
	);
	const speed = (value: number | null | undefined) =>
		formatWeatherValue('wind_speed', value ?? null, preferences).display;

	let figures = $derived([
		{
			label: calm ? m.weather_station_wind_direction() : m.weather_station_wind_from_label(),
			value:
				direction === null
					? '—'
					: `${directionName(direction)} ${formatWeatherValue('wind_direction', direction).display}`
		},
		...(stats
			? [
					{ label: m.weather_station_average_speed(), value: speed(stats.avg) },
					{ label: m.weather_station_max_speed(), value: speed(stats.max) }
				]
			: [
					{ label: m.weather_station_speed(), value: speed(reading.wind_speed) },
					{
						label: m.weather_station_heading_to(),
						value: directionName(calm || direction === null ? null : direction + 180)
					}
				])
	]);
</script>

<CwCard padded={false} class="weather-card">
	<div class="weather-wind">
		<CwWindCompass
			variant="plain"
			size={stats ? 218 : 190}
			{direction}
			speed={reading.wind_speed}
			unit={COMPASS_UNITS[preferences?.wind_speed_unit ?? 'm_s'] ?? 'm/s'}
			showSummary={false}
			noData={reading.wind_speed === null && direction === null
				? m.weather_station_no_readings()
				: false}
			locale={getIntlLocale()}
			labels={{
				...cwWindCompassLabels(),
				headingFallback: m.weather_station_wind_direction(),
				cardinals: m.weather_station_cardinals().split(','),
				beaufortPill: (_force, name) => name
			}}
		>
			{#snippet icon()}
				<span class="weather-wind__icon"><WeatherIcon name="wind" size={21} /></span>
			{/snippet}
		</CwWindCompass>
		<dl>
			{#each figures as figure (figure.label)}
				<div>
					<dt>{figure.label}</dt>
					<dd>{figure.value}</dd>
				</div>
			{/each}
		</dl>
	</div>
</CwCard>

<style>
	.weather-wind {
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		gap: 0.75rem;
		height: 100%;
		padding: 1.125rem 1.25rem;
	}

	.weather-wind__icon {
		display: inline-flex;
		color: var(--weather-wind);
	}

	dl {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, auto));
		justify-content: stretch;
		margin: 0;
	}

	dl > div {
		display: grid;
		align-content: start;
		gap: 0.3125rem;
		padding: 0 0.375rem;
		text-align: center;
	}

	dl > div + div {
		border-left: 1px solid var(--weather-hairline);
	}

	dt {
		font-size: 0.8125rem;
		color: var(--cw-text-muted);
	}

	dd {
		margin: 0;
		font-weight: var(--cw-font-semibold);
		font-variant-numeric: tabular-nums;
		line-height: 1.25;
		white-space: nowrap;
		color: var(--cw-text-primary);
	}
</style>
