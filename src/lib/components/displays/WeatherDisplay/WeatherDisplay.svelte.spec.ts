import { flushSync } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import type { PreferencesDto } from '#lib/api/api.dtos.ts';
import type { DeviceDisplayProps } from '#lib/interfaces/deviceDisplay.ts';
import { m } from '#lib/paraglide/messages.js';
import { createFakeFetch, jsonResponse } from '#lib/testing/http.ts';
import { renderWithServices } from '#lib/testing/render.ts';
import { directionName, formatReadingTime } from './weather-panels';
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
const byId = (id: string) => document.getElementById(id) as HTMLButtonElement | null;
/** What each measure's card shows, by its name. */
const cards = () =>
	Object.fromEntries(
		[...document.querySelectorAll('.weather-hero, .weather-tile')].map((card) => [
			squash(card.querySelector('.weather-hero__name, .weather-tile__name')),
			squash(card.querySelector('.weather-hero__value, .weather-tile__value'))
		])
	);
const figures = (root: ParentNode = document) =>
	[...root.querySelectorAll('.weather-wind dl > div')].map((figure) => [
		squash(figure.querySelector('dt')),
		squash(figure.querySelector('dd'))
	]);
const tableRows = () => [...document.querySelectorAll('.weather-table tbody tr')];
const dialog = () => document.querySelector('dialog[open]');
const legend = (root: ParentNode = document) => squash(root.querySelector('.weather-plot'));
const slider = () => document.getElementById('weather-detail-time') as HTMLInputElement;

function click(id: string) {
	byId(id)!.click();
	flushSync();
}

beforeEach(async () => {
	await page.viewport(1200, 900);
	document.body.style.width = '1200px';
});

afterEach(() => {
	view?.unmount();
	view = null;
	document.body.innerHTML = '';
	vi.unstubAllGlobals();
});

