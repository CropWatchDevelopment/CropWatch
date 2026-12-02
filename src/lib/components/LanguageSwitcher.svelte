<script lang="ts">
	import { CwSegmentedControl } from '@cropwatchdevelopment/cwui';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale, setLocale } from '#lib/paraglide/runtime.js';

	type SupportedLocale = 'ja' | 'en';

	interface Props {
		compact?: boolean;
		class?: string;
	}

	let { compact = false, class: className = '' }: Props = $props();

	// getLocale() is not reactive: track the choice here so the highlight moves
	// as soon as a language is picked, not only once setLocale reloads the page.
	let currentLocale = $state<SupportedLocale>(getLocale().startsWith('en') ? 'en' : 'ja');

	async function selectLocale(locale: SupportedLocale): Promise<void> {
		if (locale === currentLocale) return;
		const previous = currentLocale;
		currentLocale = locale;
		try {
			await setLocale(locale);
		} catch (error) {
			currentLocale = previous;
			console.error('Failed to change locale:', error);
		}
	}
</script>

<CwSegmentedControl
	class={`language-switcher ${compact ? 'language-switcher--compact' : ''} ${className}`}
	label={m.language_switcher_label()}
	size={compact ? 'sm' : 'md'}
	options={[
		{ label: '日本語', value: 'ja' },
		{ label: 'English', value: 'en' }
	]}
	value={currentLocale}
	onchange={(locale) => void selectLocale(locale)}
/>
