import { flushSync } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PreferencesDto } from '#lib/api/api.dtos.ts';
import { m } from '#lib/paraglide/messages.js';
import { chooseOption, dropdown } from '#lib/testing/dropdown.ts';
import { fieldError } from '#lib/testing/field.ts';
import { createMockServices, type MockServices } from '#lib/testing/mock-services.ts';
import { renderWithServices } from '#lib/testing/render.ts';
import { EARLIER, report, soilOnlyReport } from '#lib/testing/sensor-analytics.ts';
import type { CompareSensor } from './+page.server';
import ComparePage from './+page.svelte';

const { goto, printElement, state } = vi.hoisted(() => ({
	goto: vi.fn(),
	printElement: vi.fn(),
	state: { url: new URL('http://localhost/compare') }
}));
vi.mock('$app/navigation', () => ({ goto }));
vi.mock('$app/state', () => ({ page: state }));
vi.mock('#lib/utils/print-element.ts', () => ({ printElement }));

const SENSORS: CompareSensor[] = [
	{ devEui: 'DEV-10', name: 'Soil 10', locationId: null, locationName: null, kind: 'soil' },
	{ devEui: 'DEV-2', name: 'Soil 2', locationId: 2, locationName: 'House 2', kind: 'soil' },
	{ devEui: 'DEV-1', name: 'Soil 1', locationId: 1, locationName: 'House 1', kind: 'soil' },
	{ devEui: 'CO2-1', name: 'Z CO2 1', locationId: null, locationName: null, kind: 'co2' },
	{ devEui: 'CO2-2', name: 'Z CO2 2', locationId: null, locationName: null, kind: 'co2' },
	{ devEui: 'WATER', name: 'Z Water', locationId: null, locationName: null, kind: 'water' }
];
const DATES = 'from_a=2026-11-21&to_a=2026-11-23';

let services: MockServices;
let view: ReturnType<typeof renderWithServices> | null = null;

function render(query = DATES, { sensors = SENSORS, failed = false } = {}) {
	state.url = new URL(`http://localhost/compare?${query}`);
	view = renderWithServices(ComparePage, {
		props: { data: { sensors, failed } as never, params: {}, form: null } as never,
		services,
		app: { preferences: { timezone: 'Asia/Tokyo' } as PreferencesDto }
	});
	return view.target;
}

const text = () => document.body.textContent ?? '';
const byId = (id: string) => document.getElementById(id) as HTMLButtonElement;
const press = (id: string) => {
	byId(id).click();
	flushSync();
};
const choose = (id: string, label: string) => {
	const button = [...byId(id).querySelectorAll('button')].find(
		(each) => each.textContent?.trim() === label
	)!;
	button.click();
	flushSync();
};
const shown = () => vi.waitFor(() => expect(text()).toContain(m.compare_side_by_side()));
/** The query of the last navigation. */
const query = () =>
	Object.fromEntries(new URL(String(goto.mock.lastCall?.[0]), 'http://localhost').searchParams);

beforeEach(() => {
	services = createMockServices();
	services.sensorAnalytics.getAnalytics.mockImplementation(async ({ devEui, from }) =>
		devEui === 'DEV-1' && from !== '2026-11-21'
			? EARLIER
			: report({ devEui, from, name: `Soil ${devEui.slice(4)}` })
	);
	goto.mockReset();
	printElement.mockReset().mockResolvedValue(undefined);
});

afterEach(() => {
	view?.unmount();
	view = null;
	document.body.innerHTML = '';
});

