<script lang="ts">
	import Icon from '#lib/components/Icon.svelte';
	import { getAppContext } from '#lib/appContext.svelte.ts';
	import { getServices } from '#lib/services/context.ts';
	import DOWNLOAD_ICON from '#lib/images/icons/download.svg';
	import {
		CwButton,
		CwDateTimeRangePicker,
		CwDialog,
		type CwRangeDateValue,
		useCwToast
	} from '@cropwatchdevelopment/cwui';
	import { cwDateTimeRangePickerLabels } from '#lib/i18n/cwuiLabels.ts';
	import {
		downloadCsv,
		formatCsvRangeLabel,
		resolveCsvRequestRange,
		type CsvRow
	} from '../csvExport';
	import { m } from '#lib/paraglide/messages.js';
	import { getIntlLocale } from '#lib/i18n/format.ts';

	interface Props {
		devEui: string;
		locationName: string;
		timeZone: string;
		disabled?: boolean;
		/** The page's main action: a filled button in the size of the fields beside it. */
		prominent?: boolean;
	}

	const CSV_PAGE_SIZE = 1000;
	const MAX_EXPORT_PAGES = 100;

	let { devEui, locationName, timeZone, disabled = false, prominent = false }: Props = $props();

	const toast = useCwToast();
	// Exports only with a session: that token is what the services send.
	const app = getAppContext();
	const { telemetry } = getServices();

	let open = $state(false);
	let exporting = $state(false);
	let exportError = $state<string | null>(null);
	let csvRange = $state<CwRangeDateValue>(buildInitialRange());

	function buildInitialRange(): CwRangeDateValue {
		const now = new Date();
		const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());

		return {
			start,
			end: new Date(now),
			startTime: { hours: 0, minutes: 0 },
			endTime: { hours: now.getHours(), minutes: now.getMinutes() }
		};
	}

	function openDialog(): void {
		exportError = null;
		open = true;
	}

	function closeDialog(): void {
		if (exporting) {
			return;
		}

		exportError = null;
		open = false;
	}

	function isCsvRow(value: unknown): value is CsvRow {
		return typeof value === 'object' && value !== null && !Array.isArray(value);
	}

	function normalizeTelemetryRows(value: unknown): CsvRow[] {
		if (Array.isArray(value)) {
			return value.filter(isCsvRow);
		}

		if (isCsvRow(value) && Array.isArray(value.data)) {
			return value.data.filter(isCsvRow);
		}

		if (isCsvRow(value) && isCsvRow(value.result) && Array.isArray(value.result.data)) {
			return value.result.data.filter(isCsvRow);
		}

		return [];
	}

	function readTotal(value: unknown): number | null {
		if (!isCsvRow(value)) {
			return null;
		}

		const candidates = [
			value.total,
			value.count,
			isCsvRow(value.result) ? value.result.total : null
		];
		for (const candidate of candidates) {
			if (typeof candidate === 'number' && Number.isFinite(candidate)) {
				return candidate;
			}
		}

		return null;
	}

	async function fetchCsvRows(range: { start: string; end: string }): Promise<CsvRow[]> {
		const rows: CsvRow[] = [];
		let skip = 0;

		for (let page = 0; page < MAX_EXPORT_PAGES; page += 1) {
			const result = await telemetry.getDeviceDataWithinRange(devEui, {
				start: range.start,
				end: range.end,
				skip,
				take: CSV_PAGE_SIZE,
				timezone: timeZone
			});
			const pageRows = normalizeTelemetryRows(result);
			const total = readTotal(result);

			if (pageRows.length === 0) {
				return rows;
			}

			rows.push(...pageRows);
			skip += pageRows.length;

			if (pageRows.length < CSV_PAGE_SIZE || (typeof total === 'number' && skip >= total)) {
				return rows;
			}
		}

		throw new Error('CSV export exceeded the client paging limit.');
	}

	async function handleCsvDownload(): Promise<void> {
		if (!app.accessToken || !devEui || exporting) {
			return;
		}

		exporting = true;
		exportError = null;

		try {
			const requestRange = resolveCsvRequestRange(csvRange, timeZone);
			const rows = await fetchCsvRows(requestRange);

			if (rows.length === 0) {
				exportError = m.devices_export_no_data();
				toast.add({ tone: 'info', message: exportError });
				return;
			}

			downloadCsv(rows, {
				locationName,
				devEui,
				rangeLabel: formatCsvRangeLabel(requestRange, timeZone),
				timeZone
			});

			toast.add({
				tone: 'success',
				message: m.devices_export_success({ count: String(rows.length) })
			});
			open = false;
		} catch (error) {
			console.error('Failed to export device telemetry as CSV:', error);
			exportError = m.devices_export_failed();
			toast.add({ tone: 'danger', message: exportError });
		} finally {
			exporting = false;
		}
	}
</script>

<CwButton
	id="device-csv-export-open-button"
	variant={prominent ? 'primary' : 'secondary'}
	size={prominent ? 'md' : 'sm'}
	disabled={disabled || !app.accessToken || !devEui}
	onclick={openDialog}
>
	<Icon src={DOWNLOAD_ICON} alt="" class="h-4 w-4" />
	{prominent ? m.devices_csv_export_action() : m.devices_csv_export()}
</CwButton>

<!-- No way out while an export runs: CwDialog's own × closes it before
     `onclose` is called, so it is hidden rather than vetoed. -->
<CwDialog
	bind:open
	title={m.devices_export_dialog_title()}
	hideClose={exporting}
	closeOnBackdrop={!exporting}
	closeOnEscape={!exporting}
	onclose={closeDialog}
>
	<div class="csv-export-dialog">
		<CwDateTimeRangePicker
			locale={getIntlLocale()}
			mode="range"
			granularity="day"
			includeTime={false}
			bind:value={csvRange}
			maxDate={new Date()}
			labels={cwDateTimeRangePickerLabels()}
		/>

		<p class="csv-export-dialog__hint">
			{m.devices_export_timezone_hint({ timeZone })}
		</p>

		{#if exportError}
			<p class="csv-export-dialog__error">{exportError}</p>
		{/if}
	</div>
	{#snippet actions()}
		<CwButton
			id="device-csv-export-cancel-button"
			variant="secondary"
			disabled={exporting}
			onclick={closeDialog}
		>
			{m.action_cancel()}
		</CwButton>
		<CwButton
			id="device-csv-export-download-button"
			variant="primary"
			loading={exporting}
			onclick={handleCsvDownload}
		>
			{m.action_download()} CSV
		</CwButton>
	{/snippet}
</CwDialog>

<style>
	.csv-export-dialog {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
	}

	.csv-export-dialog__hint,
	.csv-export-dialog__error {
		margin: 0;
		font-size: 0.875rem;
		line-height: 1.5;
	}

	.csv-export-dialog__hint {
		color: var(--cw-text-muted, #6b7280);
	}

	.csv-export-dialog__error {
		color: var(--cw-tone-danger-text);
	}
</style>
