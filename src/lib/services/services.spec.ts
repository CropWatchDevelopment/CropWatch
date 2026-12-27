import { afterEach, describe, expect, it, vi } from 'vitest';
import { getLocale } from '#lib/paraglide/runtime.js';
import { createServerServices } from '#lib/server/services.ts';
import {
	createFakeFetch,
	jsonResponse,
	testPublicConfig,
	TEST_API_BASE_URL
} from '#lib/testing/http.ts';
import { createMockServices } from '#lib/testing/mock-services.ts';
import { createAppServices } from './app-services';
import { createClientServices } from './client';

// The API sorts names in the UI language, so both composition roots send it.
vi.mock('#lib/paraglide/runtime.js', async (importOriginal) => {
	const runtime = await importOriginal<typeof import('#lib/paraglide/runtime.js')>();
	return { ...runtime, getLocale: vi.fn(runtime.getLocale) };
});

afterEach(() => {
	vi.unstubAllGlobals();
	vi.mocked(getLocale).mockReset();
});

describe('createServerServices', () => {
	it("sends every request through the request's fetch, as the current session", async () => {
		const fake = createFakeFetch(() => jsonResponse({ online: 1, offline: 2 }));
		let session: string | null = 'jwt-1';
		const services = createServerServices({
			fetch: fake.fetch,
			authToken: () => session,
			config: testPublicConfig()
		});

		await services.devices.getDeviceStatuses();
		session = null;
		await services.devices.getDeviceStatuses();

		expect(fake.requests.map((r) => [r.url, r.headers.get('authorization')])).toEqual([
			[`${TEST_API_BASE_URL}/devices/status`, 'Bearer jwt-1'],
			[`${TEST_API_BASE_URL}/devices/status`, null]
		]);
	});

	it("sends the request's UI language as Accept-Language", async () => {
		const fake = createFakeFetch(() => jsonResponse([]));
		const services = createServerServices({
			fetch: fake.fetch,
			authToken: () => 'jwt',
			config: testPublicConfig()
		});

		vi.mocked(getLocale).mockReturnValue('en');
		await services.locations.getLocationGroups();

		expect(fake.onlyRequest().headers.get('accept-language')).toBe('en');
	});

	it('calls the v2 API for new endpoints, with the same session', async () => {
		const fake = createFakeFetch(() => jsonResponse({}));
		const services = createServerServices({
			fetch: fake.fetch,
			authToken: () => 'jwt-1',
			config: testPublicConfig({ apiV2BaseUrl: `${TEST_API_BASE_URL}/v2` })
		});

		await services.sensorAnalytics.getAnalytics({
			devEui: 'DEV-1',
			from: '2026-11-21',
			to: '2026-12-04',
			timezone: 'Asia/Tokyo'
		});

		const request = fake.onlyRequest();
		expect(request.path).toMatch(/^\/v2\/devices\/DEV-1\/analytics\?/);
		expect(request.headers.get('authorization')).toBe('Bearer jwt-1');
	});

	it('reads the config from the env by default, adding the server-only gateways', () => {
		const services = createServerServices({
			fetch: createFakeFetch().fetch,
			authToken: () => null
		});

		expect(Object.keys(services).sort()).toEqual(
			[...Object.keys(createMockServices()), 'libellus', 'recaptcha', 'supabaseAuth'].sort()
		);
	});
});

describe('createClientServices', () => {
	it('uses the global fetch at request time, so it follows a replaced window.fetch', async () => {
		const first = createFakeFetch(() => jsonResponse([]));
		const second = createFakeFetch(() => jsonResponse([]));
		const services = createClientServices({ config: testPublicConfig(), authToken: () => 'jwt' });

		vi.stubGlobal('fetch', first.fetch);
		await services.gateways.getGateways();
		vi.stubGlobal('fetch', second.fetch);
		await services.gateways.getGateways();

		expect(first.requests).toHaveLength(1);
		expect(second.requests).toHaveLength(1);
		expect(second.onlyRequest().headers.get('authorization')).toBe('Bearer jwt');
	});

	it('sends the current UI language as Accept-Language', async () => {
		const fake = createFakeFetch(() => jsonResponse([]));
		vi.stubGlobal('fetch', fake.fetch);
		const services = createClientServices({ config: testPublicConfig(), authToken: () => 'jwt' });

		vi.mocked(getLocale).mockReturnValue('ja');
		await services.locations.getLocationGroups();
		vi.mocked(getLocale).mockReturnValue('en');
		await services.locations.getLocationGroups();

		expect(fake.requests.map((r) => r.headers.get('accept-language'))).toEqual(['ja', 'en']);
	});

	it('does not retry a 401 outside the browser', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => {});
		const fake = createFakeFetch(() => jsonResponse(null, { status: 401 }));
		vi.stubGlobal('fetch', fake.fetch);
		const services = createClientServices({ config: testPublicConfig(), authToken: () => 'jwt' });

		await expect(services.overview.getOverview()).rejects.toMatchObject({ status: 401 });
		expect(fake.requests).toHaveLength(1);
	});
});

describe('createAppServices', () => {
	it('provides exactly the repositories the mocks provide', () => {
		const http = { request: <T>() => Promise.resolve(null as T) };
		const services = createAppServices({ v1: http, v2: http }, testPublicConfig().endpoints);

		expect(Object.keys(services).sort()).toEqual(Object.keys(createMockServices()).sort());
	});
});

describe('createMockServices', () => {
	it('rejects any call that a test did not stub', async () => {
		const services = createMockServices();

		await expect(services.devices.getDevice('A')).rejects.toThrow(
			'services.devices.getDevice() was called but not stubbed'
		);
	});
});
