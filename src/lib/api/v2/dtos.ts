/** A crop's optimal range; either end may be open. */
export interface SoilTargetBandDto {
	min: number | null;
	max: number | null;
}

/** The crop's optimal ranges, null where it has none (or no crop is set). */
export interface SoilAnalyticsTargetsDto {
	dayTemperature: SoilTargetBandDto | null;
	nightTemperature: SoilTargetBandDto | null;
	light: SoilTargetBandDto | null;
	soilTemperature: SoilTargetBandDto | null;
	soilMoisture: SoilTargetBandDto | null;
	soilPh: SoilTargetBandDto | null;
}

/** One figure per measurement for the whole period; null when not measured. Shares are 0 to 1. */
export interface SoilAnalyticsSummaryDto {
	dayTemperature: number | null;
	nightTemperature: number | null;
	dayNightDifference: number | null;
	humidity: number | null;
	humidHours: number | null;
	co2: number | null;
	light: number | null;
	dayTemperatureInTarget: number | null;
	soilTemperature: number | null;
	soilTemperatureInTarget: number | null;
	soilMoisture: number | null;
	soilMoistureInTarget: number | null;
	moistureSwing: number | null;
	soilEc: number | null;
	soilPh: number | null;
}

export interface SoilAnalyticsDayDto {
	/** Local date, YYYY-MM-DD. */
	date: string;
	/** False with less than 20 hours of data: no values, and not in the summary. */
	complete: boolean;
	dayTemperature: number | null;
	nightTemperature: number | null;
	humidHours: number | null;
	light: number | null;
	soilTemperature: number | null;
	soilMoisture: number | null;
	soilEc: number | null;
	soilPh: number | null;
}

export interface SoilAnalyticsHourDto {
	hour: number;
	airTemperature: number | null;
	soilTemperature: number | null;
}

/** GET /v2/soil/{dev_eui}/analytics — one soil sensor over a period, in canonical units. */
export interface SoilAnalyticsDto {
	devEui: string;
	name: string;
	locationName: string | null;
	from: string;
	to: string;
	timezone: string;
	crop: { id: number; nameEn: string; nameJa: string } | null;
	/** Share of the hours that have data (0 to 1). */
	coverage: number;
	gapDays: number;
	targets: SoilAnalyticsTargetsDto;
	summary: SoilAnalyticsSummaryDto;
	daily: SoilAnalyticsDayDto[];
	/** 24 entries, from midnight. */
	hourly: SoilAnalyticsHourDto[];
}

export interface SoilAnalyticsQuery {
	devEui: string;
	/** First and last local date, YYYY-MM-DD. At most 31 days. */
	from: string;
	to: string;
	/** IANA time zone of the dates. */
	timezone: string;
}
