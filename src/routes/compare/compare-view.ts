import {
	cwCompareDifference,
	type CwCompareDaysRow,
	type CwCompareRow,
	type CwCompareSide
} from '@cropwatchdevelopment/cwui';
import type { PreferencesDto } from '#lib/api/api.dtos.ts';
import type {
	SoilAnalyticsDayDto,
	SoilAnalyticsSummaryDto,
	SoilAnalyticsTargetsDto,
	SoilTargetBandDto
} from '#lib/api/v2/dtos.ts';
import { formatDate, getIntlLocale, getUiLocale } from '#lib/i18n/format.ts';
import { m } from '#lib/paraglide/messages.js';
import { convertSensorValue, resolveDisplayUnit } from '#lib/units/index.ts';
import type { CompareReports } from './compare-data.svelte.ts';
import type { Period } from './compare-params';

type Preferences = PreferencesDto | null | undefined;
type Pair = [number | null, number | null];

/** How a figure is converted and written. */
type Kind = 'temperature' | 'temperatureDifference' | 'co2' | 'ec' | 'share' | 'percent' | 'number';
export type CompareGroupId = 'climate' | 'light' | 'root';

interface Metric {
	key: keyof SoilAnalyticsSummaryDto;
	group: CompareGroupId;
	label: () => string;
	kind: Kind;
	digits: number;
	/** Under the name: a long unit or an explanation. */
	note?: () => string;
	/** The difference as a percentage of the first side. */
	relative?: boolean;
	/** Smaller differences count as the same. In canonical units, or a share of the first side. */
	same: number;
	/** From this difference on it is listed under "What changed". Same units as `same`. */
	clear: number;
	/** A clear difference is also at least this share of the first side. */
	clearShare?: number;
}

const METRICS: Metric[] = [
	{
		key: 'dayTemperature',
		group: 'climate',
		label: m.compare_day_temperature,
		kind: 'temperature',
		digits: 1,
		same: 0.5,
		clear: 1
	},
	{
		key: 'nightTemperature',
		group: 'climate',
		label: m.compare_night_temperature,
		kind: 'temperature',
		digits: 1,
		same: 0.5,
		clear: 1
	},
	{
		key: 'dayNightDifference',
		group: 'climate',
		label: m.compare_day_night_difference,
		kind: 'temperatureDifference',
		digits: 1,
		same: 0.5,
		clear: 1.5
	},
	{
		key: 'humidity',
		group: 'climate',
		label: m.compare_humidity,
		kind: 'percent',
		digits: 0,
		same: 2,
		clear: 5
	},
	{
		key: 'humidHours',
		group: 'climate',
		label: m.compare_humid_hours,
		note: m.compare_humid_hours_note,
		kind: 'number',
		digits: 1,
		same: 1,
		clear: 2
	},
	{
		key: 'co2',
		group: 'climate',
		label: m.compare_co2,
		kind: 'co2',
		digits: 0,
		same: 30,
		clear: 100
	},
	{
		key: 'light',
		group: 'light',
		label: m.compare_light,
		note: () => 'mol/m²',
		kind: 'number',
		digits: 1,
		relative: true,
		same: 0.05,
		clear: 0.1
	},
	{
		key: 'dayTemperatureInTarget',
		group: 'light',
		label: m.compare_day_temperature_in_target,
		note: m.compare_of_daylight_hours,
		kind: 'share',
		digits: 0,
		same: 3,
		clear: 10
	},
	{
		key: 'soilTemperature',
		group: 'root',
		label: m.compare_soil_temperature,
		kind: 'temperature',
		digits: 1,
		same: 0.5,
		clear: 1
	},
	{
		key: 'soilTemperatureInTarget',
		group: 'root',
		label: m.compare_soil_temperature_in_target,
		kind: 'share',
		digits: 0,
		same: 3,
		clear: 10
	},
	{
		key: 'soilMoisture',
		group: 'root',
		label: m.compare_soil_moisture,
		kind: 'percent',
		digits: 1,
		same: 1,
		clear: 3
	},
	{
		key: 'moistureSwing',
		group: 'root',
		label: m.compare_moisture_swing,
		note: m.compare_points,
		kind: 'number',
		digits: 1,
		same: 0.5,
		clear: 1.5,
		clearShare: 0.3
	},
	{
		key: 'soilEc',
		group: 'root',
		label: m.compare_soil_ec,
		kind: 'ec',
		digits: 2,
		same: 0.02,
		clear: 0.05,
		clearShare: 0.15
	},
	{
		key: 'soilPh',
		group: 'root',
		label: m.compare_soil_ph,
		kind: 'number',
		digits: 1,
		same: 0.1,
		clear: 0.3
	}
];

/** At most this many rows show under "What changed" before "Show more". */
export const SHORT_LIST = 5;

