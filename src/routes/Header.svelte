<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { signOut } from '#lib/auth/sign-out.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { buildLogoutPath } from '#lib/utils/auth-redirect.ts';
	import { CwHeader, CwProfileMenu, type CwSideNavMode } from '@cropwatchdevelopment/cwui';
	import CROPWATCH_LOGO from '#lib/images/cropwatch_static.svg';
	import { defaultAppContext, getAppContext } from '#lib/appContext.svelte.ts';
	import LanguageSwitcher from '#lib/components/LanguageSwitcher.svelte';
	import { chooseLanguage } from '#lib/i18n/choose-language.ts';
	import { LANGUAGE_OPTIONS } from '#lib/i18n/languages.ts';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { getServices } from '#lib/services/context.ts';
	import { buildProfileMenuItems } from './header-menu-items';

	let { mode = $bindable<CwSideNavMode>() } = $props();
	const app = getAppContext();
	const { account } = getServices();

	const menuItems = $derived(buildProfileMenuItems(app.orgContext));
	const profileMenuName = $derived(app.profile?.full_name?.trim() || app.session?.email || '');
	const profileMenuSubtitle = $derived.by(() => {
		const employer = app.profile?.employer?.trim();
		if (employer) {
			return employer;
		}

		if (profileMenuName !== (app.session?.email || '')) {
			return app.session?.email || '';
		}

		return '';
	});
</script>

<CwHeader
	class="app-header"
	bind:sideNavMode={mode}
	onToggleNav={() => (mode = mode === 'hidden' ? 'open' : 'hidden')}
>
	{#snippet logo()}
		<div class="app-header__brand">
			<img src={CROPWATCH_LOGO} alt={m.app_name()} class="app-header__brand-mark" />
			<span class="app-header__brand-name">CropWatch</span>
		</div>
	{/snippet}

	{#snippet actions()}
		<LanguageSwitcher variant="icon" />
		<CwProfileMenu
			class="app-header__profile-menu"
			name={profileMenuName}
			subtitle={profileMenuSubtitle}
			{menuItems}
			languages={LANGUAGE_OPTIONS}
			locale={getLocale()}
			onlanguage={(language) => chooseLanguage(language, account)}
			onselect={(event) => {
				if (event.id === 'logout') {
					Object.assign(app, defaultAppContext);
					signOut(
						buildLogoutPath({
							path: resolve('/auth/logout'),
							redirectTo: `${page.url.pathname}${page.url.search}`
						})
					);
				} else if (event.id === 'profile') {
					goto(resolve('/account/profile'));
				} else if (event.id === 'organization') {
					goto(resolve('/organization'));
				} else if (event.id === 'billing') {
					goto(resolve('/account/billing'));
				} else if (event.id === 'management') {
					goto(resolve('/management/users'));
				} else if (event.id === 'settings') {
					goto(resolve('/settings'));
				}
			}}
		/>
	{/snippet}
</CwHeader>

<style>
	:global(.app-header) {
		height: calc(5rem + var(--app-shell-padding-block-start));
		padding-top: var(--app-shell-padding-block-start);
		padding-inline: var(--app-shell-padding-inline-start) var(--app-shell-padding-inline-end);
		gap: var(--cw-space-2);
	}

	:global(.app-header .cw-header__link) {
		min-width: 0;
	}

	:global(.app-header .cw-header__logo) {
		min-width: 0;
	}

	:global(.app-header .cw-header__actions) {
		min-width: 0;
	}

	.app-header__brand {
		display: flex;
		align-items: center;
		gap: var(--cw-space-2);
		min-width: 0;
		color: var(--cw-header-fg);
	}

	.app-header__brand-mark {
		width: 1.5rem;
		height: 1.5rem;
		flex: none;
	}

	.app-header__brand-name {
		font-size: 1rem;
		font-weight: var(--cw-font-semibold);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	@media (max-width: 639px) {
		:global(.app-header .cw-header__logo) {
			display: flex;
		}

		:global(.app-header .cw-profile-menu__trigger) {
			gap: 0;
			padding: var(--cw-space-2);
		}

		:global(.app-header .cw-profile-menu__info),
		:global(.app-header .cw-profile-menu__chevron),
		:global(.app-header .cw-profile-menu__icon) {
			display: none;
		}

		:global(.app-header .cw-profile-menu__avatar) {
			width: 2.25rem;
			height: 2.25rem;
		}
	}

	@media (min-width: 640px) {
		.app-header__brand-name {
			font-size: 1.0625rem;
		}
	}
</style>
