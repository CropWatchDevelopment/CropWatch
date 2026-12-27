import type {
	SoilAnalyticsDayDto,
	SoilAnalyticsDto,
	SoilAnalyticsSummaryDto
} from '#lib/api/v2/dtos.ts';
import { addDays } from '../../routes/compare/compare-params.ts';

/** Test data for the compare page's specs. */
export const SUMMARY: SoilAnalyticsSummaryDto = {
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

export function day(date: string, values: Partial<SoilAnalyticsDayDto> = {}): SoilAnalyticsDayDto {
	return {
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

export function report(overrides: Partial<SoilAnalyticsDto> = {}): SoilAnalyticsDto {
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
export function soilOnlyReport(overrides: Partial<SoilAnalyticsDto> = {}): SoilAnalyticsDto {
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
