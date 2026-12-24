<script lang="ts">
	import { CwCard } from '@cropwatchdevelopment/cwui';
	import type { PreferencesDto } from '#lib/api/api.dtos.ts';
	import { m } from '#lib/paraglide/messages.js';
	import {
		WEATHER_COLORS,
		buildTimeAxis,
		buildWeatherPanels,
		formatReadingTime
	} from './weather-panels';
	import {
		formatWeatherValue,
		nearestIndex,
		toX,
		typicalInterval,
		type WeatherReading
	} from './weather-readings';

	interface Props {
		/** Two or more readings, oldest first. */
		readings: WeatherReading[];
		title: string;
		preferences?: PreferencesDto | null;
	}

	let { readings, title, preferences }: Props = $props();

	let panels = $derived(buildWeatherPanels(readings, preferences));
	let axis = $derived(buildTimeAxis(readings, preferences));
	let gridPath = $derived(
		'M0 0H1000M0 50H1000M0 100H1000' + axis.map(({ x }) => `M${(x * 10).toFixed(1)} 0V100`).join('')
	);
	let first = $derived(readings[0].time);
	let last = $derived(readings[readings.length - 1].time);
	/** Reports that fit in the period: one bar's share of the width. */
	let barSlots = $derived(Math.max(1, (last - first) / typicalInterval(readings)));

	// The time being read; null follows the newest reading. Kept as a time, so
	// a refresh that adds readings does not move it.
	let cursorTime = $state<number | null>(null);
	let index = $derived(
		cursorTime === null ? readings.length - 1 : nearestIndex(readings, cursorTime)
	);
	let reading = $derived(readings[index]);
	let cursorX = $derived(toX(reading.time, readings) / 10);
	let shownTime = $derived.by(() => {
		const time = formatReadingTime(reading.time, preferences);
		return index === readings.length - 1 ? m.weather_station_latest({ time }) : time;
	});

	function select(next: number) {
		cursorTime = next >= readings.length - 1 ? null : readings[next].time;
	}

	function readAt(event: PointerEvent & { currentTarget: HTMLElement }) {
		const { left, width } = event.currentTarget.getBoundingClientRect();
		select(nearestIndex(readings, first + ((event.clientX - left) / width) * (last - first)));
	}
</script>

