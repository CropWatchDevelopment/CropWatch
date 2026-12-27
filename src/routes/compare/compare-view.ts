import {
	cwCompareDifference,
	type CwCompareDaysRow,
	type CwCompareRow,
	type CwCompareSide
} from '@cropwatchdevelopment/cwui';
import type { PreferencesDto } from '#lib/api/api.dtos.ts';
import type {
	SensorAnalyticsDayDto,
	SensorAnalyticsHourDto,
	SensorAnalyticsSummaryDto,
	SensorAnalyticsTargetsDto,
	TargetBandDto
} from '#lib/api/v2/dtos.ts';
import { formatDate, getIntlLocale, getUiLocale } from '#lib/i18n/format.ts';
import { m } from '#lib/paraglide/messages.js';
import { convertSensorValue, resolveDisplayUnit } from '#lib/units/index.ts';
import type { CompareReports } from './compare-data.svelte.ts';
import type { Period } from './compare-params';

type Preferences = PreferencesDto | null | undefined;
type Pair = [number | null, number | null];

/** How a figure is converted and written. */
type Kind =
	| 'temperature'
	| 'temperatureDifference'
	| 'co2'
	| 'ec'
	| 'pressure'
	| 'wind'
	| 'waterLevel'
	| 'share'
	| 'percent'
	| 'number';

/** The sensor field whose unit a kind of figure has (see `#lib/units`). */
const UNIT_FIELD: Partial<Record<Kind, string>> = {
	temperature: 'temperature_c',
	temperatureDifference: 'temperature_c',
	co2: 'co2',
	ec: 'ec',
	pressure: 'pressure',
	wind: 'wind_speed',
	waterLevel: 'deapth_cm'
};

export type CompareGroupId = 'climate' | 'light' | 'weather' | 'root' | 'water' | 'traffic';

interface Metric {
	key: keyof SensorAnalyticsSummaryDto;
	group: CompareGroupId;
	label: () => string;
	kind: Kind;
	digits: number;
	/** Under the name: a long unit or an explanation. */
	note?: () => string;
	/** Not for soil sensors: their page is about the soil and the day and night around it. */
	notForSoil?: boolean;
	/** The difference as a percentage of the first side. */
	relative?: boolean;
	/** Smaller differences count as the same. In canonical units, or a share of the first side. */
	same: number;
	/** From this difference on it is listed under "What changed". Same units as `same`. */
	clear: number;
	/** A clear difference is also at least this share of the first side. */
	clearShare?: number;
	/** ... and at least this much, for counts. */
	clearMin?: number;
	/** Left out when it is 0 on both sides. */
	hideZero?: boolean;
}

