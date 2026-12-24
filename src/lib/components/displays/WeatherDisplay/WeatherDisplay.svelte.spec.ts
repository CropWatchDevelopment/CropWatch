import { flushSync } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PreferencesDto } from '#lib/api/api.dtos.ts';
import type { DeviceDisplayProps } from '#lib/interfaces/deviceDisplay.ts';
import { m } from '#lib/paraglide/messages.js';
import { createFakeFetch, jsonResponse } from '#lib/testing/http.ts';
import { renderWithServices } from '#lib/testing/render.ts';
import { formatReadingTime } from './weather-panels';
import WeatherDisplay from './WeatherDisplay.svelte';

// The row's note dialog posts to the device page's own action.
vi.mock('$app/forms', () => ({
	applyAction: vi.fn(),
	deserialize: (text: string) => JSON.parse(text)
}));

const NOON = new Date(2026, 11, 24, 12, 0).getTime();
const at = (hours: number) => new Date(NOON + hours * 3_600_000).toISOString();

const reading = (hours: number, values: Record<string, unknown> = {}) => ({
	id: 100 + hours,
	dev_eui: 'WS-1',
	created_at: at(hours),
	temperature_c: 12,
	humidity: 80,
	pressure: 1020,
	rainfall: '0',
	wind_speed: '0',
	wind_direction: '0',
	lux: '0',
	uv_index: '0',
	...values
});

/** Newest first, as the page passes them. */
const HISTORY = [
	reading(0, { temperature_c: 12.2, humidity: 94, pressure: 1022.7, rainfall: '0.907' }),
	reading(-1, { temperature_c: 13, rainfall: '2.116', wind_speed: '3.4', wind_direction: '315' }),
	reading(-2, { temperature_c: 15.6, lux: '11980', uv_index: '0.6' }),
	reading(-3, { temperature_c: 10.6, pressure: 1021.4 })
];

let view: ReturnType<typeof renderWithServices> | null = null;

function render(props: Partial<DeviceDisplayProps> = {}, preferences?: PreferencesDto) {
	view = renderWithServices(WeatherDisplay, {
		props: {
			devEui: 'WS-1',
			locationId: '8',
			locationName: 'Field',
			latestData: HISTORY[0],
			historicalData: HISTORY,
			loading: false,
			permissionLevel: 1,
			canWriteNotes: true,
			rangeLabel: 'Last 24',
			...props
		},
		app: { accessToken: 'jwt', preferences }
	});
}

const squash = (node: Element | null | undefined) =>
	node?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
const cards = () =>
	Object.fromEntries(
		[...document.querySelectorAll('.weather-kpi')].map((card) => [
			squash(card.querySelector('.weather-kpi__name')),
			[
				squash(card.querySelector('.weather-kpi__value')),
				squash(card.querySelector('.weather-kpi__note'))
			]
		])
	);
const panelValues = () =>
	[...document.querySelectorAll('.weather-panel__value')].map((value) => squash(value));
const shownTime = () => squash(document.querySelector('.weather-charts__shown strong'));
const slider = () => document.getElementById('weather-charts-time') as HTMLInputElement;
const tableRows = () => [...document.querySelectorAll('.cw-data-table tbody tr')];

function point(type: string, share: number, pointerType = 'mouse') {
	const plot = document.querySelector('.weather-panel__plot')!;
	const { left, width } = plot.getBoundingClientRect();
	plot.dispatchEvent(
		new PointerEvent(type, { bubbles: true, clientX: left + width * share, pointerType })
	);
	flushSync();
}

beforeEach(() => {
	document.body.style.width = '1200px';
});

afterEach(() => {
	view?.unmount();
	view = null;
	document.body.innerHTML = '';
	vi.unstubAllGlobals();
});