<CwCard>
	<div class="weather-charts">
		<div class="weather-charts__head">
			<div>
				<h2 class="weather-charts__title">{title}</h2>
				<p class="weather-charts__hint">{m.weather_station_chart_hint()}</p>
			</div>
			<label class="weather-charts__slider">
				<span class="weather-charts__shown">
					<span>{m.weather_station_showing()}</span><strong>{shownTime}</strong>
				</span>
				<input
					id="weather-charts-time"
					type="range"
					min="0"
					max={readings.length - 1}
					step="1"
					value={index}
					aria-valuetext={shownTime}
					oninput={(event) => select(event.currentTarget.valueAsNumber)}
				/>
			</label>
		</div>

		{#each panels as panel (panel.id)}
			<div class="weather-panel">
				<div class="weather-panel__read">
					<h3 class="weather-panel__name">{panel.name}</h3>
					{#each panel.series as series (series.field)}
						<div class="weather-panel__value">
							<span class="weather-panel__key" style:background={series.color}></span>
							<strong>
								{formatWeatherValue(series.field, reading[series.field], preferences).display}
							</strong>
							<span>{series.note(reading)}</span>
						</div>
					{/each}
				</div>
				<div class="weather-panel__chart">
					<div
						class="weather-panel__plot"
						style:height="{panel.height}px"
						role="img"
						aria-label={m.weather_station_panel_aria({ name: panel.name })}
						onpointerdown={readAt}
						onpointermove={readAt}
						onpointerleave={(event) => {
							// A finger lifting off keeps the time it chose.
							if (event.pointerType === 'mouse') cursorTime = null;
						}}
					>
						<svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
							<path class="weather-panel__grid" d={gridPath} />
							{#each panel.series as series (series.field)}
								<path d={series.area} fill={series.color} fill-opacity="0.12" />
								<path class="weather-panel__line" d={series.line} stroke={series.color} />
							{/each}
						</svg>
						{#each panel.bars as bar (bar.x)}
							<span
								class="weather-panel__bar"
								style:left="{bar.x}%"
								style:height="{bar.height}%"
								style:width="max(2px, calc(100% / {barSlots} - 2px))"
								style:background={WEATHER_COLORS.rain}
							></span>
						{/each}
						<span class="weather-panel__cursor" style:left="{cursorX}%"></span>
						{#each panel.series as series (series.field)}
							{@const y = series.y(reading)}
							{#if y !== null}
								<span
									class="weather-panel__dot"
									style:left="{cursorX}%"
									style:top="{y}%"
									style:background={series.color}
								></span>
							{/if}
						{/each}
					</div>
					<div class="weather-panel__scale" aria-hidden="true">
						{#each panel.labels as label, position (position)}
							<span>{label}</span>
						{/each}
					</div>
				</div>
			</div>
		{/each}

		<div class="weather-axis" aria-hidden="true">
			<div class="weather-axis__spacer"></div>
			<div class="weather-axis__track">
				<div class="weather-axis__times">
					{#each axis as tick (tick.x)}
						<span style:left="{tick.x}%">{tick.label}</span>
					{/each}
				</div>
			</div>
		</div>
	</div>
</CwCard>

<style>
	.weather-charts__head {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: space-between;
		gap: 0.75rem 1.5rem;
		margin-bottom: 0.5rem;
	}

	.weather-charts__title {
		margin: 0;
		font-size: var(--cw-text-lg);
		font-weight: var(--cw-font-semibold);
		line-height: 1.25;
		color: var(--cw-text-primary);
	}

	.weather-charts__hint {
		margin: 0.25rem 0 0;
		font-size: var(--cw-text-sm);
		color: var(--cw-text-muted);
	}

	.weather-charts__slider {
		flex: 0 1 21.25rem;
		min-width: 15rem;
	}

	.weather-charts__shown {
		display: flex;
		justify-content: space-between;
		gap: 0.5rem;
		font-size: var(--cw-text-sm);
		color: var(--cw-text-muted);
	}

	.weather-charts__shown strong {
		font-weight: var(--cw-font-semibold);
		color: var(--cw-text-primary);
	}

	.weather-charts__slider input {
		display: block;
		width: 100%;
		height: 1.75rem;
		margin: 0;
		accent-color: var(--cw-accent);
	}

	.weather-charts__slider input:focus-visible {
		outline: var(--cw-focus-ring-width) solid var(--cw-focus-ring-color);
		outline-offset: var(--cw-focus-ring-offset);
	}

	.weather-panel {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 1rem;
		padding: 0.75rem 0;
		border-top: 1px solid var(--cw-border-muted);
	}

	.weather-panel__read,
	.weather-axis__spacer {
		flex: 0 0 11rem;
	}

	.weather-panel__name {
		margin: 0;
		font-size: var(--cw-text-sm);
		font-weight: var(--cw-font-semibold);
		color: var(--cw-text-secondary);
	}

	.weather-panel__value {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		margin-top: 0.25rem;
		font-size: var(--cw-text-sm);
		white-space: nowrap;
		color: var(--cw-text-muted);
	}

	.weather-panel__value strong {
		font-size: var(--cw-text-lg);
		font-weight: var(--cw-font-semibold);
		font-variant-numeric: tabular-nums;
		color: var(--cw-text-primary);
	}

	.weather-panel__key {
		flex: none;
		width: 0.75rem;
		height: 3px;
		border-radius: 2px;
	}

	.weather-panel__chart {
		display: flex;
		flex: 1 1 26.25rem;
		gap: 0.5rem;
		min-width: 0;
	}

	.weather-panel__plot {
		position: relative;
		flex: 1;
		min-width: 0;
		cursor: crosshair;
		/* Sideways reads the chart; up and down still scrolls the page. */
		touch-action: pan-y;
	}

	.weather-panel__plot svg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		overflow: visible;
	}

	.weather-panel__grid,
	.weather-panel__line {
		fill: none;
		vector-effect: non-scaling-stroke;
	}

	.weather-panel__grid {
		stroke: var(--cw-chart-grid);
		stroke-width: 1;
	}

	.weather-panel__line {
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.weather-panel__bar {
		position: absolute;
		bottom: 0;
		max-width: 12px;
		border-radius: 3px 3px 0 0;
		transform: translateX(-50%);
	}

	.weather-panel__cursor {
		position: absolute;
		top: 0;
		bottom: 0;
		width: 1px;
		background: var(--cw-chart-crosshair);
	}

	.weather-panel__dot {
		position: absolute;
		box-sizing: content-box;
		width: 8px;
		height: 8px;
		border: 2px solid var(--cw-bg-surface);
		border-radius: 50%;
		transform: translate(-50%, -50%);
	}

	.weather-panel__scale {
		display: flex;
		flex: 0 0 2.75rem;
		flex-direction: column;
		justify-content: space-between;
		/* Centres the first and last label on the top and bottom grid lines. */
		margin: -7px 0;
		font-size: var(--cw-text-xs);
		font-variant-numeric: tabular-nums;
		line-height: 14px;
		color: var(--cw-chart-tick);
	}

	.weather-axis {
		display: flex;
		flex-wrap: wrap;
		gap: 0 1rem;
	}

	.weather-axis__track {
		flex: 1 1 26.25rem;
		min-width: 0;
		/* The scale's width and the gap before it. */
		padding-right: 3.25rem;
	}

	.weather-axis__times {
		position: relative;
		height: 1.125rem;
		font-size: var(--cw-text-xs);
		color: var(--cw-chart-tick);
	}

	.weather-axis__times span {
		position: absolute;
		white-space: nowrap;
		transform: translateX(-50%);
	}
</style>
