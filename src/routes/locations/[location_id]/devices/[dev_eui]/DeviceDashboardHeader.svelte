<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { backHref } from '#lib/navigation/backTo.ts';
	import WeatherIcon from '#lib/components/displays/WeatherDisplay/WeatherIcon.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import COMPARE_ICON from '#lib/images/icons/compare_arrows.svg';
	import SETTINGS_ICON from '#lib/images/icons/settings.svg';
	import { m } from '#lib/paraglide/messages.js';
	import { cwCopyLabels, cwDropdownLabels } from '#lib/i18n/cwuiLabels.ts';
	import { canManage, isAdmin } from '#lib/constants/permissions.ts';
	import {
		CwButton,
		CwCard,
		CwCopy,
		CwDropdown,
		CwDuration,
		CwSpinner,
		CwStatusDot
	} from '@cropwatchdevelopment/cwui';
	import CsvExportDialog from './dialogs/csvExportDialog.svelte';
	import CsvTrafficExportDialog from './dialogs/csvTrafficExportDialog.svelte';
	import type { RangeSelection, TimeRangeOptions } from './device-detail';
	import NotesReviewDialog from './dialogs/NotesReviewDialog.svelte';
	import DeviceGatewaysDialog from './dialogs/DeviceGatewaysDialog.svelte';

	interface Props {
		activeRange: RangeSelection | null;
		/** The API lets the caller add, edit and delete this device's notes. */
		canWriteNotes: boolean;
		/** The compare page with this sensor; relays have none. */
		compareHref?: string;
		controlsDisabled: boolean;
		devEui: string;
		exportTimeZone: string;
		fetching: boolean;
		isTrafficDevice: boolean;
		lastUpdatedAt: string | null;
		locationId: string;
		locationName: string;
		/** The station's model, in the weather station design. */
		model?: string | null;
		/** The device missed its last report; shown in the weather station design. */
		offline?: boolean;
		/** A note was deleted from the notes history. */
		onNoteDeleted: () => unknown;
		onSelectRange: (selection: RangeSelection) => unknown;
		permissionLevel: number;
		rangeOptions: TimeRangeOptions[];
		titleName: string;
		/** The weather station design: no box, the online state, and the ranges as a list. */
		weatherStation?: boolean;
	}

	let {
		activeRange,
		canWriteNotes,
		compareHref,
		controlsDisabled,
		devEui,
		exportTimeZone,
		fetching,
		isTrafficDevice,
		lastUpdatedAt,
		locationId,
		locationName,
		model,
		offline = false,
		onNoteDeleted,
		onSelectRange,
		permissionLevel,
		rangeOptions,
		titleName,
		weatherStation = false
	}: Props = $props();

	// Return to wherever we came from (e.g. the filtered dashboard) when a
	// `backTo` was supplied; otherwise fall back to this device's location.
	// Computed at click time so it never participates in reactive updates.
	function goBack() {
		goto(resolve(backHref(page.url, `/locations/${locationId}`) as '/'));
	}
</script>

<CwButton
	id="device-header-back-button"
	variant="secondary"
	size="sm"
	disabled={!locationId}
	onclick={goBack}
>
	&larr; {m.action_back()}
</CwButton>

