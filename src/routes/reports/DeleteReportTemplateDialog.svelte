<script lang="ts">
	import { apiErrorMessage } from '#lib/api/api-error.ts';
	import { getServices } from '#lib/services/context.ts';
	import { CwButton, CwDialog, useCwToast } from '@cropwatchdevelopment/cwui';
	import { m } from '#lib/paraglide/messages.js';

	interface Props {
		templateId: number;
		reportName: string;
		onDeleted?: (templateId: number) => void | Promise<void>;
		/** The dialog has closed: cancelled, dismissed, or the report is gone. */
		onClosed?: () => void;
	}

	// Opens as it mounts: the page mounts it when Delete is picked in a row's menu
	// and unmounts it on `onClosed`.
	let { templateId, reportName, onDeleted, onClosed }: Props = $props();

	const toast = useCwToast();
	const { reports } = getServices();
	let open = $state(true);
	let deleting = $state(false);

	function closeDialog() {
		open = false;
		onClosed?.();
	}

	async function handleDelete() {
		if (deleting) return;
		deleting = true;

		try {
			await reports.deleteReportTemplate(templateId);
			open = false;
			await onDeleted?.(templateId);
			toast.add({
				tone: 'success',
				message: m.reports_new_deleted_success({ name: reportName }),
				duration: 4000,
				dismissible: true
			});
			onClosed?.();
		} catch (error) {
			toast.add({
				tone: 'danger',
				message: apiErrorMessage(error, m.reports_new_delete_failed()),
				duration: 5000,
				dismissible: true
			});
		} finally {
			deleting = false;
		}
	}
</script>

<CwDialog bind:open title={m.reports_new_delete_template()} onclose={onClosed}>
	<p>{m.reports_new_delete_confirmation({ name: reportName })}</p>

	{#snippet actions()}
		<div class="reports-new-delete-dialog__actions">
			<CwButton
				id={`report-delete-${templateId}-cancel-button`}
				variant="secondary"
				size="md"
				disabled={deleting}
				onclick={closeDialog}
			>
				{m.action_cancel()}
			</CwButton>
			<CwButton
				id={`report-delete-${templateId}-delete-button`}
				variant="danger"
				size="md"
				loading={deleting}
				disabled={deleting}
				onclick={handleDelete}
			>
				{m.action_delete()}
			</CwButton>
		</div>
	{/snippet}
</CwDialog>

<style>
	.reports-new-delete-dialog__actions {
		display: flex;
		justify-content: flex-end;
		gap: var(--cw-space-1);
	}

	@media (max-width: 639px) {
		.reports-new-delete-dialog__actions {
			flex-direction: column;
		}
	}
</style>