const GROUPS: { id: CompareGroupId; title: () => string }[] = [
	{ id: 'climate', title: m.compare_group_climate },
	{ id: 'light', title: m.compare_group_light },
	{ id: 'root', title: m.compare_group_root }
];

function convert(kind: Kind, value: number, preferences: Preferences): number {
	switch (kind) {
		case 'temperature':
			return convertSensorValue('temperature_c', value, preferences);
		case 'temperatureDifference':
			return (
				convertSensorValue('temperature_c', value, preferences) -
				convertSensorValue('temperature_c', 0, preferences)
			);
		case 'co2':
			return convertSensorValue('co2', value, preferences);
		case 'ec':
			return convertSensorValue('ec', value, preferences);
		case 'share':
			return value * 100;
		default:
			return value;
	}
}

function unitOf(kind: Kind, preferences: Preferences): string | undefined {
	switch (kind) {
		case 'temperature':
		case 'temperatureDifference':
			return resolveDisplayUnit('temperature_c', preferences);
		case 'co2':
			return resolveDisplayUnit('co2', preferences);
		case 'ec':
			return resolveDisplayUnit('ec', preferences);
		case 'share':
		case 'percent':
			return '%';
		default:
			return undefined;
	}
}

/** A difference in canonical units in the unit on screen. */
function convertDifference(kind: Kind, value: number, preferences: Preferences): number {
	// The limits of shares are percentage points already.
	if (kind === 'share') return value;
	return convert(kind === 'temperature' ? 'temperatureDifference' : kind, value, preferences);
}

interface RatedRow extends CwCompareRow {
	group: CompareGroupId;
	/** The difference as a multiple of what counts as clear. */
	weight: number;
}

function toRow(metric: Metric, reports: CompareReports, preferences: Preferences): RatedRow {
	const values = reports.map(({ summary }) => {
		const value = summary[metric.key];
		return value === null ? null : convert(metric.kind, value, preferences);
	}) as Pair;
	const unit = unitOf(metric.kind, preferences);
	const isEc = metric.kind === 'ec';
	// µS/cm are a thousand times smaller and need no decimals.
	const digits = isEc && convert('ec', 1, preferences) >= 100 ? 0 : metric.digits;
	const scale = metric.relative
		? Math.abs(values[0] ?? 0)
		: convertDifference(metric.kind, 1, preferences);

	const difference = cwCompareDifference(values, { digits });
	const clear = Math.max(metric.clear * scale, (metric.clearShare ?? 0) * Math.abs(values[0] ?? 0));
	return {
		id: metric.key,
		group: metric.group,
		label: metric.label(),
		values,
		// EC units are too long to stand behind a big number.
		unit: isEc ? undefined : unit,
		note: isEc ? unit : metric.note?.(),
		digits,
		difference: metric.relative ? 'percent' : 'absolute',
		differenceUnit:
			metric.kind === 'share' || metric.kind === 'percent' ? m.compare_points_short() : undefined,
		same: metric.same * scale,
		weight: difference && clear > 0 ? Math.abs((values[1] ?? 0) - (values[0] ?? 0)) / clear : 0
	};
}

/** Every figure at least one side has, in groups. */
export function compareGroups(reports: CompareReports, preferences: Preferences) {
	const rows = METRICS.map((metric) => toRow(metric, reports, preferences)).filter(
		({ values }) => values[0] !== null || values[1] !== null
	);
	const complete: CwCompareRow = {
		id: 'coverage',
		label: m.compare_data_complete(),
		values: [reports[0].coverage * 100, reports[1].coverage * 100],
		unit: '%',
		differenceUnit: m.compare_points_short(),
		digits: 0,
		same: 1
	};
	return GROUPS.map(({ id, title }) => ({
		id,
		title: title(),
		rows: [
			...rows.filter((row) => row.group === id),
			...(id === 'root' ? [complete] : [])
		] as CwCompareRow[]
	})).filter((group) => group.rows.length > 0);
}

/** The figures with a clear difference, the largest first. */
export function compareChanges(reports: CompareReports, preferences: Preferences): CwCompareRow[] {
	return METRICS.map((metric) => toRow(metric, reports, preferences))
		.filter((row) => row.weight >= 1)
		.sort((a, b) => b.weight - a.weight);
}

/** The target both sides share; none when they have different crops. */
function sharedTarget(
	key: keyof SoilAnalyticsTargetsDto,
	[a, b]: CompareReports,
	toUnit: (value: number) => number
): SoilTargetBandDto | null {
	const first = a.targets[key];
	const second = b.targets[key];
	if (!first || first.min !== second?.min || first.max !== second.max) return null;
	return {
		min: first.min === null ? null : toUnit(first.min),
		max: first.max === null ? null : toUnit(first.max)
	};
}

type DayKey = keyof SoilAnalyticsDayDto & keyof SoilAnalyticsSummaryDto;

