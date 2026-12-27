/** A crop's optimal range; either end may be open. */
export interface TargetBandDto {
	min: number | null;
	max: number | null;
}

/** The crop's optimal ranges, null where it has none (or no crop is set). */
export interface SensorAnalyticsTargetsDto {
	dayTemperature: TargetBandDto | null;
	nightTemperature: TargetBandDto | null;
	light: TargetBandDto | null;
	soilTemperature: TargetBandDto | null;
	soilMoisture: TargetBandDto | null;
	soilPh: TargetBandDto | null;
}

/** One figure per measurement for the whole period; null when not measured. Shares are 0 to 1. */
export interface SensorAnalyticsSummaryDto {
	temperature: number | null;
	temperatureMax: number | null;
	temperatureMin: number | null;
	dayTemperature: number | null;
	nightTemperature: number | null;
	dayNightDifference: number | null;
	humidity: number | null;
	humidHours: number | null;
	/** While the sun is up. */
	co2: number | null;
	co2Night: number | null;
	co2Max: number | null;
	light: number | null;
	illuminance: number | null;
	uvMax: number | null;
	/** Hours with rain per day. */
	rainHours: number | null;
	windSpeed: number | null;
	windMax: number | null;
	pressure: number | null;
	dayTemperatureInTarget: number | null;
	soilTemperature: number | null;
	soilTemperatureInTarget: number | null;
	soilMoisture: number | null;
	soilMoistureInTarget: number | null;
	moistureSwing: number | null;
	soilEc: number | null;
	soilPh: number | null;
	/** Millimetres. */
	waterLevel: number | null;
	waterLevelMax: number | null;
	waterLevelMin: number | null;
	/** Counted per day. */
	people: number | null;
	bicycles: number | null;
	motorcycles: number | null;
	cars: number | null;
	trucks: number | null;
	buses: number | null;
	trains: number | null;
}

export interface SensorAnalyticsDayDto {
	/** Local date, YYYY-MM-DD. */
	date: string;
	/** False with less than 20 hours of data: no values, and not in the summary. */
	complete: boolean;
	temperature: number | null;
	dayTemperature: number | null;
	nightTemperature: number | null;
	humidity: number | null;
	humidHours: number | null;
	co2: number | null;
	co2Night: number | null;
	light: number | null;
	illuminance: number | null;
	uvMax: number | null;
	rainHours: number | null;
	windSpeed: number | null;
	pressure: number | null;
	soilTemperature: number | null;
	soilMoisture: number | null;
	soilEc: number | null;
	soilPh: number | null;
	waterLevel: number | null;
	people: number | null;
	bicycles: number | null;
	motorcycles: number | null;
	cars: number | null;
	trucks: number | null;
	buses: number | null;
	trains: number | null;
}

export interface SensorAnalyticsHourDto {
	hour: number;
	airTemperature: number | null;
	soilTemperature: number | null;
	co2: number | null;
	waterLevel: number | null;
	people: number | null;
	cars: number | null;
}

/** GET /v2/devices/{dev_eui}/analytics — one sensor over a period, in canonical units. */
export interface SensorAnalyticsDto {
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
	targets: SensorAnalyticsTargetsDto;
	summary: SensorAnalyticsSummaryDto;
	daily: SensorAnalyticsDayDto[];
	/** 24 entries, from midnight. */
	hourly: SensorAnalyticsHourDto[];
}

export interface SensorAnalyticsQuery {
	devEui: string;
	/** First and last local date, YYYY-MM-DD. At most 31 days. */
	from: string;
	to: string;
	/** IANA time zone of the dates. */
	timezone: string;
}
