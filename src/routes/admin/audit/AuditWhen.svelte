<script lang="ts">
	import { formatDateTime } from '#lib/i18n/format.ts';

	let { at }: { at: string } = $props();

	const DATE: Intl.DateTimeFormatOptions = { year: 'numeric', month: '2-digit', day: '2-digit' };
	const TIME: Intl.DateTimeFormatOptions = {
		hour: '2-digit',
		minute: '2-digit',
		second: '2-digit'
	};
</script>

<time class="audit-num audit-nowrap" datetime={at}>
	{formatDateTime(at, DATE)}
	<span class="audit-sub">{formatDateTime(at, TIME)}</span>
</time>
