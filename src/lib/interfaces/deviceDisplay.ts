import type { Component } from 'svelte';
import type {
	AiRecommendationDto,
	CropTypeDetailDto,
	RelayHistoryEntryDto
} from '#lib/api/api.dtos.ts';
import type { Coordinates } from '#lib/agronomy/solar.ts';
import type {
	PendingRelayStates,
	RelayNumber,
	RelayTargetState
} from '#lib/devices/relay-types.ts';

/**
 * Common props contract that every device display component must accept.
 *
 * Display components own their own layout, chart config, column definitions,
 * and formatting — the dispatcher page passes this uniform shape and each
 * component decides how to render it.
 */
export interface DeviceDisplayProps {
	/** The device EUI identifier. */
	devEui: string;

	/** Location id the device belongs to. */
	locationId: string;

	/** Human-readable location name (for display & CSV filenames). */
	locationName: string;

	/** Most recent telemetry record (may be null before the first fetch resolves). */
	latestData: Record<string, unknown> | null;

	/**
	 * Historical telemetry rows for the selected date range.
	 * Shape varies per table — each display component knows its own columns.
	 */
	historicalData: Record<string, unknown>[];

	/** The selected date range in words ("Last 24 Hours"); empty before one is selected. */
	rangeLabel?: string;

	/** Whether historical data is currently being fetched. */
	loading: boolean;

	/** The device missed its last report, so its latest values are old. Weather-only. */
	offline?: boolean;

	/** Effective permission level for the current user on this device. */
	permissionLevel: number;

	/** Whether the API lets the current user add notes to this device. */
	canWriteNotes?: boolean;

	/** The crop a soil sensor is set to, with its growing targets. Soil-only. */
	crop?: CropTypeDetailDto | null;

	/** The sensor's newest daily report from the CropWatch AI worker. Soil-only. */
	aiReport?: AiRecommendationDto | null;

	/** The location's latitude/longitude, for sunrise and sunset; null when unset. */
	coordinates?: Coordinates | null;

	/** State changes and commands for the selected range, newest first. Relay-only. */
	relayHistory?: RelayHistoryEntryDto[];

	/** Relay confirmation state keyed by relay number. Relay-only. */
	pendingRelayStates?: PendingRelayStates;

	/** Relay downlink action callback. Relay-only. */
	queueRelayCommand?: (
		relay: RelayNumber,
		targetState: RelayTargetState,
		durationSeconds?: number
	) => Promise<void>;
}

/**
 * A Svelte component constructor that accepts {@link DeviceDisplayProps}.
 */
export type DeviceDisplayComponent = Component<DeviceDisplayProps>;
