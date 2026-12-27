import type { HttpClient, RequestSignalOptions } from '../../http/http-client';
import { replacePathParams } from '../../http/url';
import type { SoilAnalyticsDto, SoilAnalyticsQuery } from '../dtos';

const SOIL_ANALYTICS_ENDPOINT = '/soil/{dev_eui}/analytics';

/** Averages, daily values and the average day of a soil sensor over a period (API v2). */
export interface SoilAnalyticsRepository {
	getAnalytics(
		query: SoilAnalyticsQuery,
		options?: RequestSignalOptions
	): Promise<SoilAnalyticsDto>;
}

export class HttpSoilAnalyticsRepository implements SoilAnalyticsRepository {
	readonly #http: HttpClient;

	/** @param http A client whose base URL is the API's v2. */
	public constructor(http: HttpClient) {
		this.#http = http;
	}

	public getAnalytics(
		{ devEui, from, to, timezone }: SoilAnalyticsQuery,
		options: RequestSignalOptions = {}
	): Promise<SoilAnalyticsDto> {
		return this.#http.request<SoilAnalyticsDto>(
			replacePathParams(SOIL_ANALYTICS_ENDPOINT, { dev_eui: devEui }),
			{ method: 'GET', query: { from, to, timezone }, signal: options.signal }
		);
	}
}
