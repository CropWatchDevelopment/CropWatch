<script lang="ts">
	import { CwLanguageSwitcher, type CwSize } from '@cropwatchdevelopment/cwui';
	import { getAppContext } from '#lib/appContext.svelte.ts';
	import { chooseLanguage } from '#lib/i18n/choose-language.ts';
	import { LANGUAGE_OPTIONS } from '#lib/i18n/languages.ts';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { getServices } from '#lib/services/context.ts';

	interface Props {
		/** `icon`: only the language sign (文A). */
		variant?: 'full' | 'icon';
		size?: CwSize;
		/** A visible label above the control, as in a form. */
		label?: string;
		class?: string;
	}

	let { variant = 'full', size = 'md', label, class: className = '' }: Props = $props();

	const app = getAppContext();
	const { account } = getServices();
</script>

<CwLanguageSwitcher
	class={`language-switcher ${className}`}
	options={LANGUAGE_OPTIONS}
	locale={getLocale()}
	{variant}
	{size}
	{label}
	setLocale={(language) => chooseLanguage(language, app.accessToken ? account : undefined)}
	onerror={(error) => console.error('Failed to change locale:', error)}
/>
