import type { SensorAnalyticsDto, SensorAnalyticsQuery } from '#lib/api/v2/dtos.ts';

export type CompareReports = readonly [SensorAnalyticsDto, SensorAnalyticsDto];

interface CompareDataOptions {
	fetcher: (
		query: SensorAnalyticsQuery,
		options: { signal: AbortSignal }
	) => Promise<SensorAnalyticsDto>;
}

/**
 * Loads the two sides of a comparison. The last one stays on screen while the
 * next loads, a newer request cancels an older one, and a side that was loaded
 * before is not asked for again.
 */
export class CompareData {
	/** Both sides of the last comparison that loaded. */
	shown = $state.raw<CompareReports | null>(null);
	loading = $state(false);
	error = $state.raw<unknown>(null);

	readonly #fetcher: CompareDataOptions['fetcher'];
	// Not shown anywhere, so it does not have to be reactive.
	// eslint-disable-next-line svelte/prefer-svelte-reactivity
	readonly #loaded = new Map<string, SensorAnalyticsDto>();
	#abort: AbortController | null = null;

	public constructor({ fetcher }: CompareDataOptions) {
		this.#fetcher = fetcher;
	}

	public async load(first: SensorAnalyticsQuery, second: SensorAnalyticsQuery): Promise<void> {
		this.cancel();
		const abort = new AbortController();
		this.#abort = abort;
		this.loading = true;
		this.error = null;
		try {
			const reports = await Promise.all([
				this.#get(first, abort.signal),
				this.#get(second, abort.signal)
			]);
			if (!abort.signal.aborted) this.shown = reports;
		} catch (error) {
			if (abort.signal.aborted) return;
			this.shown = null;
			this.error = error;
		} finally {
			if (this.#abort === abort) this.loading = false;
		}
	}

	public cancel(): void {
		this.#abort?.abort();
	}

	async #get(query: SensorAnalyticsQuery, signal: AbortSignal): Promise<SensorAnalyticsDto> {
		const key = JSON.stringify([query.devEui, query.from, query.to, query.timezone]);
		const loaded = this.#loaded.get(key) ?? (await this.#fetcher(query, { signal }));
		this.#loaded.set(key, loaded);
		return loaded;
	}
}