const METRICS: Metric[] = [
	{
		key: 'temperature',
		group: 'climate',
		label: m.compare_temperature,
		kind: 'temperature',
		digits: 1,
		same: 0.5,
		clear: 1,
		notForSoil: true
	},
	{
		key: 'temperatureMax',
		group: 'climate',
		label: m.compare_temperature_max,
		kind: 'temperature',
		digits: 1,
		same: 0.5,
		clear: 2,
		notForSoil: true
	},
	{
		key: 'temperatureMin',
		group: 'climate',
		label: m.compare_temperature_min,
		kind: 'temperature',
		digits: 1,
		same: 0.5,
		clear: 2,
		notForSoil: true
	},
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
		key: 'co2Night',
		group: 'climate',
		label: m.compare_co2_night,
		kind: 'co2',
		digits: 0,
		same: 30,
		clear: 100,
		notForSoil: true
	},
	{
		key: 'co2Max',
		group: 'climate',
		label: m.compare_co2_max,
		kind: 'co2',
		digits: 0,
		same: 50,
		clear: 200,
		notForSoil: true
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
		key: 'illuminance',
		group: 'light',
		label: m.compare_illuminance,
		kind: 'number',
		digits: 0,
		same: 0.05,
		clear: 0.15,
		note: () => 'lux',
		relative: true
	},
	{
		key: 'uvMax',
		group: 'light',
		label: m.compare_uv_max,
		kind: 'number',
		digits: 1,
		same: 0.3,
		clear: 1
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
		key: 'rainHours',
		group: 'weather',
		label: m.compare_rain_hours,
		note: m.compare_rain_hours_note,
		kind: 'number',
		digits: 1,
		same: 0.5,
		clear: 1
	},
	{
		key: 'windSpeed',
		group: 'weather',
		label: m.compare_wind_speed,
		kind: 'wind',
		digits: 1,
		same: 0.3,
		clear: 1
	},
	{
		key: 'windMax',
		group: 'weather',
		label: m.compare_wind_max,
		kind: 'wind',
		digits: 1,
		same: 1,
		clear: 3
	},
	{
		key: 'pressure',
		group: 'weather',
		label: m.compare_pressure,
		kind: 'pressure',
		digits: 0,
		same: 1,
		clear: 5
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
	},
	{
		key: 'waterLevel',
		group: 'water',
		label: m.compare_water_level,
		kind: 'waterLevel',
		digits: 0,
		same: 3,
		clear: 20
	},
	{
		key: 'waterLevelMax',
		group: 'water',
		label: m.compare_water_level_max,
		kind: 'waterLevel',
		digits: 0,
		same: 3,
		clear: 30
	},
	{
		key: 'waterLevelMin',
		group: 'water',
		label: m.compare_water_level_min,
		kind: 'waterLevel',
		digits: 0,
		same: 3,
		clear: 30
	},
	{
		key: 'people',
		group: 'traffic',
		label: m.compare_people,
		kind: 'number',
		digits: 0,
		same: 0.05,
		clear: 0.1,
		relative: true,
		clearMin: 5,
		hideZero: true
	},
	{
		key: 'bicycles',
		group: 'traffic',
		label: m.compare_bicycles,
		kind: 'number',
		digits: 0,
		same: 0.05,
		clear: 0.1,
		relative: true,
		clearMin: 5,
		hideZero: true
	},
	{
		key: 'motorcycles',
		group: 'traffic',
		label: m.compare_motorcycles,
		kind: 'number',
		digits: 0,
		same: 0.05,
		clear: 0.1,
		relative: true,
		clearMin: 5,
		hideZero: true
	},
	{
		key: 'cars',
		group: 'traffic',
		label: m.compare_cars,
		kind: 'number',
		digits: 0,
		same: 0.05,
		clear: 0.1,
		relative: true,
		clearMin: 5,
		hideZero: true
	},
	{
		key: 'trucks',
		group: 'traffic',
		label: m.compare_trucks,
		kind: 'number',
		digits: 0,
		same: 0.05,
		clear: 0.1,
		relative: true,
		clearMin: 5,
		hideZero: true
	},
	{
		key: 'buses',
		group: 'traffic',
		label: m.compare_buses,
		kind: 'number',
		digits: 0,
		same: 0.05,
		clear: 0.1,
		relative: true,
		clearMin: 5,
		hideZero: true
	},
	{
		key: 'trains',
		group: 'traffic',
		label: m.compare_trains,
		kind: 'number',
		digits: 0,
		same: 0.05,
		clear: 0.1,
		relative: true,
		clearMin: 5,
		hideZero: true
	}
];

/** At most this many rows show under "What changed" before "Show more". */
export const SHORT_LIST = 5;

const GROUPS: { id: CompareGroupId; title: () => string }[] = [
	{ id: 'climate', title: m.compare_group_climate },
	{ id: 'light', title: m.compare_group_light },
	{ id: 'weather', title: m.compare_group_weather },
	{ id: 'root', title: m.compare_group_root },
	{ id: 'water', title: m.compare_group_water },
	{ id: 'traffic', title: m.compare_group_traffic }
];

function convert(kind: Kind, value: number, preferences: Preferences): number {
	if (kind === 'share') return value * 100;
	const field = UNIT_FIELD[kind];
	if (!field) return value;
	const converted = convertSensorValue(field, value, preferences);
	return kind === 'temperatureDifference'
		? converted - convertSensorValue(field, 0, preferences)
		: converted;
}

function unitOf(kind: Kind, preferences: Preferences): string | undefined {
	if (kind === 'share' || kind === 'percent') return '%';
	const field = UNIT_FIELD[kind];
	return field ? resolveDisplayUnit(field, preferences) : undefined;
}

