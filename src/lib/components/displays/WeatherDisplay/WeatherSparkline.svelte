<script lang="ts">
	import {
		linePaths,
		sparklineScale,
		toX,
		toY,
		typicalInterval,
		type WeatherField,
		type WeatherReading
	} from './weather-readings';

	interface Props {
		/** Readings over some time, oldest first. */
		readings: WeatherReading[];
		field: WeatherField;
	}

	let { readings, field }: Props = $props();

	const uid = $props.id();
	let scale = $derived(sparklineScale(readings, field));
	let paths = $derived(scale && field !== 'rainfall' ? linePaths(readings, field, scale) : null);
	let bars = $derived.by(() => {
		if (!scale || field !== 'rainfall') return [];
		const span = readings[readings.length - 1].time - readings[0].time;
		// One bar's share of the width, by the reports that fit in the period.
		const width = Math.min(24, Math.max(3, (typicalInterval(readings) / span) * 1000 * 0.72));
		return readings.flatMap((reading) => {
			const value = reading.rainfall;
			if (value === null) return [];
			const height = Math.max(5, 100 - toY(value, scale));
			// The outer bars stay inside the drawing.
			const x = Math.min(1000 - width, Math.max(0, toX(reading.time, readings) - width / 2));
			return [{ time: reading.time, x, width, height, dry: value === 0 }];
		});
	});
</script>

<svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
	{#if paths}
		<defs>
			<linearGradient id="{uid}-area" x1="0" x2="0" y1="0" y2="1">
				<stop offset="0" stop-color="currentColor" stop-opacity="0.29" />
				<stop offset="1" stop-color="currentColor" stop-opacity="0.01" />
			</linearGradient>
		</defs>
		<path d={paths.area} fill="url(#{uid}-area)" />
		<path class="weather-sparkline__line" d={paths.line} />
	{/if}
	{#each bars as bar (bar.time)}
		<rect
			x={bar.x}
			y={100 - bar.height}
			width={bar.width}
			height={bar.height}
			fill="currentColor"
			opacity={bar.dry ? 0.36 : 0.95}
		/>
	{/each}
</svg>

<style>
	svg {
		display: block;
		width: 100%;
		height: 100%;
		overflow: visible;
	}

	.weather-sparkline__line {
		fill: none;
		stroke: currentColor;
		stroke-width: 1.85;
		stroke-linecap: round;
		stroke-linejoin: round;
		vector-effect: non-scaling-stroke;
	}
</style>
