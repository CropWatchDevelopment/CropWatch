import { ApiError } from '#lib/api/api-error.ts';
import type { RelayStateSnapshot, RelayVerificationResult } from '#lib/devices/relay-control.ts';
import { getRelayState, normalizeRelayTelemetryRow } from '#lib/devices/relay-telemetry.ts';
import { relayStateLabel } from '#lib/devices/relay-labels.ts';
import type { RelayNumber, RelayTargetState } from '#lib/devices/relay-types.ts';
import { isDisplayableColumn, labelFor } from '#lib/sensor-labels/index.ts';
import { convertSensorValue, resolveDisplayUnit } from '#lib/units/index.ts';
import { computeDewPoint } from '#lib/utils/dewPoint.ts';
import type { CropTypeDetailDto, PreferencesDto, RelayHistoryEntryDto } from '#lib/api/api.dtos.ts';
import { m } from '#lib/paraglide/messages.js';
import { SvelteDate } from 'svelte/reactivity';
import {
	metricColor,
	type CwResponsiveLineDataPoint,
	type CwResponsiveLineSeries
} from '@cropwatchdevelopment/cwui';

export type RangeSelection = 'today' | 24 | 48 | 72;
export type TelemetryRow = Record<string, unknown>;

export interface TimeRangeOptions {
	label: string;
	/** For the weather station's segmented control. */
	shortLabel: string;
	value: RangeSelection;
}

export interface RouteState {
	requestedHistoricalData: TelemetryRow[] | null;
	/** Relay devices: state changes and commands for the active range (null until loaded). */
	relayHistory: RelayHistoryEntryDto[] | null;
	activeRange: RangeSelection | null;
	fetching: boolean;
	fetchError: string | null;
}

const MILLISECONDS_PER_HOUR = 60 * 60 * 1000;
export const DEFAULT_RANGE_SELECTION: RangeSelection = 'today';
export const MAX_RANGE_RECORDS = 1500;
/** Coalesces the triggers (command sent, command settled, new report) into one history read. */
export const RELAY_HISTORY_REFRESH_DELAY_MS = 500;

