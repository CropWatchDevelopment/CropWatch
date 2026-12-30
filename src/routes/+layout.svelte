<script lang="ts">
	import { locales, localizeHref } from '#lib/paraglide/runtime.js';
	import './layout.css';
	import { onDestroy } from 'svelte';
	import { asset, resolve } from '$app/paths';

	import {
		createCwToastContext,
		CwOfflineOverlay,
		CwToastContainer,
		type CwSideNavMode,
		setCwLocale
	} from '@cropwatchdevelopment/cwui';
	import { getIntlLocale } from '#lib/i18n/format.ts';
	import { cwOfflineOverlayLabels } from '#lib/i18n/cwuiLabels.ts';

	import { goto, invalidate } from '$app/navigation';
	import { page } from '$app/state';
	import Sidebar from './Sidebar.svelte';
	import Analytics from '#lib/components/Analytics.svelte';
	import WhatsNewDialog from '#lib/components/whats-new/WhatsNewDialog.svelte';
	import PwaDock from '#lib/components/pwa/PwaDock.svelte';
	import { createAppContext, defaultAppContext, setAppContext } from '#lib/appContext.svelte.ts';
	import { readPublicConfig } from '#lib/config/public.ts';
	import { createClientServices } from '#lib/services/client.ts';
	import { setServices } from '#lib/services/context.ts';
	import { initForegroundMessages, refreshPushToken } from '#lib/push/push-notifications.ts';
	import { createSessionExpiryWatcher } from '#lib/utils/session-expiry.ts';
	import { buildLoginPath } from '#lib/utils/auth-redirect.ts';
	import { CLIENT_RENEW_LEAD_MS, SESSION_DEPENDENCY } from '#lib/auth/session-renewal.ts';
	import { APPLE_SPLASH_LINKS } from '#lib/pwa/apple-splash.ts';
	import type {
		DeviceStatusSummary,
		PreferencesDto,
		RuleTemplateDto,
		MeContextDto
	} from '#lib/api/api.dtos.ts';
	import type { IJWT } from '#lib/interfaces/jwt.interface.ts';
	import type { LayoutProps } from './$types';
	import { syncLanguage } from '#lib/i18n/choose-language.ts';
	import Header from './Header.svelte';
	import type { Profile } from '#lib/interfaces/profile.interface.ts';

	let { children }: LayoutProps = $props();

	const toast = createCwToastContext();
	setCwLocale(getIntlLocale);

	let mode = $state<CwSideNavMode>('open');
	let isAuthRoute = $derived(page.url.pathname.startsWith('/auth'));
	let isOfflineRoute = $derived(page.url.pathname === '/offline');
	let resizeTimer: ReturnType<typeof setTimeout> | null = null;

	interface AppLayoutData {
		session?: IJWT | null;
		authToken?: string | null;
		profile?: Profile | undefined;
		preferences?: PreferencesDto | undefined;
		orgContext?: MeContextDto | undefined;
		overview?: {
			deviceStatuses: DeviceStatusSummary;
			triggeredRules: RuleTemplateDto[];
			triggeredRulesCount: number;
		};
	}

	const app = $state(createAppContext());

	setAppContext(app);
	// The browser's composition root: components read and write data through
	// these (getServices()), always as the current session.
	const services = createClientServices({
		config: readPublicConfig(),
		authToken: () => app.accessToken
	});
	setServices(services);

	function syncAppFromPageData() {
		const routeData = page.data as AppLayoutData;

		app.session = routeData.session ?? null;
		app.accessToken = routeData.authToken ?? undefined;
		app.profile = routeData.profile ?? undefined;
		app.preferences = routeData.preferences ?? undefined;
		app.orgContext = routeData.orgContext ?? undefined;
		app.deviceStatuses = routeData.overview?.deviceStatuses ?? { online: 0, offline: 0 };
		app.triggeredRules = routeData.overview?.triggeredRules ?? [];
		app.triggeredRulesCount = routeData.overview?.triggeredRulesCount ?? 0;
	}

	// Direct call: seeds the context during SSR and the first client render
	// (effects never run on the server). $effect.pre: re-syncs whenever
	// `page.data` changes. It must be `$effect.pre` — not `afterNavigate` —
	// because pre-effects run BEFORE the incoming page's components mount, while
	// afterNavigate fires after. With afterNavigate, a page mounting right after
	// the login redirect saw the stale context (app.accessToken undefined) and
	// fired its first API calls unauthenticated (401 → dashboard "Retry" state).
	// $effect.pre also covers invalidate()/refreshAll() refreshes that change
	// page.data without a navigation, which afterNavigate never observed.
	syncAppFromPageData();
	$effect.pre(syncAppFromPageData);

	function onExpired() {
		if (isAuthRoute) return; // already on login/logout — don't loop
		Object.assign(app, defaultAppContext); // clear so no stale data flashes during the redirect
		const loginPath = buildLoginPath({
			path: resolve('/auth/login'),
			redirectTo: page.url.pathname + page.url.search,
			reason: 'expired'
		});
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- path already resolved above
		void goto(loginPath);
	}

	// Shortly before the session runs out, re-run the root layout load: the
	// server hook renews the session with its refresh token on the way in, and
	// the new token arrives in page.data. Only when that brings no later expiry
	// does onExpired send the user to login.
	const sessionWatcher = createSessionExpiryWatcher({
		getExpSeconds: () => app.session?.exp ?? null,
		onExpired,
		onRenew: () => invalidate(SESSION_DEPENDENCY),
		renewLeadMs: CLIENT_RENEW_LEAD_MS
	});

	$effect(() => {
		void app.session?.exp; // track: re-arm whenever the session (and its expiry) changes
		sessionWatcher.rearm();
	});

	// The language is saved with the account: once per signed-in account.
	let languageSyncedFor: string | null = null;

	$effect(() => {
		const user = app.session?.sub;
		const preferences = app.preferences;
		if (!user || !preferences || languageSyncedFor === user) return;
		languageSyncedFor = user;
		void syncLanguage(preferences.language, services.account);
	});

	// Push notifications: once per app load, after the first authenticated
	// token appears. refreshPushToken re-stamps the signed-in account's existing
	// subscription on this browser (FCM tokens rotate; also bumps last_seen_at)
	// and never turns push on for anyone, and the foreground
	// listener surfaces pushes as toasts while the app has focus (the service
	// worker only shows system notifications when no page is focused). Both
	// no-op on devices that never enrolled. Effects never run during SSR.
	let pushInitialized = false;
	let unsubscribeForegroundPush: (() => void) | null = null;

	$effect(() => {
		const accessToken = app.accessToken;
		if (!accessToken || pushInitialized) return;
		pushInitialized = true;

		void refreshPushToken(services.push);
		void initForegroundMessages(({ title, body }) => {
			toast.add({
				tone: 'warning',
				message: body ? `${title} — ${body}` : title,
				duration: 8000,
				dismissible: true
			});
		}).then((unsubscribe) => {
			unsubscribeForegroundPush = unsubscribe;
		});
	});

	function handleWindowResize() {
		document.querySelector('.cw-sidenav')?.classList.add('cw-sidenav--resizing');

		if (resizeTimer) {
			clearTimeout(resizeTimer);
		}

		resizeTimer = setTimeout(() => {
			document.querySelector('.cw-sidenav')?.classList.remove('cw-sidenav--resizing');
		}, 100);
	}

	onDestroy(() => {
		if (resizeTimer) {
			clearTimeout(resizeTimer);
		}
		sessionWatcher.destroy();
		unsubscribeForegroundPush?.();
	});

	function localizedHref(locale: (typeof locales)[number]): string {
		return localizeHref(page.url.pathname, { locale });
	}