{#snippet notesTool()}
	<!-- Users (level 3) may write and delete notes too, so they get the history to do it in. -->
	{#if canManage(permissionLevel) || canWriteNotes}
		<NotesReviewDialog
			{devEui}
			{canWriteNotes}
			disabled={controlsDisabled}
			onDeleted={onNoteDeleted}
		/>
	{/if}
{/snippet}

{#snippet otherTools()}
	<DeviceGatewaysDialog {devEui} disabled={controlsDisabled} />

	{#if compareHref}
		<CwButton
			id="device-header-compare-button"
			variant="secondary"
			size="md"
			onclick={() => goto(resolve(compareHref as '/compare'))}
		>
			<Icon src={COMPARE_ICON} alt="" class="h-4 w-4" />
			{m.nav_compare()}
		</CwButton>
	{/if}

	{#if isAdmin(permissionLevel)}
		<CwButton
			id="device-header-settings-button"
			variant="secondary"
			size="md"
			disabled={!locationId || !devEui}
			onclick={() =>
				goto(
					resolve('/locations/[location_id]/devices/[dev_eui]/settings', {
						location_id: locationId,
						dev_eui: devEui
					})
				)}
		>
			<Icon src={SETTINGS_ICON} alt="" class="h-4 w-4" />
			{m.nav_settings()}
		</CwButton>
	{/if}
{/snippet}

{#snippet loadingStatus()}
	{#if fetching}
		<div class="device-header__status">
			<div class="device-header__status-row">
				<CwSpinner />
				<span>{m.devices_loading_telemetry()}</span>
			</div>
		</div>
	{/if}
{/snippet}

{#if weatherStation}
	<section class="station-header" aria-labelledby="station-header-name">
		<div class="station-header__identity">
			<div class="station-header__name">
				<h1 id="station-header-name">{titleName}</h1>
				{#if lastUpdatedAt}
					<span class={['station-header__status', offline && 'station-header__status--offline']}>
						<CwStatusDot
							status={offline ? 'offline' : 'online'}
							label={offline ? m.status_offline() : m.status_online()}
							size="sm"
							showLabel
						/>
					</span>
				{/if}
			</div>
			<div class="station-header__meta">
				{#if locationName}
					<span><WeatherIcon name="place" size={16} />{locationName}</span>
				{/if}
				{#if model}
					<span><WeatherIcon name="radio" size={16} />{model} · LoRaWAN</span>
				{/if}
				<span>
					<WeatherIcon name="clock" size={16} />
					{m.display_last_updated()}:
					{#if lastUpdatedAt}
						<CwDuration from={lastUpdatedAt} />
					{:else}
						{m.common_not_available()}
					{/if}
				</span>
				<span>
					{m.devices_dashboard_dev_eui({ devEui })}
					<CwCopy labels={cwCopyLabels()} value={devEui} />
				</span>
			</div>
		</div>

		<div class="station-header__tools">
			<div class="station-header__main-tools">
				<div class="station-header__range">
					<WeatherIcon name="calendar" size={17} />
					<CwDropdown
						id="device-header-range"
						ariaLabel={m.devices_range_label()}
						options={rangeOptions.map((range) => ({
							label: range.label,
							value: String(range.value)
						}))}
						value={String(activeRange ?? '')}
						disabled={controlsDisabled}
						labels={cwDropdownLabels()}
						onchange={(value) => {
							const range = rangeOptions.find((option) => String(option.value) === value);
							if (range) onSelectRange(range.value);
						}}
					/>
				</div>
				{#if canManage(permissionLevel)}
					<div class="station-header__export">
						<CsvExportDialog
							{devEui}
							{locationName}
							timeZone={exportTimeZone}
							disabled={controlsDisabled}
							prominent
						/>
					</div>
				{/if}
			</div>
			<div class="device-header__actions">
				{@render notesTool()}
				{@render otherTools()}
			</div>
		</div>
	</section>
	{@render loadingStatus()}
{:else}
	<CwCard
		title={m.devices_dashboard_card_title({ devEui: titleName })}
		subtitle={m.devices_dashboard_card_subtitle({ locationName })}
		elevated
		class="device-header-card"
	>
		{#snippet actions()}
			<div class="device-header__meta">
				<p class="text-md" style="color: var(--cw-text-muted)">
					{m.display_last_updated()}:
					{#if lastUpdatedAt}
						<CwDuration from={lastUpdatedAt} />
					{:else}
						<span>{m.common_not_available()}</span>
					{/if}
				</p>
				<p class="text-md" style="color: var(--cw-text-muted)">
					{m.devices_dashboard_dev_eui({ devEui })}
					<CwCopy labels={cwCopyLabels()} value={devEui} />
				</p>
			</div>
		{/snippet}

		<div class="device-header">
			<div class="device-header__ranges">
				{#if !isTrafficDevice}
					{#each rangeOptions as range (range.value)}
						<CwButton
							id={`device-header-range-${range.value}-button`}
							variant={activeRange === range.value ? 'primary' : 'secondary'}
							size="sm"
							disabled={controlsDisabled}
							onclick={() => onSelectRange(range.value)}
						>
							{range.label}
						</CwButton>
					{/each}
				{/if}
			</div>

			<div class="device-header__actions">
				{@render notesTool()}

				{#if canManage(permissionLevel)}
					<CsvExportDialog
						{devEui}
						{locationName}
						timeZone={exportTimeZone}
						disabled={controlsDisabled}
					/>

					{#if isTrafficDevice}
						<CsvTrafficExportDialog
							{devEui}
							{locationName}
							timeZone={exportTimeZone}
							disabled={controlsDisabled}
						/>
					{/if}
				{/if}

				{@render otherTools()}
			</div>
		</div>

		{@render loadingStatus()}
	</CwCard>
{/if}

<style>
	/* ── Weather station: no box, the design's own heading ── */
	.station-header {
		container: station-header / inline-size;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.875rem 1.125rem;
	}

	.station-header__identity {
		flex: 1 1 22rem;
		min-width: 0;
	}

	.station-header__name {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.375rem 0.875rem;
	}

	.station-header h1 {
		min-width: 0;
		margin: 0;
		font-size: clamp(1.5rem, 2.12vw, 1.95rem);
		font-weight: 680;
		line-height: 1.24;
		letter-spacing: -0.037em;
		overflow-wrap: anywhere;
		color: var(--cw-text-primary);
	}

	.station-header__status {
		display: inline-flex;
		flex: none;
		padding: 0.25rem 0.625rem;
		border-radius: 99px;
		color: var(--cw-tone-success-text);
		background: color-mix(in srgb, var(--cw-status-online) 13%, transparent);
	}

	.station-header__status--offline {
		color: var(--cw-tone-danger-text);
		background: var(--cw-tone-danger-bg-subtle);
	}

	.station-header__status :global(.cw-status-dot__label) {
		font-size: 0.78rem;
		color: inherit;
	}

	.station-header__meta {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 1.125rem;
		margin-top: 0.5rem;
		font-size: 0.855rem;
		color: var(--cw-text-muted);
	}

	.station-header__meta > span {
		display: inline-flex;
		align-items: center;
		gap: 0.4375rem;
	}

	.station-header__tools {
		display: grid;
		gap: 0.625rem;
	}

	.station-header__main-tools {
		display: flex;
		justify-content: flex-end;
		gap: 0.75rem;
	}

	.station-header__range {
		--cw-field-status-start: 2.4375rem;
		position: relative;
		display: grid;
		align-items: center;
		width: 12.5rem;
	}

	.station-header__range > :global(svg) {
		position: absolute;
		left: 0.8125rem;
		z-index: 1;
		color: var(--cw-text-secondary);
		pointer-events: none;
	}

	.station-header__export {
		--cw-button-primary-bg: var(--cw-accent);
		--cw-button-primary-bg-hover: var(--cw-accent-hover);
		--cw-button-primary-bg-active: var(--cw-accent-active);
		--cw-button-primary-text: var(--cw-text-inverse);
		--cw-button-primary-text-hover: var(--cw-text-inverse);
		--cw-button-primary-border: transparent;
		--cw-button-primary-border-hover: transparent;
		--cw-button-primary-border-active: transparent;
	}

	@container station-header (width < 60rem) {
		.station-header__tools {
			width: 100%;
		}

		.station-header__main-tools {
			display: grid;
			grid-template-columns: minmax(0, 20rem) auto;
			justify-content: start;
		}

		.station-header__range {
			grid-template-columns: minmax(0, 1fr);
			width: auto;
		}

		.station-header__range :global(.cw-dropdown) {
			min-width: 0;
		}

		.station-header .device-header__actions {
			justify-content: flex-start;
		}
	}

	/* CwCard's header is a no-wrap row and its actions slot never shrinks, so in a
	   narrow card the DevEUI line squeezes the title into a one-glyph-wide column.
	   Keyed on the card's own width, not the viewport: from 640px up the sidebar is
	   in-flow, so the card is still phone-narrow well past the mobile breakpoint. */
	:global(.cw-card.device-header-card) {
		container: device-header / inline-size;
	}

	.device-header__meta {
		text-align: right;
	}

	@container device-header (max-width: 36rem) {
		:global(.cw-card.device-header-card .cw-card__header) {
			flex-direction: column;
			align-items: stretch;
			gap: var(--cw-space-2);
		}

		.device-header__meta {
			text-align: left;
		}
	}

	.device-header {
		display: flex;
		width: 100%;
		gap: var(--cw-space-3);
		align-items: flex-start;
		justify-content: space-between;
		flex-wrap: wrap;
	}

	.device-header__ranges,
	.device-header__actions {
		display: flex;
		flex-wrap: wrap;
		gap: var(--cw-space-2);
	}

	.device-header__actions {
		justify-content: flex-end;
	}

	.device-header__status {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		margin-top: 0.75rem;
		padding-top: 0.75rem;
		border-top: 1px solid var(--cw-border-muted);
	}

	.device-header__status-row {
		display: inline-flex;
		align-items: center;
		gap: 0.75rem;
		color: var(--cw-text-muted);
	}
</style>
