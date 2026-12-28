<script lang="ts">
	import { CwResponsiveLineChart } from '@cropwatchdevelopment/cwui';
	import type { PreferencesDto } from '#lib/api/api.dtos.ts';
	import { cwResponsiveLineChartLabels } from '#lib/i18n/cwuiLabels.ts';
	import { getIntlLocale } from '#lib/i18n/format.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { appTheme } from '#lib/theme/appTheme.svelte.ts';
	import { buildWeatherSeries, fieldName } from './weather-panels';
	import type { WeatherField, WeatherReading } from './weather-readings';

	interface Props {
		/** Readings over some time, oldest first. */
		readings: WeatherReading[];
		fields: WeatherField[];
		/** Fills the dialog instead of the trends card. */
		large?: boolean;
		preferences?: PreferencesDto | null;
	}

	let { readings, fields, large = false, preferences }: Props = $props();

	let series = $derived(buildWeatherSeries(readings, fields, appTheme.current, preferences));
	let empty = $derived(series.every(({ data }) => data.every(({ v }) => v === null)));
</script>

<div class={['weather-plot', large && 'weather-plot--large']}>
	<!-- Which lines are hidden belongs to one set of measures. -->
	{#key fields.join()}
		<CwResponsiveLineChart
			{series}
			bare
			legendStyle="plain"
			ranges={[]}
			height="100%"
			showAnomalies={false}
			showNightBands={false}
			initialHidden={fields.includes('humidity') ? ['dew_point'] : []}
			noData={empty ? m.weather_station_no_readings() : false}
			theme={appTheme.current}
			locale={getIntlLocale()}
			ariaLabel={fields.map(fieldName).join(' · ')}
			labels={cwResponsiveLineChartLabels()}
		/>
	{/key}
</div>

<style>
	.weather-plot {
		--cw-chart-min-height: 0;
		--cw-chart-grid: color-mix(in srgb, var(--cw-border-muted) 55%, transparent);
		height: 15.3125rem;
		min-width: 0;
	}

	.weather-plot--large {
		height: clamp(15rem, calc(76dvh - 22rem), 32.5rem);
	}

	@container weather (width >= 45.5rem) {
		.weather-plot:not(.weather-plot--large) {
			height: 17.6875rem;
		}
	}
</style>