export function isTelemetryRow(value: unknown): value is TelemetryRow {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function normalizeTelemetryRows(value: unknown): TelemetryRow[] {
	if (Array.isArray(value)) {
		return value.filter(isTelemetryRow);
	}

	if (isTelemetryRow(value) && Array.isArray(value.data)) {
		return value.data.filter(isTelemetryRow);
	}

	return [];
}

export function readLocationName(value: unknown): string {
	if (!isTelemetryRow(value)) {
		return m.devices_unknown_location();
	}

	const locationRecord = value.cw_locations;
	if (
		isTelemetryRow(locationRecord) &&
		typeof locationRecord.name === 'string' &&
		locationRecord.name.trim()
	) {
		return locationRecord.name;
	}

	if (typeof value.location_name === 'string' && value.location_name.trim()) {
		return value.location_name;
	}

	return m.devices_unknown_location();
}

export function readCreatedAt(value: TelemetryRow | null | undefined): string | null {
	return value && typeof value.created_at === 'string' ? value.created_at : null;
}

export function readRelayTelemetryRow(value: unknown): TelemetryRow | null {
	const normalizedRow = normalizeRelayTelemetryRow(value);
	if (normalizedRow) {
		return normalizedRow;
	}

	if (isTelemetryRow(value)) {
		const nestedRow = normalizeRelayTelemetryRow(value.data);
		if (nestedRow) {
			return nestedRow;
		}
	}

	const [firstRow] = normalizeTelemetryRows(value);
	return firstRow ?? null;
}

export function getRangeOptions(): TimeRangeOptions[] {
	return [
		{
			label: m.devices_range_today_only(),
			shortLabel: m.devices_range_today_short(),
			value: DEFAULT_RANGE_SELECTION
		},
		{
			label: m.devices_range_last_hours({ hours: '24' }),
			shortLabel: m.devices_range_hours_short({ hours: '24' }),
			value: 24
		},
		{
			label: m.devices_range_last_hours({ hours: '48' }),
			shortLabel: m.devices_range_hours_short({ hours: '48' }),
			value: 48
		},
		{
			label: m.devices_range_last_hours({ hours: '72' }),
			shortLabel: m.devices_range_hours_short({ hours: '72' }),
			value: 72
		}
	];
}

export function toIsoString(value: Date | string): string {
	return new Date(value).toISOString();
}

export function createRouteState(): RouteState {
	return {
		requestedHistoricalData: null,
		relayHistory: null,
		activeRange: null,
		fetching: false,
		fetchError: null
	};
}

export function createEmptyRelaySnapshot(): RelayStateSnapshot {
	return {
		historicalData: [],
		latestData: null,
		pendingRelayStates: {}
	};
}

export function getRangeBounds(selection: RangeSelection): { start: string; end: string } {
	const end = new SvelteDate();
	const endTime = end.getTime();
	if (selection === 'today') {
		const start = new SvelteDate(endTime);
		start.setHours(0, 0, 0, 0);
		return {
			start: start.toISOString(),
			end: end.toISOString()
		};
	}

	return {
		start: new SvelteDate(endTime - selection * MILLISECONDS_PER_HOUR).toISOString(),
		end: end.toISOString()
	};
}

export function getRelayTargetStateLabel(targetState: RelayTargetState): string {
	return relayStateLabel(targetState === 'on');
}

export function getVerifiedRelayStateLabel(
	relay: RelayNumber,
	row: Record<string, unknown> | null
): string {
	const value = getRelayState(normalizeRelayTelemetryRow(row), relay);
	if (value === null) {
		return m.display_unknown();
	}

	return relayStateLabel(value);
}

export function mapRelayApiErrorMessage(error: unknown): string {
	if (!(error instanceof ApiError)) {
		return m.devices_relay_command_failed();
	}

	switch (error.status) {
		case 401:
		case 403:
			return m.devices_relay_downlink_not_authorized();
		case 404:
			return m.devices_relay_downlink_target_not_found();
		case 429:
			return m.devices_relay_downlink_rate_limited();
		default:
			return m.devices_relay_command_failed();
	}
}

export type RelayConfirmationHandler = (result: RelayVerificationResult) => void;

// ---------------------------------------------------------------------------
// Telemetry → responsive line chart
// ---------------------------------------------------------------------------

/** Columns that are never plotted (time axis, identifiers, bucket keys). */
const CHART_EXCLUDED_COLUMNS = new Set([
	'created_at',
	'updated_at',
	'location_id',
	'traffic_hour',
	'traffic_day',
	'line_number'
]);

/** Coerce a raw telemetry cell to a plottable number. Booleans map to 0/1. */
function toChartValue(value: unknown): number | null {
	if (value === null || value === undefined) return null;
	if (typeof value === 'boolean') return value ? 1 : 0;
	if (typeof value === 'number') return Number.isFinite(value) ? value : null;
	if (typeof value === 'string' && value.trim() !== '') {
		const parsed = Number(value);
		return Number.isFinite(parsed) ? parsed : null;
	}
	return null;
}

/**
 * Build one `CwResponsiveLineSeries` per numeric column found in the device's
 * telemetry rows — i.e. every data item the sensor reports. Labels and units
 * come from the shared `#lib/sensor-labels` lookup so they match the dashboard.
 */
export function buildSensorChartSeries(
	rows: TelemetryRow[],
	preferences?: PreferencesDto | null,
	dataTable?: string | null
): CwResponsiveLineSeries[] {
	if (rows.length === 0) return [];

	// Discover plottable columns across every row (a column may be null early on).
	const columns: string[] = [];
	const seen = new Set<string>();
	for (const row of rows) {
		for (const key of Object.keys(row)) {
			if (seen.has(key) || CHART_EXCLUDED_COLUMNS.has(key) || !isDisplayableColumn(key)) {
				continue;
			}
			if (toChartValue(row[key]) !== null) {
				seen.add(key);
				columns.push(key);
			}
		}
	}

	const series: CwResponsiveLineSeries[] = [];
	columns.forEach((column) => {
		const data: CwResponsiveLineDataPoint[] = [];
		for (const row of rows) {
			const timestamp = new Date(String(row.created_at)).getTime();
			if (!Number.isFinite(timestamp)) continue;
			// Skip null cells instead of pushing them as gap points. A sensor that
			// reports a column on a slower cadence than the row cadence (e.g. CO2 on
			// the CW-air-co2 device, present in ~1 of 3 rows) would otherwise leave
			// every real reading isolated between nulls — and the chart draws a
			// single-point run as a dot, not a line. Dropping the gaps lets the
			// reading-to-reading line connect.
			const value = toChartValue(row[column]);
			if (value === null) continue;
			data.push({ t: timestamp, v: convertSensorValue(column, value, preferences) });
		}
		data.sort((left, right) => left.t - right.t);
		if (data.length === 0) return;

		const labelInfo = labelFor(column, dataTable);
		const { color, gradient } = metricColor(column);
		series.push({
			id: column,
			label: labelInfo.label(),
			unit: resolveDisplayUnit(column, preferences),
			color,
			gradient: gradient ?? false,
			data,
			decimals: labelInfo.format === 'number' ? 2 : 0
		});
	});

	return series;
}

/** Chart series (soil columns) whose crop targets hold all day, by target metric. */
const CROP_TARGET_SERIES: Record<string, string> = {
	moisture: 'soil_moisture',
	temperature_c: 'soil_temperature',
	ec: 'soil_ec',
	ph: 'soil_ph'
};

/**
 * Adds a soil sensor's crop targets to the chart: the optimal band's lower and
 * upper ends as lines on the soil moisture, soil temperature, EC and pH series
 * (in the user's units). Air readings are left alone: their targets change
 * between day and night, which one line cannot show.
 */
export function withCropTargetLines(
	series: CwResponsiveLineSeries[],
	crop: CropTypeDetailDto | null | undefined,
	cropName: string,
	preferences?: PreferencesDto | null
): CwResponsiveLineSeries[] {
	if (!crop) return series;
	return series.map((line) => {
		const metric = CROP_TARGET_SERIES[line.id];
		const target = crop.targets.find((t) => t.metric === metric && t.period === 'all');
		if (!target) return line;
		const ends = [
			{ value: target.optimal_min, label: m.soil_target_line_min({ crop: cropName }) },
			{ value: target.optimal_max, label: m.soil_target_line_max({ crop: cropName }) }
		].flatMap(({ value, label }) =>
			value === null
				? []
				: [
						{
							value: convertSensorValue(line.id, value, preferences),
							label,
							color: 'var(--cw-success-500)'
						}
					]
		);
		return ends.length > 0 ? { ...line, thresholds: [...(line.thresholds ?? []), ...ends] } : line;
	});
}

/** Series id for the derived dew point line (also its `initialHidden` key). */
export const DEW_POINT_SERIES_ID = 'dew_point';

/**
 * Build the derived dew point series for air devices. Dew point is not a
 * stored telemetry column — it is computed per row from `temperature_c` +
 * `humidity`, so `buildSensorChartSeries` never discovers it on its own.
 * Returns null when no row carries both readings.
 */
export function buildDewPointChartSeries(
	rows: TelemetryRow[],
	preferences?: PreferencesDto | null
): CwResponsiveLineSeries | null {
	const data: CwResponsiveLineDataPoint[] = [];
	for (const row of rows) {
		const timestamp = new Date(String(row.created_at)).getTime();
		if (!Number.isFinite(timestamp)) continue;
		const temperature = toChartValue(row.temperature_c);
		const humidity = toChartValue(row.humidity);
		if (temperature === null || humidity === null) continue;
		const dewPoint = computeDewPoint(temperature, humidity);
		if (dewPoint === null) continue;
		data.push({ t: timestamp, v: convertSensorValue(DEW_POINT_SERIES_ID, dewPoint, preferences) });
	}
	data.sort((left, right) => left.t - right.t);
	if (data.length === 0) return null;

	const { color, gradient } = metricColor(DEW_POINT_SERIES_ID);
	return {
		id: DEW_POINT_SERIES_ID,
		label: labelFor(DEW_POINT_SERIES_ID).label(),
		unit: resolveDisplayUnit(DEW_POINT_SERIES_ID, preferences),
		color,
		gradient: gradient ?? false,
		data,
		decimals: 2
	};
}