/** Decimals for the unit on screen: 388 mm is 0.388 m, 0.04 mS/cm is 40 µS/cm. */
function digitsOf(
	{ kind, digits }: Pick<Metric, 'kind' | 'digits'>,
	preferences: Preferences
): number {
	if (kind === 'share' || kind === 'percent') return digits;
	const factor = Math.abs(convertDifference(kind, 1, preferences));
	return Math.max(0, digits - Math.round(Math.log10(factor)));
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
		// An API of another version may not have the figure yet.
		return value == null ? null : convert(metric.kind, value, preferences);
	}) as Pair;
	const unit = unitOf(metric.kind, preferences);
	// Too long to stand behind a big number: under the row's name instead.
	const unitBelow = metric.kind === 'ec' || metric.kind === 'co2';
	const digits = digitsOf(metric, preferences);
	const scale = metric.relative
		? Math.abs(values[0] || values[1] || 0)
		: convertDifference(metric.kind, 1, preferences);

	const difference = cwCompareDifference(values, { digits });
	const clear = Math.max(
		metric.clear * scale,
		(metric.clearShare ?? 0) * Math.abs(values[0] ?? 0),
		metric.clearMin ?? 0
	);
	return {
		id: metric.key,
		group: metric.group,
		label: metric.label(),
		values,
		unit: unitBelow ? undefined : unit,
		note: unitBelow ? unit : metric.note?.(),
		digits,
		difference: metric.relative ? 'percent' : 'absolute',
		differenceUnit:
			metric.kind === 'share' || metric.kind === 'percent' ? m.compare_points_short() : undefined,
		same: metric.same * scale,
		weight: difference && clear > 0 ? Math.abs((values[1] ?? 0) - (values[0] ?? 0)) / clear : 0
	};
}

/** The report of a soil sensor. */
const isSoil = ({ summary }: CompareReports[number]) =>
	summary.soilTemperature !== null || summary.soilMoisture !== null;

/** What at least one side has, in the order of the page. */
function measuredRows(reports: CompareReports, preferences: Preferences): RatedRow[] {
	const soil = reports.some(isSoil);
	return METRICS.filter((metric) => !(soil && metric.notForSoil))
		.map((metric) => ({ metric, row: toRow(metric, reports, preferences) }))
		.filter(
			({ metric, row }) =>
				row.values.some((value) => value !== null) &&
				!(metric.hideZero && row.values.every((value) => !value))
		)
		.map(({ row }) => row);
}

/** Every figure at least one side has, in groups. */
export function compareGroups(reports: CompareReports, preferences: Preferences) {
	const rows = measuredRows(reports, preferences);
	const complete: CwCompareRow = {
		id: 'coverage',
		label: m.compare_data_complete(),
		values: [reports[0].coverage * 100, reports[1].coverage * 100],
		unit: '%',
		differenceUnit: m.compare_points_short(),
		digits: 0,
		same: 1
	};
	const groups = GROUPS.map(({ id, title }) => ({
		id,
		title: title(),
		rows: rows.filter((row) => row.group === id) as CwCompareRow[]
	})).filter((group) => group.rows.length > 0);
	// How complete the data is belongs to all of it: the last row.
	groups.at(-1)?.rows.push(complete);
	return groups;
}

/** The figures with a clear difference, the largest first. */
export function compareChanges(reports: CompareReports, preferences: Preferences): CwCompareRow[] {
	const rows = measuredRows(reports, preferences);
	// Day and night move with the average: one row is enough where it is there.
	const average = rows.some((row) => row.id === 'temperature');
	const repeats = (id: string) => average && (id === 'dayTemperature' || id === 'nightTemperature');
	return rows
		.filter((row) => row.weight >= 1 && !repeats(row.id))
		.sort((a, b) => b.weight - a.weight);
}

/** The target both sides share; none when they have different crops. */
function sharedTarget(
	key: keyof SensorAnalyticsTargetsDto,
	[a, b]: CompareReports,
	toUnit: (value: number) => number
): TargetBandDto | null {
	const first = a.targets[key];
	const second = b.targets[key];
	if (!first || first.min !== second?.min || first.max !== second.max) return null;
	return {
		min: first.min === null ? null : toUnit(first.min),
		max: first.max === null ? null : toUnit(first.max)
	};
}

type DayKey = keyof SensorAnalyticsDayDto & keyof SensorAnalyticsSummaryDto;

const DAY_ROWS: {
	key: DayKey;
	target?: keyof SensorAnalyticsTargetsDto;
	scale?: CwCompareDaysRow['scale'];
	unit?: () => string;
	note?: () => string;
	notForSoil?: boolean;
}[] = [
	{ key: 'dayTemperature', target: 'dayTemperature' },
	{ key: 'nightTemperature', target: 'nightTemperature' },
	{
		key: 'humidHours',
		scale: { min: 0, max: 24, ticks: [0, 12, 24] },
		unit: m.compare_hours_short,
		note: m.compare_humid_hours_note_short
	},
	{ key: 'humidity', notForSoil: true },
	{ key: 'co2', notForSoil: true },
	{ key: 'co2Night', notForSoil: true },
	{ key: 'light', target: 'light', scale: { min: 0 }, unit: () => 'mol/m²' },
	{ key: 'illuminance', scale: { min: 0 }, unit: () => 'lux' },
	{
		key: 'rainHours',
		scale: { min: 0, max: 24, ticks: [0, 12, 24] },
		unit: m.compare_hours_short
	},
	{ key: 'windSpeed', scale: { min: 0 } },
	{ key: 'pressure' },
	{ key: 'soilTemperature', target: 'soilTemperature' },
	{ key: 'soilMoisture', target: 'soilMoisture' },
	{ key: 'waterLevel' },
	{ key: 'people', scale: { min: 0 } },
	{ key: 'bicycles', scale: { min: 0 } },
	{ key: 'motorcycles', scale: { min: 0 } },
	{ key: 'cars', scale: { min: 0 } },
	{ key: 'trucks', scale: { min: 0 } },
	{ key: 'buses', scale: { min: 0 } },
	{ key: 'trains', scale: { min: 0 } }
];