</script>

<svelte:head>
	<!-- With credentials: browsers fetch the manifest without cookies otherwise, so it would
	     always come back in the default locale instead of the user's language. -->
	<link rel="manifest" href={resolve('/manifest.webmanifest')} crossorigin="use-credentials" />

	<link rel="icon" href={asset('icons/favicon.svg')} sizes="any" type="image/svg+xml" />

	<link rel="icon" href={asset('icons/icon-32x32.png')} sizes="32x32" type="image/png" />

	<link rel="icon" href={asset('icons/icon-192x192.png')} sizes="192x192" type="image/png" />

	<link rel="shortcut icon" href={asset('favicon.ico')} />

	<link rel="apple-touch-icon" href={asset('icons/apple-touch-icon.png')} sizes="180x180" />
	{#each APPLE_SPLASH_LINKS as splash (splash.path)}
		<link rel="apple-touch-startup-image" href={asset(splash.path)} media={splash.media} />
	{/each}

	<meta name="application-name" content="CropWatch" />
	<meta name="apple-mobile-web-app-capable" content="yes" />

	<meta name="apple-mobile-web-app-title" content="CropWatch" />

	<meta name="apple-mobile-web-app-status-bar-style" content="default" />

	<meta name="mobile-web-app-capable" content="yes" />
	<meta name="format-detection" content="telephone=no" />
	<meta name="color-scheme" content="dark light" />
	<meta name="theme-color" content="#1f283b" />

	<meta name="theme-color" content="#eef1f7" media="(prefers-color-scheme: light)" />

	<meta name="theme-color" content="#1f283b" media="(prefers-color-scheme: dark)" />
</svelte:head>

<Analytics />

{#if !isOfflineRoute}
	<CwOfflineOverlay labels={cwOfflineOverlayLabels()} />
	<PwaDock prompts={!isAuthRoute} badgeCount={app.triggeredRulesCount} />
{/if}
<CwToastContainer />

<svelte:window onresize={handleWindowResize} />

<div class="app-shell">
	{#if !isAuthRoute && !isOfflineRoute}
		<Sidebar bind:mode />

		<div class="app-shell__content">
			<Header bind:mode />

			<main class="app-shell__main">{@render children()}</main>

			<WhatsNewDialog />
		</div>
	{:else}
		<main class="app-shell__main app-shell__main--standalone">{@render children()}</main>
	{/if}
</div>

<div style="display:none">
	{#each locales as locale (locale)}
		<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
		<a href={localizedHref(locale)}>{locale}</a>
	{/each}
</div>

<style>
	:global(.grecaptcha-badge) {
		visibility: hidden !important;
	}
</style>
