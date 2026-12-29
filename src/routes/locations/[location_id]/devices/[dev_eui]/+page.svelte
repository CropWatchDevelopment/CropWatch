<script lang="ts">
	import { AppNotice, AppPage } from '#lib/components/layout/index.ts';
	import { afterNavigate } from '$app/navigation';
	import { getAppContext } from '#lib/appContext.svelte.ts';
	import {
		isTrafficTable,
		isWeatherStation,
		resolveDisplayComponent
	} from '#lib/config/deviceTables.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { getIntlLocale } from '#lib/i18n/format.ts';
	import {
		CwButton,
		CwCard,
		CwDialog,
		CwResponsiveLineChart,
		useCwToast
	} from '@cropwatchdevelopment/cwui';
	import { cwResponsiveLineChartLabels } from '#lib/i18n/cwuiLabels.ts';
	import { appTheme } from '#lib/theme/appTheme.svelte.ts';
	import { getServices } from '#lib/services/context.ts';
	import { classifyDeviceStatus } from '#lib/devices/device-status.ts';
	import { deviceStatusBody, deviceStatusTitle } from '#lib/devices/device-status-text.ts';
	import { resolveExportTimeZone } from './csvExport';
	import type { PageProps } from './$types';
	import { onDestroy } from 'svelte';
	import { onAppForeground } from '#lib/utils/onAppForeground.ts';
	import { classifyHealth } from '../../location-overview';
	import DeviceDashboardHeader from './DeviceDashboardHeader.svelte';
	import { DeviceDashboard } from './device-dashboard.svelte';
	import {
		DEW_POINT_SERIES_ID,
		buildDewPointChartSeries,
		buildSensorChartSeries,
		getRangeOptions,
		readLocationName,
		withCropTargetLines
	} from './device-detail';
	import { cropDisplayName } from '#lib/agronomy/crop-targets.ts';

	let { data }: PageProps = $props();

	const toast = useCwToast();
	const app = getAppContext();
	const { devices, relays, telemetry } = getServices();

	// History ranges, the latest reading, the refresh scheduler and relay commands.
	const dashboard = new DeviceDashboard({ data: () => data, devices, relays, telemetry, toast });

	let locationName = $derived(readLocationName(data.device));
	let exportTimeZone = $derived(resolveExportTimeZone(data.device));
	let DisplayComponent = $derived(resolveDisplayComponent(data.dataTable, data.device));
	let controlsDisabled = $derived(!dashboard.authToken || !dashboard.devEui);
	let isAirDevice = $derived(data.dataTable === 'cw_air_data');
	let chartSeries = $derived.by(() => {
		const series = withCropTargetLines(
			buildSensorChartSeries(dashboard.displayHistoricalData, app.preferences, data.dataTable),
			data.crop,
			data.crop ? cropDisplayName(data.crop, getIntlLocale()) : '',
			app.preferences
		);
		if (isAirDevice) {
			const dewPointSeries = buildDewPointChartSeries(
				dashboard.displayHistoricalData,
				app.preferences
			);
			if (dewPointSeries) series.push(dewPointSeries);
		}
		return series;
	});
	// Dew point is opt-in per page view: it mounts hidden and the user shows it
	// via the chart legend.
	let chartInitialHidden = $derived(isAirDevice ? [DEW_POINT_SERIES_ID] : []);
	let isTrafficDevice = $derived(isTrafficTable(data.dataTable));
	let weatherStation = $derived(isWeatherStation(data.dataTable, data.device));
	// A weather station says whether it still reports, by its own upload interval.
	let now = $state(Date.now());
	$effect(() => {
		if (!weatherStation) return;
		const timer = setInterval(() => (now = Date.now()), 30_000);
		return () => clearInterval(timer);
	});
	let offline = $derived(
		weatherStation &&
			classifyHealth(dashboard.lastUpdatedAt, undefined, dashboard.uploadIntervalMinutes, now) ===
				'offline'
	);
	let rangeOptions = $derived(getRangeOptions());
	let compareHref = $derived(
		data.canCompare
			? `/compare?${new URLSearchParams({ dev_eui_a: dashboard.devEui, backTo: `/locations/${dashboard.locationId}/devices/${dashboard.devEui}` })}`
			: undefined
	);
	let noDataYet = $derived(
		!dashboard.isRelayDevice &&
			!dashboard.fetching &&
			!dashboard.fetchError &&
			!dashboard.displayLatestData &&
			dashboard.displayHistoricalData.length === 0
	);

	// Only a sensor fault means the sensor may need replacing: it opens a dialog.
	// Anything else the device reports is a notice under the page's header.
	let deviceStatus = $derived(classifyDeviceStatus(dashboard.errorStatus));
	let sensorFault = $derived(deviceStatus?.category === 'sensor');
	let errorDialogOpen = $state(false);
	let errorDialogRouteKey = '';

	// Auto-open the error dialog whenever we land on a device with a sensor
	// fault. Keyed on `routeKey` so it re-opens when navigating between
	// devices, but stays closed once the user dismisses it for the current one.
	$effect(() => {
		if (sensorFault && errorDialogRouteKey !== dashboard.routeKey) {
			errorDialogRouteKey = dashboard.routeKey;
			errorDialogOpen = true;
		}
	});

	afterNavigate(() => dashboard.handleNavigation());

	onDestroy(() => {
		dashboard.destroyRelayStateManager();
	});

	// Refetch on the device's own upload window (see DeviceDashboard.scheduleRefresh).
	$effect(() => dashboard.scheduleRefresh());

	let childLoading = $derived(
		dashboard.isRelayDevice
			? dashboard.relayHistory === null && !dashboard.fetchError
			: dashboard.fetching && dashboard.displayHistoricalData.length === 0
	);

	// Full pull whenever the user returns to the tab/app (see refreshOnForeground).
	$effect(() => onAppForeground(() => void dashboard.refreshOnForeground()));
