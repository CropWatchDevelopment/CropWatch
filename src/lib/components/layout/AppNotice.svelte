<!--
	The app's inline notice: CWUI's CwNotice (tone colour and icon), with the
	app's body spacing for paragraphs, lists and buttons.
-->
<script lang="ts">
	import { CwNotice, type CwNoticeTone } from '@cropwatchdevelopment/cwui';
	import type { Snippet } from 'svelte';

	interface Props {
		children?: Snippet;
		title?: string;
		tone?: CwNoticeTone;
		ariaLive?: 'off' | 'polite' | 'assertive';
		role?: 'status' | 'alert';
		class?: string;
	}

	let {
		children,
		title = '',
		tone = 'neutral',
		ariaLive,
		role,
		class: className = ''
	}: Props = $props();
</script>

{#snippet body()}
	<div class="app-notice__body">
		{@render children?.()}
	</div>
{/snippet}

<!-- A title-only notice passes no body, so CwNotice leaves no room for one. -->
<CwNotice
	{tone}
	title={title || undefined}
	{role}
	aria-live={ariaLive}
	class={`app-notice app-notice--${tone} ${className}`}
	children={children ? body : undefined}
/>

<style>
	.app-notice__body {
		display: grid;
		gap: var(--cw-space-2);
	}

	.app-notice__body :global(p),
	.app-notice__body :global(dl) {
		margin: 0;
	}
</style>
