import type { HttpClient, RequestSignalOptions } from '../../http/http-client';
import { replacePathParams } from '../../http/url';
import type { SensorAnalyticsDto, SensorAnalyticsQuery } from '../dtos';

const SENSOR_ANALYTICS_ENDPOINT = '/devices/{dev_eui}/analytics';

/** Averages, daily values and the average day of a sensor over a period (API v2). */
export interface SensorAnalyticsRepository {
	getAnalytics(
		query: SensorAnalyticsQuery,
		options?: RequestSignalOptions
	): Promise<SensorAnalyticsDto>;
}

export class HttpSensorAnalyticsRepository implements SensorAnalyticsRepository {
	readonly #http: HttpClient;

	/** @param http A client whose base URL is the API's v2. */
	public constructor(http: HttpClient) {
		this.#http = http;
	}

	public getAnalytics(
		{ devEui, from, to, timezone }: SensorAnalyticsQuery,
		options: RequestSignalOptions = {}
	): Promise<SensorAnalyticsDto> {
		return this.#http.request<SensorAnalyticsDto>(
			replacePathParams(SENSOR_ANALYTICS_ENDPOINT, { dev_eui: devEui }),
			{ method: 'GET', query: { from, to, timezone }, signal: options.signal }
		);
	}
}