</script>

<svelte:head>
	<title>{m.devices_dashboard_page_title({ devEui: dashboard.devEui.toUpperCase() })}</title>
</svelte:head>

<AppPage>
	{#if deviceStatus && sensorFault}
		<CwDialog bind:open={errorDialogOpen} title={m.devices_error_status_title()}>
			<p class="device-page__error-body">{deviceStatusBody(deviceStatus)}</p>
			<p class="device-page__error-detail">
				{m.devices_error_status_detail({ status: deviceStatus.status })}
			</p>
			{#snippet actions()}
				<CwButton
					id="device-error-close-button"
					variant="primary"
					onclick={() => (errorDialogOpen = false)}
				>
					{m.action_close()}
				</CwButton>
			{/snippet}
		</CwDialog>
	{/if}

	<div class="device-page">
		<DeviceDashboardHeader
			activeRange={dashboard.activeRange}
			canWriteNotes={data.canWriteNotes}
			{compareHref}
			{controlsDisabled}
			devEui={dashboard.devEui}
			{exportTimeZone}
			fetching={dashboard.fetching}
			{isTrafficDevice}
			lastUpdatedAt={dashboard.lastUpdatedAt}
			locationId={dashboard.locationId}
			{locationName}
			model={data.device?.cw_device_type?.model}
			{offline}
			onNoteDeleted={dashboard.reloadRange}
			onSelectRange={dashboard.selectRange}
			permissionLevel={dashboard.permissionLevel}
			{rangeOptions}
			{weatherStation}
			titleName={data?.device?.name || dashboard.devEui.toUpperCase()}
		/>

		{#if deviceStatus && !sensorFault}
			<AppNotice tone="warning" title={deviceStatusTitle(deviceStatus)}>
				<p>{deviceStatusBody(deviceStatus)}</p>
				{#if deviceStatus.category === 'device' || deviceStatus.category === 'out_of_range'}
					<p>{m.devices_error_status_detail({ status: deviceStatus.status })}</p>
				{/if}
			</AppNotice>
		{/if}

		<!-- Traffic devices render their own purpose-built hourly chart inside
		     TrafficDisplay; the generic per-column time series is unreadable for
		     hourly accumulator counts. Relays have nothing to plot: RelayDisplay
		     shows their ON/OFF state and history. A weather station's display has
		     one chart per measure, as their units do not share an axis. -->
		{#if !isTrafficDevice && !weatherStation && !dashboard.isRelayDevice && chartSeries.length > 0}
			<div class="device-page__chart">
				<CwResponsiveLineChart
					locale={getIntlLocale()}
					series={chartSeries}
					title={data?.device?.name || dashboard.devEui.toUpperCase()}
					subtitle={m.display_time_series()}
					ranges={[]}
					initialHidden={chartInitialHidden}
					theme={appTheme.current}
					height={480}
					labels={cwResponsiveLineChartLabels()}
				/>
			</div>
		{/if}

		{#if noDataYet}
			<CwCard title={m.display_no_data()} elevated>
				<p class="device-page__empty-message">{m.devices_no_data_yet()}</p>
			</CwCard>
		{:else}
			<div class="device-page__display">
				<DisplayComponent
					devEui={dashboard.devEui}
					locationId={dashboard.locationId}
					{locationName}
					{offline}
					latestData={dashboard.displayLatestData}
					historicalData={dashboard.displayHistoricalData}
					rangeLabel={rangeOptions.find((range) => range.value === dashboard.activeRange)?.label}
					loading={childLoading}
					permissionLevel={dashboard.permissionLevel}
					canWriteNotes={data.canWriteNotes}
					crop={data.crop}
					aiReport={data.aiReport}
					coordinates={data.locationCoordinates}
					pendingRelayStates={dashboard.relayStateSnapshot.pendingRelayStates}
					relayHistory={dashboard.relayHistory ?? []}
					queueRelayCommand={dashboard.queueRelayCommand}
				/>
			</div>
		{/if}
	</div>
</AppPage>

<style>
	.device-page {
		display: flex;
		flex-direction: column;
		gap: 1rem;
		min-width: 0;
	}

	/* Back button keeps its natural width in the column. */
	.device-page > :global(.cw-button) {
		align-self: flex-start;
	}

	.device-page__display {
		min-width: 0;
	}

	.device-page__chart {
		width: 100%;
		min-width: 0;
	}

	.device-page__empty-message {
		margin: 0;
		color: var(--cw-text-muted, #475467);
	}

	.device-page__error-body {
		margin: 0;
		color: var(--cw-text-primary, #101828);
	}

	.device-page__error-detail {
		margin: 0.75rem 0 0;
		font-size: var(--cw-text-sm, 0.875rem);
		color: var(--cw-text-muted, #475467);
	}

	@media (max-width: 720px) {
		.device-page {
			padding-right: 0;
			padding-bottom: 0.75rem;
		}
	}
</style>
