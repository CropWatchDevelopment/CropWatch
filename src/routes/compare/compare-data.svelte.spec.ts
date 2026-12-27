import { describe, expect, it, vi } from 'vitest';
import type { SensorAnalyticsDto, SensorAnalyticsQuery } from '#lib/api/v2/dtos.ts';
import { report } from '#lib/testing/sensor-analytics.ts';
import { CompareData } from './compare-data.svelte.ts';

const query = (devEui: string): SensorAnalyticsQuery => ({
	devEui,
	from: '2026-11-21',
	to: '2026-11-23',
	timezone: 'Asia/Tokyo'
});

describe('CompareData', () => {
	it('loads both sides and asks for each only once', async () => {
		const fetcher = vi.fn(async ({ devEui }: SensorAnalyticsQuery) => report({ devEui }));
		const data = new CompareData({ fetcher });

		const loading = data.load(query('A'), query('B'));
		expect(data.loading).toBe(true);
		await loading;
		expect(data.loading).toBe(false);
		expect(data.shown?.map(({ devEui }) => devEui)).toEqual(['A', 'B']);

		await data.load(query('B'), query('A'));
		expect(data.shown?.map(({ devEui }) => devEui)).toEqual(['B', 'A']);
		expect(fetcher).toHaveBeenCalledTimes(2);
	});

	it('drops an older request that a newer one replaced', async () => {
		const answers = new Map<string, (dto: SensorAnalyticsDto) => void>();
		const signals: AbortSignal[] = [];
		const data = new CompareData({
			fetcher: ({ devEui }, { signal }) => {
				signals.push(signal);
				return new Promise((resolve) => answers.set(devEui, resolve));
			}
		});

		const first = data.load(query('A'), query('B'));
		const second = data.load(query('C'), query('D'));
		expect(signals[0].aborted).toBe(true);
		for (const [devEui, answer] of answers) answer(report({ devEui }));
		await Promise.all([first, second]);

		expect(data.shown?.map(({ devEui }) => devEui)).toEqual(['C', 'D']);
		expect(data.loading).toBe(false);
	});

	it('reports a failure, but not of a cancelled request', async () => {
		const data = new CompareData({ fetcher: () => Promise.reject(new Error('down')) });
		await data.load(query('A'), query('B'));
		expect(data.error).toEqual(new Error('down'));
		expect(data.loading).toBe(false);

		const cancelled = data.load(query('A'), query('B'));
		data.cancel();
		await cancelled;
		expect(data.error).toBeNull();
	});
});