/** The rows of the day by day table: what at least one side measured. */
export function compareDays(reports: CompareReports, preferences: Preferences): CwCompareDaysRow[] {
	const soil = reports.some(isSoil);
	return DAY_ROWS.flatMap(({ key, target, scale, unit, note, notForSoil }) => {
		if (soil && notForSoil) return [];
		const metric = METRICS.find((each) => each.key === key)!;
		const toUnit = (value: number) => convert(metric.kind, value, preferences);
		const optional = (value: number | null) => (value == null ? null : toUnit(value));
		const series = reports.map(({ daily }) => daily.map((day) => optional(day[key]))) as [
			(number | null)[],
			(number | null)[]
		];
		const seen = (value: number | null) => (metric.hideZero ? !!value : value !== null);
		if (!series.some((values) => values.some(seen))) return [];
		return {
			id: key,
			label: metric.label(),
			unit: unit?.() ?? unitOf(metric.kind, preferences),
			note: note?.(),
			averages: [optional(reports[0].summary[key]), optional(reports[1].summary[key])],
			series,
			target: target ? sharedTarget(target, reports, toUnit) : null,
			digits: digitsOf(metric, preferences),
			scale
		};
	});
}

export interface CompareHours {
	id: string;
	title: string;
	unit: string;
	digits: number;
	values: [(number | null)[], (number | null)[]];
	/** Legend of the area between the lines. */
	higher: (side: string) => string;
}

type HourKey = Exclude<keyof SensorAnalyticsHourDto, 'hour'>;

const HOUR_CARDS: {
	key: HourKey;
	kind: Kind;
	digits: number;
	title: (inputs: { unit: string }) => string;
	higher: (inputs: { name: string }) => string;
}[] = [
	{
		key: 'airTemperature',
		kind: 'temperature',
		digits: 1,
		title: m.compare_air_by_hour,
		higher: m.compare_warmer
	},
	{
		key: 'soilTemperature',
		kind: 'temperature',
		digits: 1,
		title: m.compare_soil_by_hour,
		higher: m.compare_warmer
	},
	{
		key: 'co2',
		kind: 'co2',
		digits: 0,
		title: m.compare_co2_by_hour,
		higher: m.compare_higher
	},
	{
		key: 'waterLevel',
		kind: 'waterLevel',
		digits: 0,
		title: m.compare_water_by_hour,
		higher: m.compare_higher
	},
	{
		key: 'people',
		kind: 'number',
		digits: 0,
		title: m.compare_people_by_hour,
		higher: m.compare_more
	},
	{
		key: 'cars',
		kind: 'number',
		digits: 0,
		title: m.compare_cars_by_hour,
		higher: m.compare_more
	}
];

/**
 * The average day, one card per measurement both sides have. Soil sensors have
 * one: the air, or the soil without an air probe.
 */
export function compareHours(reports: CompareReports, preferences: Preferences): CompareHours[] {
	const cards = HOUR_CARDS.flatMap(({ key, kind, digits, title, higher }): CompareHours[] => {
		const values = reports.map(({ hourly }) =>
			hourly.map((hour) => {
				const value = hour[key];
				return value === null ? null : convert(kind, value, preferences);
			})
		) as CompareHours['values'];
		if (!values.every((side) => side.some((value) => value !== null))) return [];
		const unit = unitOf(kind, preferences) ?? '';
		return [
			{
				id: key,
				title: title({ unit }),
				unit,
				digits: digitsOf({ kind, digits }, preferences),
				values,
				higher: (name) => higher({ name })
			}
		];
	});
	return reports.some(isSoil) ? cards.slice(0, 1) : cards;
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

/** Soil sensors of which neither measures the air or the light. */
export function soilOnly(reports: CompareReports): boolean {
	return (
		reports.some(isSoil) &&
		reports.every(({ summary }) =>
			[summary.dayTemperature, summary.nightTemperature, summary.humidity, summary.light].every(
				(value) => value === null
			)
		)
	);
}
