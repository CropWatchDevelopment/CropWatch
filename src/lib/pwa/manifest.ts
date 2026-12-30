import { getIntlLocale, getUiLocale } from '#lib/i18n/format.ts';
import { m } from '#lib/paraglide/messages.js';

type ManifestIcon = {
	src: string;
	sizes: string;
	type: string;
	purpose?: string;
};

type ManifestShortcut = {
	name: string;
	short_name?: string;
	description?: string;
	url: string;
	icons?: ManifestIcon[];
};

type ManifestScreenshot = {
	src: string;
	sizes: string;
	type: string;
	form_factor: 'narrow' | 'wide';
	label: string;
};

type WebAppManifest = {
	id: string;
	name: string;
	short_name: string;
	description: string;
	lang: string;
	dir: 'ltr' | 'rtl' | 'auto';
	display: 'standalone';
	display_override: Array<'window-controls-overlay' | 'standalone' | 'minimal-ui' | 'browser'>;
	scope: string;
	start_url: string;
	background_color: string;
	theme_color: string;
	categories: string[];
	prefer_related_applications: boolean;
	icons: ManifestIcon[];
	shortcuts: ManifestShortcut[];
	screenshots: ManifestScreenshot[];
};

function normalizeBasePath(basePath: string): string {
	if (!basePath || basePath === '/') {
		return '';
	}

	return basePath.endsWith('/') ? basePath.slice(0, -1) : basePath;
}

function rootPath(basePath: string): string {
	const normalizedBasePath = normalizeBasePath(basePath);
	return normalizedBasePath ? `${normalizedBasePath}/` : '/';
}

function withBase(basePath: string, path: string): string {
	if (path === '/') {
		return rootPath(basePath);
	}

	return `${normalizeBasePath(basePath)}${path}`;
}

// Fictional demo data, captured per locale by scripts/capture-pwa-screenshots.mjs.
const SCREENSHOTS = [
	{
		name: 'dashboard-narrow',
		sizes: '780x1688',
		form_factor: 'narrow',
		label: m.manifest_screenshot_dashboard
	},
	{
		name: 'overview-narrow',
		sizes: '780x1688',
		form_factor: 'narrow',
		label: m.manifest_screenshot_overview
	},
	{
		name: 'dashboard-wide',
		sizes: '1440x900',
		form_factor: 'wide',
		label: m.manifest_screenshot_dashboard
	}
] as const;

export function buildManifest(basePath = '', locale = 'ja'): WebAppManifest {
	const appRoot = rootPath(basePath);
	const resolvedLocale = getUiLocale(locale);
	// Captured in Japanese and English only.
	const screenshotLocale = resolvedLocale === 'ja' ? 'ja' : 'en';
	const shortcutIcon: ManifestIcon = {
		src: withBase(basePath, '/icons/maskable-icon-192x192.png'),
		sizes: '192x192',
		type: 'image/png'
	};

	return {
		id: appRoot,
		name: m.app_name({}, { locale: resolvedLocale }),
		short_name: m.app_name({}, { locale: resolvedLocale }),
		description: m.manifest_description({}, { locale: resolvedLocale }),
		lang: getIntlLocale(resolvedLocale),
		dir: 'ltr',
		display: 'standalone',
		display_override: ['window-controls-overlay', 'standalone', 'minimal-ui', 'browser'],
		scope: appRoot,
		start_url: appRoot,
		background_color: '#1f283b',
		theme_color: '#1f283b',
		categories: ['business', 'productivity', 'utilities'],
		prefer_related_applications: false,
		icons: [
			{
				src: withBase(basePath, '/icons/maskable-icon-192x192.png'),
				sizes: '192x192',
				type: 'image/png'
			},
			{
				src: withBase(basePath, '/icons/maskable-icon-512x512.png'),
				sizes: '512x512',
				type: 'image/png'
			},
			{
				src: withBase(basePath, '/icons/maskable-icon-192x192.png'),
				sizes: '192x192',
				type: 'image/png',
				purpose: 'maskable'
			},
			{
				src: withBase(basePath, '/icons/maskable-icon-512x512.png'),
				sizes: '512x512',
				type: 'image/png',
				purpose: 'maskable'
			}
		],
		shortcuts: [
			{
				name: m.manifest_shortcut_dashboard_name({}, { locale: resolvedLocale }),
				description: m.manifest_shortcut_dashboard_description({}, { locale: resolvedLocale }),
				url: appRoot,
				icons: [shortcutIcon]
			},
			{
				name: m.manifest_shortcut_locations_name({}, { locale: resolvedLocale }),
				description: m.manifest_shortcut_locations_description({}, { locale: resolvedLocale }),
				url: withBase(basePath, '/locations'),
				icons: [shortcutIcon]
			},
			{
				name: m.manifest_shortcut_rules_name({}, { locale: resolvedLocale }),
				description: m.manifest_shortcut_rules_description({}, { locale: resolvedLocale }),
				url: withBase(basePath, '/rules'),
				icons: [shortcutIcon]
			},
			{
				name: m.manifest_shortcut_reports_name({}, { locale: resolvedLocale }),
				description: m.manifest_shortcut_reports_description({}, { locale: resolvedLocale }),
				url: withBase(basePath, '/reports'),
				icons: [shortcutIcon]
			}
		],
		// Chrome on Android shows these in its larger install sheet.
		screenshots: SCREENSHOTS.map(({ name, sizes, form_factor, label }) => ({
			src: withBase(basePath, `/screenshots/pwa/${screenshotLocale}/${name}.png`),
			sizes,
			type: 'image/png',
			form_factor,
			label: label({}, { locale: resolvedLocale })
		}))
	};
}
