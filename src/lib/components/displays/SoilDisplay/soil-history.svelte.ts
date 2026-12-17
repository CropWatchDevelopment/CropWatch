import type { TelemetryRepository } from '#lib/api/repositories/telemetry.repository.ts';
import { normalizePaginatedListResponse } from '#lib/api/http/pagination.ts';
import { dailyDli, fieldSeries, previousDays, toSoilRows, type SoilRow } from './soil-readings';

/** Complete days loaded: the DLI card's history shows each of them. */
export const SOIL_HISTORY_DAYS = 7;
/** A week of 15-minute readings is ~670 rows; leave room for faster boards. */
const SOIL_HISTORY_MAX_ROWS = 1500;

/**
 * A soil board's past week: the last SOIL_HISTORY_DAYS complete local days of
 * readings, loaded once per device and day (independent of the page's
 * selected range, which may be today only). They give the DLI card its daily
 * history and the soil panel yesterday's day and night averages.
 */
export class SoilHistory {
	/** Each day's DLI, oldest first; days without light readings are left out. */
	days = $state<{ date: string; value: number }[]>([]);
	/** The loaded readings, oldest first. */
	rows = $state.raw<SoilRow[]>([]);

	readonly #telemetry: TelemetryRepository;
	#requestKey = '';

	public constructor(deps: { telemetry: TelemetryRepository }) {
		this.#telemetry = deps.telemetry;
	}

	/** Loads the days before `now`'s day; a repeat call for the same device and day does nothing. */
	public async load(devEui: string, now: Date): Promise<void> {
		const { start, end } = previousDays(now, SOIL_HISTORY_DAYS);

		const key = `${devEui}|${start.getTime()}`;
		if (!devEui || key === this.#requestKey) return;
		this.#requestKey = key;

		try {
			const result = await this.#telemetry.getDeviceDataWithinRange(
				devEui,
				{ start: start.toISOString(), end: end.toISOString(), take: SOIL_HISTORY_MAX_ROWS },
				{ suppressNotFoundError: true }
			);
			if (key !== this.#requestKey) return; // a newer device or day took over
			const rows = toSoilRows(normalizePaginatedListResponse<Record<string, unknown>>(result).data);
			const chronological = rows.sort(
				(a, b) => Date.parse(a.created_at) - Date.parse(b.created_at)
			);
			this.rows = chronological;
			this.days = dailyDli(fieldSeries(chronological, 'ppfd'), start, end);
		} catch {
			// No history (no rows yet, or the request failed): the DLI card shows
			// today only and the panel has no yesterday. Not retried until the
			// device or the day changes.
			if (key === this.#requestKey) {
				this.rows = [];
				this.days = [];
			}
		}
	}
}
