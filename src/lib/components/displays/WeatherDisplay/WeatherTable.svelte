<script lang="ts">
	import { MediaQuery } from 'svelte/reactivity';
	import {
		CwButton,
		CwCard,
		CwDataList,
		CwDataTable,
		CwDialog,
		type CwColumnDef
	} from '@cropwatchdevelopment/cwui';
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
	import { directionName, fieldName, formatReadingTime } from './weather-panels';
	import {
		WEATHER_FIELDS,
		formatWeatherValue,
		type WeatherField,
		type WeatherReading
	} from './weather-readings';
	import WeatherIcon from './WeatherIcon.svelte';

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
	/** The table starts as the newest few readings; on a phone each one is a tall card. */
	const phone = new MediaQuery('width < 40rem');
	let recent = $derived(phone.current ? 2 : 5);
	let showAll = $state(false);
	// CwDataTable loads on mount and on its own controls only, so other rows
	// (another period, a new reading, a new note) mean a new table.
	let tableKey = $derived(
		`${showAll}:${recent}:${rows.map((row) => `${row.id}:${row.cw_air_annotations.length}`).join()}`
	);

	/** The reading whose values are open; kept while its dialog closes. */
	let selected = $state<WeatherReading | null>(null);
	let readingOpen = $state(false);

	let columns = $derived<CwColumnDef<WeatherReading>[]>([
		{ key: 'created_at', header: m.display_timestamp(), sortable: showAll, width: '9rem' },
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
			sortable: showAll,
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

	const loadTableData = createClientTableLoader<WeatherReading>(
		() => (showAll ? rows : rows.slice(-recent)),
		{
			reverse: true,
			searchText: (row) =>
				[
					formatReadingTime(row.time, preferences),
					...WEATHER_FIELDS.map((field) => cellText(row, field))
				].join(' ')
		}
	);
</script>

<CwCard padded={false} class="weather-card">
	<div class="weather-table__head">
		<h2>
			<WeatherIcon name="history" />
			{showAll ? m.weather_station_readings() : m.weather_station_recent()}
		</h2>
		<span class="weather-table__count">
			{rows.length === 1
				? m.weather_station_readings_one()
				: m.weather_station_readings_other({ count: rows.length })}
		</span>
		{#if rows.length > recent}
			<CwButton
				id="weather-station-view-all-button"
				variant="ghost"
				size="sm"
				aria-expanded={showAll}
				onclick={() => (showAll = !showAll)}
			>
				<span class="weather-table__toggle">
					{showAll ? m.weather_station_view_recent() : m.weather_station_view_all()}
				</span>
			</CwButton>
		{/if}
	</div>
	<div class="weather-table">
		{#key tableKey}
			<CwDataTable
				labels={cwDataTableLabels()}
				{columns}
				loadData={loadTableData}
				rowKey="id"
				gridId="weather_station_readings_grid"
				density="compact"
				bare
				showToolbar={showAll}
				searchable={showAll}
				rowActionsHeader={m.common_actions()}
				onRowClick={(row) => {
					selected = row;
					readingOpen = true;
				}}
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
					<!-- The notes' own buttons and dialogs must not open the reading as well. -->
					<!-- svelte-ignore a11y_no_static_element_interactions -->
					<div
						class="weather-table__actions"
						onclick={(event) => event.stopPropagation()}
						onkeydown={(event) => event.stopPropagation()}
					>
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
					</div>
				{/snippet}
			</CwDataTable>
		{/key}
	</div>
</CwCard>

<CwDialog
	bind:open={readingOpen}
	title={selected ? formatReadingTime(selected.time, preferences) : ''}
	closeLabel={m.action_close()}
>
	{#if selected}
		{@const reading = selected}
		<CwDataList
			rows={WEATHER_FIELDS.map((field) => ({
				id: field,
				label: fieldName(field),
				value: cellText(reading, field)
			}))}
		/>
	{/if}
</CwDialog>

<style>
	.weather-table__head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem 0.75rem;
		padding: 0.875rem 0.875rem 0.875rem 1.375rem;
	}

	.weather-table__count {
		margin-right: auto;
		font-size: var(--cw-text-sm);
		color: var(--cw-text-muted);
	}

	@container weather (width < 26rem) {
		.weather-table__count {
			visibility: hidden;
			width: 0;
		}
	}

	.weather-table__toggle {
		color: var(--cw-accent-text);
	}

	.weather-table {
		--cw-datatable-head-bg: var(--weather-table-head);
		--cw-datatable-row-bg-hover: var(--cw-bg-muted);
		--cw-datatable-row-bg-alt-hover: var(--cw-bg-muted);
	}

	.weather-table__actions {
		display: flex;
		gap: 0.25rem;
	}

	:global(.weather-alert-icon) {
		color: var(--cw-danger-400);
	}
</style>
