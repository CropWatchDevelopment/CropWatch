<script lang="ts">
	import {
		CwCard,
		CwDateTimeRangePicker,
		CwDropdown,
		CwSegmentedControl,
		type CwDateValue
	} from '@cropwatchdevelopment/cwui';
	import { tick } from 'svelte';
	import { cwDateTimeRangePickerLabels, cwDropdownLabels } from '#lib/i18n/cwuiLabels.ts';
	import { getIntlLocale } from '#lib/i18n/format.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { naturalSort } from '#lib/utils/natural-sort.ts';
	import type { CompareSensor } from './+page.server';
	import {
		countDays,
		isPeriod,
		MAX_DAYS,
		previousPeriod,
		sameKind,
		type CompareSelection,
		type Period
	} from './compare-params';

	interface Props {
		sensors: CompareSensor[];
		selection: CompareSelection;
		/** The latest date to choose (YYYY-MM-DD). */
		today: string;
		onchange: (selection: CompareSelection) => void;
		/** Below the controls: the crop. */
		note?: string;
	}

	let { sensors, selection, today, onchange, note }: Props = $props();

	const locale = getIntlLocale();
	/** The side whose chosen dates were too long. */
	let tooLong = $state<'a' | 'b' | null>(null);
	/** "Custom" was pressed, but no other dates are chosen yet. */
	let choosing = $state(false);

	const names = $derived(new Map(sensors.map((sensor) => [sensor.devEui, sensor.name])));
	const toOption = ({ devEui, name, locationId }: CompareSensor) => ({
		value: devEui,
		label: name,
		group: locationId ?? undefined
	});
	/** One heading per location, by name. */
	const locationGroups = $derived(
		naturalSort(
			[...new Map(sensors.map((sensor) => [sensor.locationId, sensor.locationName]))].flatMap(
				([value, label]) => (value === null || !label ? [] : [{ value, label }])
			),
			(group) => group.label,
			{ locale }
		)
	);
	const sides = $derived([
		{ id: 'a' as const, sensor: selection.sensorA, period: selection.periodA },
		{ id: 'b' as const, sensor: selection.sensorB, period: selection.periodB }
	]);
	const periods = $derived(selection.mode === 'periods');

	// The picker works with dates in the browser's time zone.
	const toLocal = (date: string) => new Date(`${date}T00:00:00`);
	const pad = (value: number) => String(value).padStart(2, '0');
	const toIso = (date: Date) =>
		`${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

	const daysLabel = (period: Period) => {
		const count = countDays(period);
		return count === 1 ? m.compare_days_one() : m.compare_days_other({ count });
	};

	function change(next: Partial<CompareSelection>) {
		tooLong = null;
		onchange({ ...selection, ...next });
	}

	/** A sensor to compare with: at the same location if there is one. */
	function otherSensor(devEui: string): string | undefined {
		const others = sameKind(sensors, devEui);
		const place = sensors.find((sensor) => sensor.devEui === devEui)?.locationId;
		return (others.find(({ locationId }) => locationId === place) ?? others[0])?.devEui;
	}

	function comparePeriods(sensorA: string) {
		const { periodA } = selection;
		change({
			mode: 'periods',
			sensorA,
			sensorB: sensorA,
			periodB: previousPeriod(periodA),
			previous: true
		});
	}

	function changeMode(mode: CompareSelection['mode']) {
		const { sensorA, periodA } = selection;
		choosing = false;
		const sensorB = otherSensor(sensorA);
		if (mode === 'periods' || !sensorB) comparePeriods(sensorA);
		else change({ mode, sensorB, periodB: periodA, previous: false });
	}

	function changeSensor(side: 'a' | 'b', devEui: string) {
		if (side === 'b') {
			change({ sensorB: devEui });
			return;
		}
		if (periods) {
			change({ sensorA: devEui, sensorB: devEui });
			return;
		}
		// The second sensor stays when it is of the same kind.
		const stays = sameKind(sensors, devEui).some((sensor) => sensor.devEui === selection.sensorB);
		const sensorB = stays ? selection.sensorB : otherSensor(devEui);
		if (sensorB) change({ sensorA: devEui, sensorB });
		else comparePeriods(devEui);
	}

	function changeDates(side: 'a' | 'b', value: CwDateValue) {
		if (!('start' in value)) return;
		const period = { from: toIso(value.start), to: toIso(value.end) };
		if (!isPeriod(period)) {
			tooLong = side;
			return;
		}
		if (side === 'b') {
			choosing = false;
			change({ periodB: period, previous: false });
		} else if (!periods) {
			change({ periodA: period, periodB: period });
		} else {
			change({
				periodA: period,
				...(selection.previous ? { periodB: previousPeriod(period) } : {})
			});
		}
	}

	async function changeSecondPeriod(choice: 'previous' | 'custom') {
		choosing = choice === 'custom';
		if (choice === 'previous') {
			change({ periodB: previousPeriod(selection.periodA), previous: true });
			return;
		}
		await tick();
		document.getElementById('compare-dates-b')?.click();
	}

	/** Any sensor first; the second one is of the same kind. */
	const optionsFor = (side: 'a' | 'b') =>
		(periods || side === 'a' ? sensors : sameKind(sensors, selection.sensorA)).map(toOption);
</script>

<CwCard>
	<div class="controls">
		<CwSegmentedControl
			id="compare-mode"
			label={m.compare_mode_label()}
			options={[
				{ value: 'periods', label: m.compare_mode_periods() },
				{
					value: 'sensors',
					label: m.compare_mode_sensors(),
					disabled: !otherSensor(selection.sensorA)
				}
			]}
			value={selection.mode}
			onchange={changeMode}
		/>
		<div class="sides">
			{#each sides as side (side.id)}
				{@const second = side.id === 'b'}
				<fieldset class="side side--{side.id}">
					<legend>{names.get(side.sensor)}</legend>
					<CwDropdown
						id="compare-sensor-{side.id}"
						label={m.compare_sensor()}
						labels={cwDropdownLabels()}
						options={optionsFor(side.id)}
						groups={locationGroups}
						value={side.sensor}
						searchable={sensors.length > 8}
						searchPlaceholder={m.compare_sensor_search()}
						noResultsLabel={m.compare_sensor_none_found()}
						disabled={second && periods}
						onchange={(devEui) => changeSensor(side.id, devEui)}
					/>
					{#key `${side.period.from} ${side.period.to} ${tooLong}`}
						<CwDateTimeRangePicker
							id="compare-dates-{side.id}"
							mode="range"
							label={m.compare_dates()}
							{locale}
							labels={cwDateTimeRangePickerLabels()}
							value={{ start: toLocal(side.period.from), end: toLocal(side.period.to) }}
							maxDate={toLocal(today)}
							disabled={second && !periods}
							hint={second && !periods ? m.compare_same_dates() : daysLabel(side.period)}
							error={tooLong === side.id ? m.compare_too_long({ count: MAX_DAYS }) : undefined}
							onchange={(value) => changeDates(side.id, value)}
						/>
					{/key}
					{#if second && periods}
						<CwSegmentedControl
							id="compare-second-period"
							size="sm"
							label={m.compare_second_period()}
							options={[
								{ value: 'previous', label: m.compare_previous_period() },
								{ value: 'custom', label: m.compare_custom() }
							]}
							value={selection.previous && !choosing ? 'previous' : 'custom'}
							onchange={changeSecondPeriod}
						/>
					{/if}
				</fieldset>
			{/each}
		</div>
		{#if note}
			<p class="note">{note}</p>
		{/if}
	</div>
</CwCard>

<style>
	.controls {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--cw-space-4);
		justify-items: start;
	}

	.sides {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr));
		gap: var(--cw-space-4) var(--cw-space-6);
		width: 100%;
	}

	.side {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		gap: var(--cw-space-3);
		min-width: 0;
		margin: 0;
		padding: 0;
		border: 0;
	}

	.side > :global(.cw-segmented) {
		justify-self: start;
	}

	legend {
		display: flex;
		align-items: center;
		gap: var(--cw-space-2);
		margin-bottom: var(--cw-space-3);
		padding: 0;
		font-size: var(--cw-text-sm);
		font-weight: var(--cw-font-bold);
		color: var(--cw-text-primary);
	}

	legend::before {
		content: '';
		width: 0.75rem;
		height: 0.75rem;
		border-radius: 50%;
		background-color: var(--cw-chart-cat-1);
	}

	.side--b legend::before {
		background-color: var(--cw-chart-cat-2);
	}

	.note {
		width: 100%;
		margin: 0;
		padding-top: var(--cw-space-3);
		font-size: var(--cw-text-sm);
		color: var(--cw-text-muted);
		border-top: 1px solid var(--cw-border-muted);
	}
</style>
