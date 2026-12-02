<script lang="ts">
	import { CwSegmentedControl } from '@cropwatchdevelopment/cwui';
	import type { OverviewRange } from '#lib/api/api.dtos.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { OVERVIEW_RANGES } from './overview';

	interface Props {
		value: OverviewRange;
		onselect: (range: OverviewRange) => void;
		/** Phone: three equal columns across the page. */
		full?: boolean;
		class?: string;
	}

	let { value, onselect, full = false, class: className = '' }: Props = $props();

	const labels: Record<OverviewRange, () => string> = {
		'24h': m.overview_range_24h,
		'7d': m.overview_range_7d,
		'30d': m.overview_range_30d
	};
</script>

<CwSegmentedControl
	class={className}
	label={m.overview_range_label()}
	size="lg"
	fill={full}
	options={OVERVIEW_RANGES.map((option) => ({ label: labels[option](), value: option }))}
	{value}
	onchange={onselect}
/>
