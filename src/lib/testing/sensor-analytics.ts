import type {
	SensorAnalyticsDayDto,
	SensorAnalyticsDto,
	SensorAnalyticsHourDto,
	SensorAnalyticsSummaryDto
} from '#lib/api/v2/dtos.ts';
import { addDays } from '../../routes/compare/compare-params.ts';

/** Test data for the compare page's specs. */

/** Nothing measured. */
export const EMPTY_SUMMARY: SensorAnalyticsSummaryDto = {
	temperature: null,
	temperatureMax: null,
	temperatureMin: null,
	dayTemperature: null,
	nightTemperature: null,
	dayNightDifference: null,
	humidity: null,
	humidHours: null,
	co2: null,
	co2Night: null,
	co2Max: null,
	light: null,
	illuminance: null,
	uvMax: null,
	rainHours: null,
	windSpeed: null,
	windMax: null,
	pressure: null,
	dayTemperatureInTarget: null,
	soilTemperature: null,
	soilTemperatureInTarget: null,
	soilMoisture: null,
	soilMoistureInTarget: null,
	moistureSwing: null,
	soilEc: null,
	soilPh: null,
	waterLevel: null,
	waterLevelMax: null,
	waterLevelMin: null,
	people: null,
	bicycles: null,
	motorcycles: null,
	cars: null,
	trucks: null,
	buses: null,
	trains: null
};
const EMPTY_DAY: Omit<SensorAnalyticsDayDto, 'date' | 'complete'> = {
	temperature: null,
	dayTemperature: null,
	nightTemperature: null,
	humidity: null,
	humidHours: null,
	co2: null,
	co2Night: null,
	light: null,
	illuminance: null,
	uvMax: null,
	rainHours: null,
	windSpeed: null,
	pressure: null,
	soilTemperature: null,
	soilMoisture: null,
	soilEc: null,
	soilPh: null,
	waterLevel: null,
	people: null,
	bicycles: null,
	motorcycles: null,
	cars: null,
	trucks: null,
	buses: null,
	trains: null
};
const EMPTY_HOUR = {
	airTemperature: null,
	soilTemperature: null,
	co2: null,
	waterLevel: null,
	people: null,
	cars: null
};

export const SUMMARY: SensorAnalyticsSummaryDto = {
	...EMPTY_SUMMARY,
	dayTemperature: 21.4,
	nightTemperature: 12.5,
	dayNightDifference: 8.9,
	humidity: 87.4,
	humidHours: 11.9,
	co2: null,
	light: 10.8,
	dayTemperatureInTarget: 0.26,
	soilTemperature: 17.9,
	soilTemperatureInTarget: 0.95,
	soilMoisture: 58.5,
	soilMoistureInTarget: null,
	moistureSwing: 0.5,
	soilEc: 0.04,
	soilPh: null
};

export function day(
	date: string,
	values: Partial<SensorAnalyticsDayDto> = {}
): SensorAnalyticsDayDto {
	return {
		...EMPTY_DAY,
		date,
		complete: true,
		dayTemperature: 21,
		nightTemperature: 12,
		humidHours: 9,
		light: 11,
		soilTemperature: 18,
		soilMoisture: 58,
		soilEc: 0.04,
		soilPh: null,
		...values
	};
}

export function report(overrides: Partial<SensorAnalyticsDto> = {}): SensorAnalyticsDto {
	const from = overrides.from ?? '2026-11-21';
	return {
		devEui: 'DEV-1',
		name: 'Soil 1',
		locationName: 'House 1',
		from,
		to: addDays(from, 2),
		timezone: 'Asia/Tokyo',
		crop: { id: 2, nameEn: 'Cherry tomato', nameJa: 'ミニトマト' },
		coverage: 0.99,
		gapDays: 0,
		targets: {
			dayTemperature: { min: 25, max: 30 },
			nightTemperature: { min: 12, max: 16 },
			light: { min: 20, max: null },
			soilTemperature: { min: 15, max: 20 },
			soilMoisture: null,
			soilPh: null
		},
		summary: SUMMARY,
		daily: [day(from), day(addDays(from, 1)), day(addDays(from, 2))],
		hourly: Array.from({ length: 24 }, (_, hour) => ({
			...EMPTY_HOUR,
			hour,
			airTemperature: 12 + hour / 4,
			soilTemperature: 18
		})),
		...overrides
	};
}

/** The same sensor before that: warmer nights, less light, a day missing. */
export const EARLIER = report({
	from: '2026-11-18',
	to: '2026-11-20',
	coverage: 0.78,
	gapDays: 1,
	summary: {
		...SUMMARY,
		nightTemperature: 14.6,
		dayNightDifference: 6.5,
		co2: 601,
		light: 9,
		soilTemperatureInTarget: 0.67,
		soilMoisture: 57.6,
		moistureSwing: 8.9,
		soilEc: 0.24
	}
});

const NO_AIR = {
	dayTemperature: null,
	nightTemperature: null,
	humidHours: null,
	light: null
};

/** A sensor with only a soil probe. */
export function soilOnlyReport(overrides: Partial<SensorAnalyticsDto> = {}): SensorAnalyticsDto {
	const base = report(overrides);
	return {
		...base,
		summary: {
			...base.summary,
			...NO_AIR,
			dayNightDifference: null,
			humidity: null,
			dayTemperatureInTarget: null
		},
		daily: base.daily.map((each) => ({ ...each, ...NO_AIR })),
		hourly: base.hourly.map((hour) => ({ ...hour, airTemperature: null }))
	};
}

/** A sensor of another kind: only what is given was measured, the same every day. */
export function reportOf(
	summary: Partial<SensorAnalyticsSummaryDto>,
	hour: Partial<Omit<SensorAnalyticsHourDto, 'hour'>> = {},
	overrides: Partial<SensorAnalyticsDto> = {}
): SensorAnalyticsDto {
	const base = report({ crop: null, ...overrides });
	const known = Object.fromEntries(
		Object.entries(summary).filter(([key]) => key in EMPTY_DAY)
	) as Partial<SensorAnalyticsDayDto>;
	return {
		...base,
		summary: { ...EMPTY_SUMMARY, ...summary },
		daily: base.daily.map(({ date, complete }) => ({ ...EMPTY_DAY, ...known, date, complete })),
		hourly: base.hourly.map((each) => ({ ...EMPTY_HOUR, ...hour, hour: each.hour }))
	};
}