describe('weather station display', () => {
	it('shows every measure of the newest reading, with one more fact each', () => {
		render();

		expect(cards()).toEqual({
			[m.sensor_temperature()]: [
				'12.2 °C',
				m.weather_station_low_high({ low: '10.6', high: '15.6' })
			],
			[m.sensor_humidity()]: ['94 %', m.weather_station_dew_point({ value: '11.3 °C' })],
			[m.weather_station_rain()]: [
				'0.9 mm/h',
				m.weather_station_peak_at({ value: '2.1 mm/h', time: '11:00' })
			],
			[m.weather_station_wind()]: [
				m.weather_station_calm(),
				m.weather_station_vane({ speed: '0.0 m/s', direction: 'N' })
			],
			[m.sensor_pressure()]: ['1,022.7 hPa', m.weather_station_pressure_up({ value: '1.3' })],
			[m.weather_station_light_uv()]: [
				'0 lx',
				m.weather_station_uv_peak({ uv: '0', peak: '11,980 lx' })
			]
		});
	});

	it('says where the wind comes from, and mutes the vane only when it is calm', () => {
		render({ latestData: HISTORY[1], historicalData: HISTORY.slice(1) });
		expect(cards()[m.weather_station_wind()]).toEqual([
			'3.4 m/s',
			m.weather_station_wind_from({ direction: 'NW', degrees: '315°' })
		]);
		expect(document.querySelector('.weather-kpi__vane--calm')).toBeNull();
		view?.unmount();

		render();
		expect(document.querySelector('.weather-kpi__vane--calm')).not.toBeNull();
	});

	it('tells a fall and a steady pressure apart, and a dry, dark period', () => {
		const pressure = (now: number) => {
			view?.unmount();
			render({ latestData: null, historicalData: [reading(0, { pressure: now }), reading(-3)] });
			return cards()[m.sensor_pressure()][1];
		};
		expect(pressure(1018.5)).toBe(m.weather_station_pressure_down({ value: '1.5' }));
		expect(pressure(1020.01)).toBe(m.weather_station_pressure_steady());
		expect(cards()[m.weather_station_rain()][1]).toBe(m.weather_station_no_rain());
		expect(cards()[m.weather_station_light_uv()][1]).toBe(m.weather_station_uv({ value: '0' }));
	});

	it('gives each measure its own chart, reading the newest values', () => {
		render();

		expect(squash(document.querySelector('.weather-charts__title'))).toBe('Last 24');
		expect(
			[...document.querySelectorAll('.weather-panel__name')].map((name) => squash(name))
		).toEqual([
			m.sensor_temperature(),
			m.sensor_humidity(),
			m.weather_station_rain(),
			m.weather_station_wind(),
			m.sensor_pressure(),
			m.sensor_lux()
		]);
		expect(panelValues()).toEqual([
			`12.2 °C ${m.weather_station_air()}`,
			`11.3 °C ${m.sensor_dew_point()}`,
			'94 %',
			'0.9 mm/h',
			`0.0 m/s ${m.weather_station_calm()}`,
			'1,022.7 hPa',
			`0 lx ${m.weather_station_uv({ value: '0' })}`
		]);
		// Dry hours have no bar.
		expect(document.querySelectorAll('.weather-panel__bar')).toHaveLength(2);
	});

	it('reads every chart at the time pointed at, and returns to the newest', () => {
		render();
		const latest = m.weather_station_latest({ time: formatReadingTime(NOON) });
		expect(shownTime()).toBe(latest);

		point('pointermove', 0.65);
		expect(shownTime()).toBe(formatReadingTime(NOON - 3_600_000));
		expect(panelValues()[3]).toBe('2.1 mm/h');
		expect(panelValues()[4]).toBe('3.4 m/s NW');
		expect(slider().value).toBe('2');

		point('pointerleave', 0.65);
		expect(shownTime()).toBe(latest);

		// A finger lifting off keeps the time it chose.
		point('pointerdown', 0, 'touch');
		point('pointerleave', 0, 'touch');
		expect(shownTime()).toBe(formatReadingTime(NOON - 3 * 3_600_000));
	});

	it('reads the charts with the slider too', () => {
		render();
		slider().value = '1';
		slider().dispatchEvent(new Event('input', { bubbles: true }));
		flushSync();

		expect(slider().getAttribute('aria-valuetext')).toBe(formatReadingTime(NOON - 2 * 3_600_000));
		expect(panelValues()[6]).toBe(`11,980 lx ${m.weather_station_uv({ value: '0.6' })}`);
	});

	it('leaves out what the station did not send', () => {
		const without = { pressure: null, wind_speed: null, uv_index: null };
		render({
			latestData: null,
			historicalData: [reading(0, without), reading(-1, without)]
		});

		expect(cards()[m.sensor_pressure()]).toEqual(['—', '']);
		expect(cards()[m.weather_station_wind()]).toEqual(['—', '']);
		expect(
			[...document.querySelectorAll('.weather-panel__name')].map((name) => squash(name))
		).not.toContain(m.sensor_pressure());
	});

	it("uses the user's units throughout", () => {
		render({}, {
			temperature_unit: 'fahrenheit',
			wind_speed_unit: 'km_h',
			time_format: '12h'
		} as PreferencesDto);

		expect(cards()[m.sensor_temperature()][0]).toBe('54.0 °F');
		point('pointermove', 0.65);
		expect(panelValues()[4]).toBe('12.2 km/h NW');
	});

	it('shows a first reading at once and says when the charts start', () => {
		render({ historicalData: [HISTORY[0]], latestData: HISTORY[0] });

		expect(cards()[m.sensor_temperature()]).toEqual(['12.2 °C', m.weather_station_single()]);
		expect(cards()[m.sensor_pressure()][1]).toBe(m.weather_station_pressure_wait());
		expect(document.querySelector('.weather-charts')).toBeNull();
		expect(document.body.textContent).toContain(m.weather_station_charts_wait_title());
		expect(document.body.textContent).toContain(m.weather_station_readings_one());
	});

	it('keeps the newest reading on the cards when the period is empty', () => {
		render({ historicalData: [] });
		expect(cards()[m.sensor_temperature()]).toEqual(['12.2 °C', '']);
		expect(document.body.textContent).toContain(m.weather_station_no_readings());
		expect(document.querySelector('.cw-data-table')).toBeNull();
		view?.unmount();

		render({ historicalData: [], latestData: null, loading: true });
		expect(cards()[m.sensor_temperature()][0]).toBe('—');
		expect(document.body.textContent).not.toContain(m.weather_station_no_readings());
	});

	it('lists every measure, newest first, with the alarms of each reading', async () => {
		render({
			historicalData: [
				reading(0, {
					alerts: [{ template_id: 1, rule_name: 'Too cold', triggered_at: at(0), reset_at: null }]
				}),
				...HISTORY.slice(1)
			]
		});
		await vi.waitFor(() => expect(tableRows()).toHaveLength(4));

		const cells = [...tableRows()[1].querySelectorAll('td')].map((cell) => squash(cell));
		expect(cells.slice(0, 10)).toEqual([
			formatReadingTime(NOON - 3_600_000),
			'13.0 °C',
			'9.6 °C',
			'80 %',
			'2.1 mm/h',
			'3.4 m/s',
			'NW 315°',
			'1,020.0 hPa',
			'0 lx',
			'0'
		]);
		expect(squash(tableRows()[0].querySelectorAll('td')[6])).toBe(m.weather_station_calm());
		expect(tableRows()[0].querySelector('.weather-alert-icon')?.getAttribute('aria-label')).toBe(
			m.display_alert_alt({ rules: 'Too cold' })
		);
		expect(tableRows()[1].querySelector('.weather-alert-icon')).toBeNull();
	});

	it('adds a note to a reading and shows it at once', async () => {
		const { fetch } = createFakeFetch(() => jsonResponse({ type: 'success', data: {} }));
		vi.stubGlobal('fetch', fetch);
		render();
		await vi.waitFor(() => expect(tableRows()).toHaveLength(4));
		const buttons = () => tableRows()[0].querySelectorAll(':scope button');
		const before = buttons().length;
		(buttons()[0] as HTMLButtonElement).click();
		flushSync();
		const dialog = document.querySelector('dialog[open]')!;
		const body = dialog.querySelector('textarea')!;
		body.value = 'Cleaned the gauge';
		body.dispatchEvent(new Event('input', { bubbles: true }));
		flushSync();
		(
			[...dialog.querySelectorAll('button')].find((button) =>
				button.textContent?.includes(m.display_save_note())
			) as HTMLButtonElement
		).click();

		await vi.waitFor(() => expect(buttons().length).toBeGreaterThan(before));
	});

	it('offers no notes to a reader who may not write them', async () => {
		render({ canWriteNotes: false });
		await vi.waitFor(() => expect(tableRows()).toHaveLength(4));
		expect(tableRows()[0].querySelector('button')).toBeNull();
	});
});