const DAY_ROWS: {
	key: DayKey;
	target?: keyof SoilAnalyticsTargetsDto;
	scale?: CwCompareDaysRow['scale'];
	unit?: () => string;
	note?: () => string;
}[] = [
	{ key: 'dayTemperature', target: 'dayTemperature' },
	{ key: 'nightTemperature', target: 'nightTemperature' },
	{
		key: 'humidHours',
		scale: { min: 0, max: 24, ticks: [0, 12, 24] },
		unit: m.compare_hours_short,
		note: m.compare_humid_hours_note_short
	},
	{ key: 'light', target: 'light', scale: { min: 0 }, unit: () => 'mol/m²' },
	{ key: 'soilTemperature', target: 'soilTemperature' },
	{ key: 'soilMoisture', target: 'soilMoisture' }
];

/** The rows of the day by day table: what at least one side measured. */
export function compareDays(reports: CompareReports, preferences: Preferences): CwCompareDaysRow[] {
	return DAY_ROWS.flatMap(({ key, target, scale, unit, note }) => {
		const metric = METRICS.find((each) => each.key === key)!;
		const toUnit = (value: number) => convert(metric.kind, value, preferences);
		const optional = (value: number | null) => (value === null ? null : toUnit(value));
		const series = reports.map(({ daily }) => daily.map((day) => optional(day[key]))) as [
			(number | null)[],
			(number | null)[]
		];
		if (series.every((values) => values.every((value) => value === null))) return [];
		return {
			id: key,
			label: metric.label(),
			unit: unit?.() ?? unitOf(metric.kind, preferences),
			note: note?.(),
			averages: [optional(reports[0].summary[key]), optional(reports[1].summary[key])],
			series,
			target: target ? sharedTarget(target, reports, toUnit) : null,
			digits: metric.digits,
			scale
		};
	});
}

export interface CompareHours {
	title: string;
	unit: string;
	values: [(number | null)[], (number | null)[]];
}

/** The average day of the air, or of the soil for sensors without an air probe. */
export function compareHours(
	reports: CompareReports,
	preferences: Preferences
): CompareHours | null {
	const unit = unitOf('temperature', preferences)!;
	const values = (key: 'airTemperature' | 'soilTemperature') =>
		reports.map(({ hourly }) =>
			hourly.map((hour) =>
				hour[key] === null ? null : convert('temperature', hour[key], preferences)
			)
		) as CompareHours['values'];
	const measured = (sides: CompareHours['values']) =>
		sides.every((side) => side.some((value) => value !== null));

	const air = values('airTemperature');
	if (measured(air)) return { title: m.compare_air_by_hour({ unit }), unit, values: air };
	const soil = values('soilTemperature');
	return measured(soil) ? { title: m.compare_soil_by_hour({ unit }), unit, values: soil } : null;
}

/** "Nov 21 – Dec 4", with the year when it is not `today`'s. */
export function formatPeriod({ from, to }: Period, today?: string): string {
	const withYear =
		today !== undefined &&
		!(from.startsWith(today.slice(0, 4)) && to.startsWith(today.slice(0, 4)));
	return new Intl.DateTimeFormat(getIntlLocale(), {
		month: 'short',
		day: 'numeric',
		...(withYear ? { year: 'numeric' } : {}),
		timeZone: 'UTC'
	}).formatRange(new Date(from), new Date(to));
}

/** "Nov 21" */
export function formatDay(date: string): string {
	return formatDate(date, { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

/**
 * How both sides are named. Two periods of one sensor are told apart by their
 * dates, two sensors by their names (and locations, when the names are equal).
 */
export function compareSides(
	reports: CompareReports,
	today?: string
): [CwCompareSide, CwCompareSide] {
	const [a, b] = reports;
	const place = (report: CompareReports[number]) =>
		[report.name, report.locationName].filter(Boolean).join(' · ');
	return reports.map((report) => {
		if (a.devEui === b.devEui) {
			const dates = formatPeriod(report, today);
			return { name: report.name, detail: dates, label: dates };
		}
		return {
			name: report.name,
			detail: report.locationName ?? undefined,
			label: a.name === b.name ? place(report) : report.name
		};
	}) as [CwCompareSide, CwCompareSide];
}

/** "Cherry tomato", or both when the sides have different crops. */
export function cropNames(reports: CompareReports): string {
	const names = reports.flatMap(({ crop }) =>
		crop ? [getUiLocale() === 'ja' ? crop.nameJa : crop.nameEn] : []
	);
	return [...new Set(names)].join(' / ');
}

/** Neither sensor measures the air or the light. */
export function soilOnly(reports: CompareReports): boolean {
	const hasData = reports.some(({ coverage }) => coverage > 0);
	return (
		hasData &&
		reports.every(({ summary }) =>
			[summary.dayTemperature, summary.nightTemperature, summary.humidity, summary.light].every(
				(value) => value === null
			)
		)
	);
}