describe('compare page', () => {
	it('compares a sensor with its previous period', async () => {
		render();
		await shown();

		expect(services.sensorAnalytics.getAnalytics.mock.calls.map(([each]) => each)).toEqual([
			{ devEui: 'DEV-1', from: '2026-11-21', to: '2026-11-23', timezone: 'Asia/Tokyo' },
			{ devEui: 'DEV-1', from: '2026-11-18', to: '2026-11-20', timezone: 'Asia/Tokyo' }
		]);
		expect(text()).toContain('ミニトマト');
		expect(text()).toContain(m.compare_gaps_text());
		expect(byId('compare-back-button')).toBeNull();
		expect(byId('compare-sensor-b').disabled).toBe(true);
		expect(dropdown('compare-sensor-a').options()).toEqual([
			'Soil 1',
			'Soil 2',
			'Soil 10',
			'Z CO2 1',
			'Z CO2 2',
			'Z Water'
		]);
	});

	it('shows the largest changes first and the others on request', async () => {
		render();
		await shown();
		const rows = () => document.querySelector('.cw-compare')!.querySelectorAll('tbody tr').length;

		expect(rows()).toBe(5);
		press('compare-more-button');
		expect(rows()).toBe(6);
		press('compare-more-button');
		expect(rows()).toBe(5);
	});

	it('opens the table of every day', async () => {
		render();
		await shown();
		expect(document.querySelector('.daily')).toBeNull();
		press('compare-table-button');
		expect(document.querySelectorAll('.daily tbody tr')).toHaveLength(3);
		press('compare-table-button');
		expect(document.querySelector('.daily')).toBeNull();
	});

	it('changes the sensor, for both sides when it compares periods', async () => {
		render();
		await shown();
		chooseOption('compare-sensor-a', 'Soil 2');
		expect(query()).toEqual({ dev_eui_a: 'DEV-2', from_a: '2026-11-21', to_a: '2026-11-23' });
		expect(goto).toHaveBeenCalledWith(expect.anything(), { replace: true, reset: false });
	});

	it('switches to two sensors and back', async () => {
		render();
		await shown();
		choose('compare-mode', m.compare_mode_sensors());
		expect(query()).toMatchObject({ dev_eui_a: 'DEV-1', dev_eui_b: 'DEV-2' });

		view?.unmount();
		render(`dev_eui_a=DEV-1&dev_eui_b=DEV-2&${DATES}&backTo=/locations/8`);
		await shown();
		expect(byId('compare-dates-b').disabled).toBe(true);
		expect(dropdown('compare-sensor-b').options()).toEqual(['Soil 2', 'Soil 10']);
		press('compare-table-button');
		expect(document.querySelectorAll('.daily tbody tr:first-child th')).toHaveLength(1);

		chooseOption('compare-sensor-b', 'Soil 10');
		expect(query()).toMatchObject({ dev_eui_b: 'DEV-10', backTo: '/locations/8' });
		chooseOption('compare-sensor-a', 'Soil 10');
		expect(query()).toMatchObject({ dev_eui_a: 'DEV-10', dev_eui_b: 'DEV-2' });
		// The second sensor cannot be the first one too.
		chooseOption('compare-sensor-a', 'Soil 2');
		expect(query()).toMatchObject({ dev_eui_a: 'DEV-2', dev_eui_b: 'DEV-1' });
		choose('compare-mode', m.compare_mode_periods());
		expect(query()).not.toHaveProperty('dev_eui_b');

		press('compare-back-button');
		expect(goto).toHaveBeenLastCalledWith('/locations/8');
	});

	it('groups the sensors by location', async () => {
		render();
		await shown();
		byId('compare-sensor-a').click();
		flushSync();
		const groups = [...document.querySelectorAll('.cw-dropdown [role="group"]')];
		expect(
			groups.map((group) =>
				[...group.querySelectorAll('li')].map((item) => item.textContent?.trim())
			)
		).toEqual([
			['House 1', 'Soil 1'],
			['House 2', 'Soil 2']
		]);
	});

	it('only compares sensors of the same kind', async () => {
		render(`dev_eui_a=DEV-1&dev_eui_b=DEV-2&${DATES}`);
		await shown();
		chooseOption('compare-sensor-a', 'Z CO2 1');
		expect(query()).toMatchObject({ dev_eui_a: 'CO2-1', dev_eui_b: 'CO2-2' });
		// There is no second water sensor: two periods of this one.
		chooseOption('compare-sensor-a', 'Z Water');
		expect(query()).toEqual({ dev_eui_a: 'WATER', from_a: '2026-11-21', to_a: '2026-11-23' });

		view?.unmount();
		render(`dev_eui_a=WATER&${DATES}`);
		await shown();
		const mode = [...byId('compare-mode').querySelectorAll('button')];
		expect(mode.map((button) => button.disabled)).toEqual([false, true]);
	});

	/** Picks a start and an end in the open calendar, by day of the month. */
	function pick(id: string, start: number, end: number) {
		const root = byId(id).closest('.cw-date-picker')!;
		if (byId(id).getAttribute('aria-expanded') !== 'true') press(id);
		for (const number of [start, end]) {
			const cell = [...root.querySelectorAll<HTMLButtonElement>('button')].find(
				(each) => each.textContent?.trim() === String(number) && !each.disabled
			)!;
			cell.click();
			flushSync();
		}
		const set = [...root.querySelectorAll<HTMLButtonElement>('button')].find(
			(each) => each.textContent?.trim() === m.cwui_dtr_set()
		);
		set?.click();
		flushSync();
	}

	it('moves the previous period along with new dates', async () => {
		render();
		await shown();
		pick('compare-dates-a', 10, 16);
		expect(query()).toEqual({ dev_eui_a: 'DEV-1', from_a: '2026-11-10', to_a: '2026-11-16' });
	});

	it('takes other dates for the second period, and goes back to the previous one', async () => {
		render();
		await shown();
		choose('compare-second-period', m.compare_custom());
		await vi.waitFor(() =>
			expect(byId('compare-dates-b').getAttribute('aria-expanded')).toBe('true')
		);
		pick('compare-dates-b', 2, 4);
		expect(query()).toMatchObject({ from_b: '2026-11-02', to_b: '2026-11-04' });

		view?.unmount();
		render(`${DATES}&from_b=2026-11-02&to_b=2026-11-04`);
		await shown();
		pick('compare-dates-a', 10, 16);
		expect(query()).toMatchObject({ from_a: '2026-11-10', from_b: '2026-11-02' });
		choose('compare-second-period', m.compare_previous_period());
		expect(query()).not.toHaveProperty('from_b');
	});

	it('gives both sensors the same new dates', async () => {
		render(`dev_eui_a=DEV-1&dev_eui_b=DEV-2&${DATES}`);
		await shown();
		pick('compare-dates-a', 10, 16);
		expect(query()).toMatchObject({ dev_eui_b: 'DEV-2', from_a: '2026-11-10' });
	});

	it('refuses more than 31 days', async () => {
		render('from_a=2026-10-01&to_a=2026-10-31');
		await shown();
		const root = byId('compare-dates-a').closest('.cw-date-picker')!;
		press('compare-dates-a');
		const day = (label: string) =>
			[...root.querySelectorAll<HTMLButtonElement>('button')].find(
				(each) => each.textContent?.trim() === label && !each.disabled
			)!;
		day('1').click();
		flushSync();
		root.querySelector<HTMLButtonElement>(`[aria-label="${m.cwui_dtr_next()}"]`)!.click();
		flushSync();
		day('20').click();
		flushSync();
		[...root.querySelectorAll<HTMLButtonElement>('button')]
			.find((each) => each.textContent?.trim() === m.cwui_dtr_set())
			?.click();
		flushSync();

		expect(goto).not.toHaveBeenCalled();
		expect(fieldError(byId('compare-dates-a'))).toBe(m.compare_too_long({ count: 31 }));
	});

	it('says when nothing changed, days are missing or only soil is measured', async () => {
		services.sensorAnalytics.getAnalytics.mockResolvedValue(soilOnlyReport({ gapDays: 3 }));
		render();
		await shown();
		expect(text()).toContain(m.compare_no_changes());
		expect(text()).toContain(m.compare_no_data_text());
		expect(text()).toContain(m.compare_soil_only());
		expect(text()).toContain(m.compare_soil_by_hour({ unit: '°C' }));
	});

	it('offers another try when the readings do not load', async () => {
		services.sensorAnalytics.getAnalytics.mockRejectedValue(new Error('down'));
		render();
		await vi.waitFor(() => expect(byId('compare-retry-button')).not.toBeNull());
		expect(byId('compare-print-button').disabled).toBe(true);

		services.sensorAnalytics.getAnalytics.mockResolvedValue(report());
		press('compare-retry-button');
		await shown();
		expect(byId('compare-retry-button')).toBeNull();
	});

	it('prints everything, with the table and without buttons', async () => {
		let paper = '';
		let buttons = -1;
		printElement.mockImplementation(async (sheet: HTMLElement) => {
			paper = sheet.textContent ?? '';
			buttons = sheet.querySelectorAll('button').length;
		});
		render();
		await shown();
		press('compare-print-button');
		await vi.waitFor(() => expect(printElement).toHaveBeenCalledOnce());

		expect(paper).toContain('Soil 1');
		expect(paper).toContain(m.compare_daily_values());
		expect(paper).not.toContain(m.compare_air_by_hour({ unit: '°C' }));
		expect(buttons).toBe(0);
		await vi.waitFor(() => expect(document.querySelector('.sheet')).toBeNull());
	});

	it('explains an account without sensors, and a failed list', () => {
		render('', { sensors: [] });
		expect(text()).toContain(m.compare_no_sensors());
		view?.unmount();
		render('', { sensors: [], failed: true });
		expect(text()).toContain(m.compare_load_failed());
	});
});
