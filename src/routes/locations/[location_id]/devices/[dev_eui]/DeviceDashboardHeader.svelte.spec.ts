import { flushSync } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PermissionLevel } from '#lib/constants/permissions.ts';
import { m } from '#lib/paraglide/messages.js';
import { createMockServices, type MockServices } from '#lib/testing/mock-services.ts';
import { renderWithServices } from '#lib/testing/render.ts';
import DeviceDashboardHeader from './DeviceDashboardHeader.svelte';
import { getRangeOptions, type RangeSelection } from './device-detail';

const { goto, page } = vi.hoisted(() => ({
	goto: vi.fn(),
	page: { url: new URL('http://localhost/locations/8/devices/DEV-1') }
}));
vi.mock('$app/navigation', () => ({ goto }));
vi.mock('$app/state', () => ({ page }));

let services: MockServices;
let view: ReturnType<typeof renderWithServices> | null = null;

function render(overrides: Record<string, unknown> = {}) {
	const onSelectRange = vi.fn();
	const onNoteDeleted = vi.fn();
	view = renderWithServices(DeviceDashboardHeader, {
		props: {
			activeRange: 'today' as RangeSelection | null,
			canWriteNotes: false,
			controlsDisabled: false,
			devEui: 'DEV-1',
			exportTimeZone: 'Asia/Tokyo',
			fetching: false,
			isTrafficDevice: false,
			lastUpdatedAt: null,
			locationId: '8',
			locationName: 'North field',
			onNoteDeleted,
			onSelectRange,
			permissionLevel: PermissionLevel.ADMIN,
			rangeOptions: getRangeOptions(),
			titleName: 'Soil probe',
			...overrides
		},
		services,
		app: { accessToken: 'jwt-token' }
	});
	return { ...view, onSelectRange, onNoteDeleted };
}

const byId = (id: string) => document.getElementById(id) as HTMLButtonElement | null;
const text = () => document.body.textContent ?? '';

beforeEach(() => {
	services = createMockServices();
	services.gateways.getDeviceGateways.mockResolvedValue([]);
	page.url = new URL('http://localhost/locations/8/devices/DEV-1');
});

afterEach(() => {
	view?.unmount();
	view = null;
	goto.mockReset();
	document.body.innerHTML = '';
});

