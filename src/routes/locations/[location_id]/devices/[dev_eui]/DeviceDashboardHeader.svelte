<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { backHref } from '#lib/navigation/backTo.ts';
	import Icon from '#lib/components/Icon.svelte';
	import COMPARE_ICON from '#lib/images/icons/compare_arrows.svg';
	import SETTINGS_ICON from '#lib/images/icons/settings.svg';
	import { m } from '#lib/paraglide/messages.js';
	import { cwCopyLabels } from '#lib/i18n/cwuiLabels.ts';
	import { canManage, isAdmin } from '#lib/constants/permissions.ts';
	import {
		CwButton,
		CwCard,
		CwCopy,
		CwDuration,
		CwSegmentedControl,
		CwSpinner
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
		/** The compare page with this sensor; only soil sensors have one. */
		compareHref?: string;
		controlsDisabled: boolean;
		devEui: string;
		exportTimeZone: string;
		fetching: boolean;
		isTrafficDevice: boolean;
		lastUpdatedAt: string | null;
		locationId: string;
		locationName: string;
		/** A note was deleted from the notes history. */
		onNoteDeleted: () => unknown;
		onSelectRange: (selection: RangeSelection) => unknown;
		permissionLevel: number;
		rangeOptions: TimeRangeOptions[];
		titleName: string;
		/** The weather station design: plain names, and the ranges as one control. */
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

<CwCard
	title={weatherStation ? titleName : m.devices_dashboard_card_title({ devEui: titleName })}
	subtitle={weatherStation ? locationName : m.devices_dashboard_card_subtitle({ locationName })}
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
			{#if weatherStation}
				<CwSegmentedControl
					id="device-header-range"
					label={m.devices_range_label()}
					options={rangeOptions.map((range) => ({
						label: range.shortLabel,
						value: String(range.value)
					}))}
					value={String(activeRange)}
					disabled={controlsDisabled}
					onchange={(value) => {
						const range = rangeOptions.find((option) => String(option.value) === value);
						if (range) onSelectRange(range.value);
					}}
				/>
			{:else if !isTrafficDevice}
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
			<!-- Users (level 3) may write and delete notes too, so they get the history to do it in. -->
			{#if canManage(permissionLevel) || canWriteNotes}
				<NotesReviewDialog
					{devEui}
					{canWriteNotes}
					disabled={controlsDisabled}
					onDeleted={onNoteDeleted}
				/>
			{/if}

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
		</div>
	</div>

	{#if fetching}
		<div class="device-header__status">
			<div class="device-header__status-row">
				<CwSpinner />
				<span>{m.devices_loading_telemetry()}</span>
			</div>
		</div>
	{/if}
</CwCard>

<style>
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