describe('weather station display', () => {
	it('shows every measure of the newest reading', () => {
		render();

		expect(cards()).toEqual({
			[m.weather_station_air_temperature()]: '12.2°C',
			[m.sensor_humidity()]: '94%',
			[m.weather_station_wind_speed()]: m.weather_station_calm(),
			[m.weather_station_rain_rate()]: '0.9mm/h',
			[m.weather_station_air_pressure()]: '1,022.7hPa',
			[m.weather_station_light()]: '0lx',
			[m.sensor_uv_index()]: '0'
		});
		expect(squash(document.querySelector('.weather-hero__high'))).toContain('15.6 °C');
		expect(squash(document.querySelector('.weather-hero__low'))).toContain('10.6 °C');
		expect(squash(document.querySelector('.weather-hero__dew'))).toContain('11.3 °C');
	});

	it('draws a sparkline per measure: bars for rain, lines for the others', () => {
		render();
		const spark = (field: string) => byId(`weather-station-${field}-button`)!;

		expect(spark('rainfall').querySelectorAll('rect')).toHaveLength(4);
		expect(spark('rainfall').querySelector('path.weather-sparkline__line')).toBeNull();
		expect(spark('humidity').querySelector('path.weather-sparkline__line')).not.toBeNull();
	});

	it('says where the wind comes from, and where the vane points when it is calm', () => {
		render({ latestData: HISTORY[1], historicalData: HISTORY.slice(1) });
		expect(figures()).toEqual([
			[m.weather_station_wind_from_label(), `${directionName(315)} 315°`],
			[m.weather_station_average_speed(), '1.1 m/s'],
			[m.weather_station_max_speed(), '3.4 m/s']
		]);
		view?.unmount();

		render();
		// The station sends a direction without wind too: the dial must not be empty.
		expect(figures()[0]).toEqual([m.weather_station_wind_direction(), `${directionName(0)} 0°`]);
		expect(document.querySelector('.cw-wind-compass__arrow')).not.toBeNull();
	});

	it('charts the group of measures chosen', () => {
		render();
		expect(legend()).toContain(`${m.sensor_humidity()} (%)`);

		const groups = [
			...document.querySelectorAll<HTMLButtonElement>('.weather-trends__measures button')
		];
		expect(groups.map((group) => squash(group))).toEqual([
			m.weather_station_group_air(),
			m.weather_station_wind(),
			m.weather_station_rain(),
			m.sensor_pressure(),
			m.weather_station_group_light()
		]);
		groups[4].click();
		flushSync();
		expect(legend()).toContain(`${m.weather_station_light()} (klx)`);
		expect(legend()).not.toContain(m.sensor_humidity());

		click('weather-station-expand-button');
		expect(dialog()?.textContent).toContain(m.weather_station_light_title());
	});

	it('opens the details of a measure, with one more fact about it', () => {
		render();
		click('weather-station-rainfall-button');

		expect(squash(dialog())).toContain(m.weather_station_rain_rate());
		expect(squash(dialog())).toContain(
			m.weather_station_peak_at({ value: '2.1 mm/h', time: '11:00' })
		);
		// An intensity: the page must not let it pass for an amount.
		expect(squash(dialog())).toContain(m.weather_station_rain_note());
		expect(squash(dialog())).toContain(m.weather_station_readings_other({ count: 4 }));
		expect(slider()).toBeNull();
	});

	it('reads the wind at any time of the period', () => {
		render();
		click('weather-station-wind_speed-button');
		const wind = () => figures(dialog()!).map(([, value]) => value);
		expect(squash(dialog())).toContain(m.weather_station_wind_title());
		expect(wind()).toEqual([`${directionName(0)} 0°`, '0.0 m/s', '—']);
		expect(byId('weather-detail-latest-button')!.disabled).toBe(true);

		slider().value = '2';
		slider().dispatchEvent(new Event('input', { bubbles: true }));
		flushSync();
		expect(slider().getAttribute('aria-valuetext')).toBe(formatReadingTime(NOON - 3_600_000));
		// From the north-west, so towards the south-east.
		expect(wind()).toEqual([`${directionName(315)} 315°`, '3.4 m/s', directionName(135)]);

		click('weather-detail-latest-button');
		expect(slider().value).toBe('3');
		slider().value = '3';
		slider().dispatchEvent(new Event('input', { bubbles: true }));
		flushSync();
		expect(wind()[0]).toBe(`${directionName(0)} 0°`);
	});

	it('leaves out what the station did not send', () => {
		const without = { pressure: null, wind_speed: null, wind_direction: null, uv_index: null };
		render({ latestData: null, historicalData: [reading(0, without), reading(-1, without)] });

		expect(cards()[m.weather_station_air_pressure()]).toBe('—');
		expect(cards()[m.weather_station_wind_speed()]).toBe('—');
		expect(figures().map(([, value]) => value)).toEqual(['—', '—', '—']);
		expect(document.querySelector('.cw-wind-compass__arrow')).toBeNull();
		click('weather-station-pressure-button');
		expect(squash(dialog())).toContain(m.weather_station_no_readings());
	});

	it("uses the user's units throughout", () => {
		render({}, {
			temperature_unit: 'fahrenheit',
			wind_speed_unit: 'km_h',
			time_format: '12h'
		} as PreferencesDto);

		expect(cards()[m.weather_station_air_temperature()]).toBe('54.0°F');
		expect(figures()[2][1]).toBe('12.2 km/h');
		expect(legend()).toContain('(°F)');
	});

	it('shows a first reading at once and says when the charts start', () => {
		render({ historicalData: [HISTORY[0]], latestData: HISTORY[0] });

		expect(cards()[m.weather_station_air_temperature()]).toBe('12.2°C');
		expect(byId('weather-station-humidity-button')!.disabled).toBe(true);
		expect(document.querySelector('.weather-trends')).toBeNull();
		expect(document.body.textContent).toContain(m.weather_station_charts_wait_title());
		expect(document.body.textContent).toContain(m.weather_station_readings_one());
	});

	it('keeps the newest reading on the cards when the period is empty, and mutes an old one', () => {
		render({ historicalData: [], offline: true });
		expect(cards()[m.weather_station_air_temperature()]).toBe('12.2°C');
		expect(document.querySelector('.weather-summary--offline')).not.toBeNull();
		expect(document.body.textContent).toContain(m.weather_station_no_readings());
		expect(document.querySelector('.cw-data-table')).toBeNull();
		view?.unmount();

		render({ historicalData: [], latestData: null, loading: true });
		expect(cards()[m.weather_station_air_temperature()]).toBe('—');
		expect(document.querySelector('.weather-summary--offline')).toBeNull();
		expect(document.body.textContent).not.toContain(m.weather_station_no_readings());
	});

	it('lists the newest readings first, and all of them on request', async () => {
		render({ historicalData: Array.from({ length: 8 }, (_, index) => reading(-index)) });
		await vi.waitFor(() => expect(tableRows()).toHaveLength(5));
		expect(squash(tableRows()[0].querySelector('td'))).toBe(formatReadingTime(NOON));
		expect(document.querySelector('.weather-table .cw-data-table__toolbar input')).toBeNull();

		click('weather-station-view-all-button');
		await vi.waitFor(() => expect(tableRows()).toHaveLength(8));
		const search = document.querySelector<HTMLInputElement>(
			'.weather-table .cw-data-table__toolbar input'
		)!;
		search.value = formatReadingTime(NOON - 7 * 3_600_000);
		search.dispatchEvent(new Event('input', { bubbles: true }));
		await vi.waitFor(() => expect(tableRows()).toHaveLength(1));

		click('weather-station-view-all-button');
		await vi.waitFor(() => expect(tableRows()).toHaveLength(5));
	});

	it('starts with two readings on a phone', async () => {
		await page.viewport(390, 800);
		render();
		await vi.waitFor(() => expect(tableRows()).toHaveLength(2));
	});

	it('opens a reading from its row', async () => {
		render();
		await vi.waitFor(() => expect(tableRows()).toHaveLength(4));
		(tableRows()[1] as HTMLElement).click();
		flushSync();

		expect(squash(dialog())).toContain(formatReadingTime(NOON - 3_600_000));
		expect(squash(dialog())).toContain('2.1 mm/h');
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
			`${directionName(315)} 315°`,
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
		// The button is on a row that opens its reading: only the note's dialog may open.
		expect(document.querySelectorAll('dialog[open]')).toHaveLength(1);
		const body = dialog()!.querySelector('textarea')!;
		body.value = 'Cleaned the gauge';
		body.dispatchEvent(new Event('input', { bubbles: true }));
		flushSync();
		(
			[...dialog()!.querySelectorAll('button')].find((button) =>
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
