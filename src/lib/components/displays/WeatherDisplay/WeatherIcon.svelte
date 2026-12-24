<script module lang="ts">
	export type WeatherIconName = 'temperature' | 'humidity' | 'rain' | 'wind' | 'pressure' | 'light';
</script>

<script lang="ts">
	// Stroke icons drawn by the approved weather station design, kept as-is so
	// the page matches it.
	let { name, color }: { name: WeatherIconName; color: string } = $props();
</script>

<svg
	width="20"
	height="20"
	viewBox="0 0 24 24"
	fill="none"
	stroke={color}
	stroke-width="2"
	stroke-linecap="round"
	stroke-linejoin="round"
	aria-hidden="true"
>
	{#if name === 'temperature'}
		<path d="M14 14.8V5a2 2 0 0 0-4 0v9.8a4 4 0 1 0 4 0z" />
	{:else if name === 'humidity'}
		<path d="M12 3s6 6.4 6 11a6 6 0 0 1-12 0c0-4.6 6-11 6-11z" />
	{:else if name === 'rain'}
		<path
			d="M7 15a4 4 0 0 1 0-8 5 5 0 0 1 9.6 1A3.5 3.5 0 0 1 17 15M8 18l-1 3M12.5 18l-1 3M17 18l-1 3"
		/>
	{:else if name === 'wind'}
		<path d="M3 9h11a3 3 0 1 0-3-3M3 14h15a3 3 0 1 1-3 3M3 19h6" />
	{:else if name === 'pressure'}
		<path d="M4 18a9 9 0 1 1 16 0M12 14l4-5" /><circle cx="12" cy="14" r="1.5" />
	{:else}
		<circle cx="12" cy="12" r="4" /><path
			d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"
		/>
	{/if}
</svg>

<style>
	svg {
		flex: none;
	}
</style>
