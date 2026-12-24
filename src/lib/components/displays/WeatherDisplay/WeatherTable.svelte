<script lang="ts">
	import { CwCard, CwDataTable, type CwColumnDef } from '@cropwatchdevelopment/cwui';
	import type { PreferencesDto } from '#lib/api/api.dtos.ts';
	import Icon from '#lib/components/Icon.svelte';
	import { cwDataTableLabels } from '#lib/i18n/cwuiLabels.ts';
	import CHECK_CIRCLE_ICON from '#lib/images/icons/check_circle.svg';
	import ALERT_ICON from '#lib/images/icons/error.svg';
	import { m } from '#lib/paraglide/messages.js';
	import { createClientTableLoader } from '#lib/utils/clientTableLoader.ts';
	import NotesCreateDialog from '../AirDisplay/dialogs/notes-create-dialog.svelte';
	import NotesViewDialog from '../AirDisplay/dialogs/notes-view-dialog.svelte';
	import type { Note } from '../AirDisplay/interfaces/note.interface';
	import { directionName, formatReadingTime } from './weather-panels';
	import { formatWeatherValue, type WeatherField, type WeatherReading } from './weather-readings';

	interface Props {
		devEui: string;
		/** The period's readings, oldest first. */
		readings: WeatherReading[];
		preferences?: PreferencesDto | null;
		canWriteNotes?: boolean;
	}

	let { devEui, readings, preferences, canWriteNotes }: Props = $props();

	/** Notes added here, by reading: shown before the page loads them again. */
	let addedNotes = $state<Record<string, Note[]>>({});
	let rows = $derived(
		readings.map((reading) => ({
			...reading,
			cw_air_annotations: [
				...reading.cw_air_annotations,
				...(addedNotes[`${devEui}:${reading.created_at}`] ?? []).filter(
					// Until the page has loaded them itself (under an id of their own).
					(added) =>
						!reading.cw_air_annotations.some(
							(note) => note.title === added.title && note.note === added.note
						)
				)
			]
		}))
	);
	// CwDataTable loads on mount and on its own controls only, so other rows
	// (another period, a new reading, a new note) mean a new table.
	let tableKey = $derived(rows.map((row) => `${row.id}:${row.cw_air_annotations.length}`).join());

	let columns = $derived<CwColumnDef<WeatherReading>[]>([
		{ key: 'created_at', header: m.display_timestamp(), sortable: true, width: '10rem' },
		...(
			[
				['temperature_c', m.sensor_temperature()],
				['dew_point', m.sensor_dew_point()],
				['humidity', m.sensor_humidity()],
				['rainfall', m.weather_station_rain()],
				['wind_speed', m.weather_station_wind()],
				['wind_direction', m.weather_station_direction()],
				['pressure', m.sensor_pressure()],
				['lux', m.sensor_lux()],
				['uv_index', 'UV']
			] satisfies [WeatherField, string][]
		).map(([key, header]) => ({
			key,
			header,
			sortable: true,
			numeric: true,
			width: '6rem'
		})),
		{ key: 'alerts', header: m.status_alerts(), width: '4rem' }
	]);

	function cellText(row: WeatherReading, field: WeatherField): string {
		const { display } = formatWeatherValue(field, row[field], preferences);
		if (field !== 'wind_direction' || row.wind_direction === null) return display;
		// Without wind the vane only points where it last stopped.
		return row.wind_speed === 0
			? m.weather_station_calm()
			: `${directionName(row.wind_direction)} ${display}`;
	}

	const loadTableData = createClientTableLoader<WeatherReading>(() => rows, { reverse: true });
</script>

<CwCard
	title={m.weather_station_readings()}
	subtitle={rows.length === 1
		? m.weather_station_readings_one()
		: m.weather_station_readings_other({ count: rows.length })}
>
	{#key tableKey}
		<CwDataTable
			labels={cwDataTableLabels()}
			{columns}
			loadData={loadTableData}
			rowKey="id"
			density="compact"
			searchable={false}
			rowActionsHeader={m.common_actions()}
		>
			{#snippet cell(row: WeatherReading, column: CwColumnDef<WeatherReading>)}
				{#if column.key === 'created_at'}
					<span class="whitespace-nowrap">{formatReadingTime(row.time, preferences)}</span>
				{:else if column.key !== 'alerts'}
					{cellText(row, column.key as WeatherField)}
				{:else if row.alerts.length > 0}
					{@const rules = row.alerts
						.map((alert) => alert.rule_name ?? m.display_alert_deleted_rule())
						.join(', ')}
					<Icon
						src={ALERT_ICON}
						alt={m.display_alert_alt({ rules })}
						title={rules}
						class="weather-alert-icon"
					/>
				{:else}
					<Icon src={CHECK_CIRCLE_ICON} alt={m.dashboard_no_alerts_alt()} preserveColor />
				{/if}
			{/snippet}
			{#snippet rowActions(row: WeatherReading)}
				{#if canWriteNotes}
					<NotesCreateDialog
						{row}
						dev_eui={row.dev_eui || devEui}
						onSaved={(note) => {
							const key = `${devEui}:${row.created_at}`;
							addedNotes[key] = [...(addedNotes[key] ?? []), note];
						}}
					/>
				{/if}
				{#if row.cw_air_annotations.length > 0}
					<NotesViewDialog {row} />
				{/if}
			{/snippet}
		</CwDataTable>
	{/key}
</CwCard>

<style>
	:global(.weather-alert-icon) {
		color: var(--cw-danger-400);
	}
</style>