describe('device dashboard header', () => {
	it('names the device and its location, and shows its DevEUI', () => {
		render();

		expect(text()).toContain(m.devices_dashboard_card_title({ devEui: 'Soil probe' }));
		expect(text()).toContain(m.devices_dashboard_card_subtitle({ locationName: 'North field' }));
		// In the reader's language (the specs run in Japanese), with a copy button.
		const devEuiLine = [...document.querySelectorAll('.device-header__meta p')].find((line) =>
			line.querySelector('.cw-copy')
		);
		expect(devEuiLine?.textContent).toContain(m.devices_dashboard_dev_eui({ devEui: 'DEV-1' }));
		expect(devEuiLine?.textContent).not.toContain('Dev-Eui');
	});

	it('leads to the compare page when there is one for the device', () => {
		render();
		expect(byId('device-header-compare-button')).toBeNull();
		view?.unmount();

		render({ compareHref: '/compare?dev_eui_a=DEV-1' });
		byId('device-header-compare-button')!.click();
		expect(goto).toHaveBeenCalledWith('/compare?dev_eui_a=DEV-1');
	});

	it('says when the device last reported', () => {
		render();
		const lastUpdated = () => document.querySelector('.device-header__meta p')?.textContent ?? '';
		expect(lastUpdated()).toContain(m.display_last_updated());
		expect(lastUpdated()).toContain(m.common_not_available());
		view?.unmount();

		render({ lastUpdatedAt: new Date(Date.now() - 5 * 60_000).toISOString() });
		expect(lastUpdated()).toContain(m.display_last_updated());
		expect(lastUpdated()).not.toContain(m.common_not_available());
	});

	it('offers the ranges, marks the active one and selects another', () => {
		const { onSelectRange } = render({ activeRange: 24 });

		for (const option of getRangeOptions()) {
			const button = byId(`device-header-range-${option.value}-button`);
			expect(button?.textContent).toContain(option.label);
			expect(button?.className).toContain(option.value === 24 ? 'primary' : 'secondary');
		}
		byId('device-header-range-72-button')?.click();

		expect(onSelectRange).toHaveBeenCalledWith(72);
	});

	it('gives a weather station its own heading, with its ranges as a list', async () => {
		const { onSelectRange } = render({
			activeRange: 24,
			weatherStation: true,
			model: 'S2120',
			compareHref: '/compare?dev_eui_a=DEV-1',
			lastUpdatedAt: new Date().toISOString()
		});

		expect(document.querySelector('h1')?.textContent).toBe('Soil probe');
		expect(document.querySelector('.cw-card')).toBeNull();
		expect(text()).toContain('S2120 · LoRaWAN');
		expect(text()).toContain(m.devices_dashboard_dev_eui({ devEui: 'DEV-1' }));
		// Every tool of the other devices is still there.
		for (const id of [
			'device-notes-review-open-button',
			'device-gateways-open-button',
			'device-header-compare-button',
			'device-header-settings-button'
		]) {
			expect(byId(id), id).not.toBeNull();
		}
		expect(byId('device-csv-export-open-button')?.textContent).toContain(
			m.devices_csv_export_action()
		);

		const range = byId('device-header-range')!;
		expect(range.textContent).toContain(m.devices_range_last_hours({ hours: '24' }));
		range.click();
		flushSync();
		const options = [...document.querySelectorAll<HTMLElement>('[role="option"]')];
		expect(options.map((option) => option.textContent?.trim())).toEqual(
			getRangeOptions().map(({ label }) => label)
		);
		options[2].click();
		await vi.waitFor(() => expect(onSelectRange).toHaveBeenLastCalledWith(48));
	});

	it('says whether a weather station still reports, once it has reported', () => {
		const status = () => document.querySelector('.station-header__status')?.textContent?.trim();
		const lastUpdatedAt = new Date().toISOString();
		render({ weatherStation: true, lastUpdatedAt });
		expect(status()).toBe(m.status_online());
		view?.unmount();

		render({ weatherStation: true, lastUpdatedAt, offline: true });
		expect(status()).toBe(m.status_offline());
		view?.unmount();

		render({ weatherStation: true, permissionLevel: PermissionLevel.USER, fetching: true });
		expect(status()).toBeUndefined();
		expect(text()).toContain(m.common_not_available());
		expect(text()).toContain(m.devices_loading_telemetry());
		expect(byId('device-csv-export-open-button')).toBeNull();
	});

	it('disables the ranges and tools while controls are disabled', () => {
		render({ controlsDisabled: true });

		expect(byId('device-header-range-today-button')?.disabled).toBe(true);
		expect(byId('device-notes-review-open-button')?.disabled).toBe(true);
		expect(byId('device-csv-export-open-button')?.disabled).toBe(true);
		expect(byId('device-gateways-open-button')?.disabled).toBe(true);
	});

	it('has no ranges for traffic devices, which export a month instead', () => {
		render({ isTrafficDevice: true });

		expect(document.querySelector('[id^="device-header-range-"]')).toBeNull();
		expect(byId('device-csv-traffic-export-open-button')).not.toBeNull();
		expect(byId('device-csv-export-open-button')).not.toBeNull();
	});

	it("offers deleting notes only with the API's can_write_notes, and reports a delete", async () => {
		services.airNotes.getAllAirNotesForMonth.mockResolvedValue({
			data: [{ id: 5, created_at: new Date().toISOString(), title: 'Pump', note: 'Checked' }]
		});
		services.airNotes.deleteAirNote.mockResolvedValue(null);
		const openNotes = async () => {
			byId('device-notes-review-open-button')?.click();
			flushSync();
			await vi.waitFor(() => expect(text()).toContain('Checked'));
		};

		render();
		await openNotes();
		expect(byId('device-notes-review-row-5-delete-button')).toBeNull();
		view?.unmount();

		const { onNoteDeleted } = render({ canWriteNotes: true });
		await openNotes();
		byId('device-notes-review-row-5-delete-button')?.click();
		flushSync();
		byId('device-notes-review-row-5-delete-confirm-button')?.click();

		await vi.waitFor(() => expect(onNoteDeleted).toHaveBeenCalledOnce());
		expect(services.airNotes.deleteAirNote).toHaveBeenCalledWith(5);
	});

	it('shows the notes and exports to managers, and the settings to admins only', () => {
		render({ permissionLevel: PermissionLevel.MANAGER });
		expect(byId('device-notes-review-open-button')).not.toBeNull();
		expect(byId('device-csv-export-open-button')).not.toBeNull();
		expect(byId('device-csv-traffic-export-open-button')).toBeNull();
		expect(byId('device-header-settings-button')).toBeNull();
		expect(byId('device-gateways-open-button')).not.toBeNull();
		view?.unmount();

		render({ permissionLevel: PermissionLevel.USER });
		expect(byId('device-notes-review-open-button')).toBeNull();
		expect(byId('device-csv-export-open-button')).toBeNull();
		expect(byId('device-header-settings-button')).toBeNull();
		expect(byId('device-gateways-open-button')).not.toBeNull();
		view?.unmount();

		// A User the API lets write notes gets the notes history, where they can delete; no exports.
		render({ permissionLevel: PermissionLevel.USER, canWriteNotes: true });
		expect(byId('device-notes-review-open-button')).not.toBeNull();
		expect(byId('device-csv-export-open-button')).toBeNull();
	});

	it("opens the device's settings", () => {
		render();

		expect(byId('device-header-settings-button')?.textContent).toContain(m.nav_settings());
		byId('device-header-settings-button')?.click();

		expect(goto).toHaveBeenCalledWith('/locations/8/devices/DEV-1/settings');
	});

	it('cannot open the settings without a location or device', () => {
		render({ locationId: '' });
		expect(byId('device-header-settings-button')?.disabled).toBe(true);
		expect(byId('device-header-back-button')?.disabled).toBe(true);
		view?.unmount();

		render({ devEui: '' });
		expect(byId('device-header-settings-button')?.disabled).toBe(true);
	});

	it('goes back to the location, or to where the user came from', () => {
		render();
		byId('device-header-back-button')?.click();
		expect(goto).toHaveBeenLastCalledWith('/locations/8');

		page.url = new URL('http://localhost/locations/8/devices/DEV-1?backTo=/&filter=Greenhouse');
		byId('device-header-back-button')?.click();
		expect(goto).toHaveBeenLastCalledWith('/?locationGroup=Greenhouse');
	});

	it('shows that readings are loading', () => {
		render({ fetching: true });

		expect(text()).toContain(m.devices_loading_telemetry());
		expect(document.querySelector('.device-header__status .cw-spinner')).not.toBeNull();
	});
});
