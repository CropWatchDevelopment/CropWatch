/** Every CWUI form control that shows a status bar, by its root class. */
const CONTROLS =
	'.cw-input, .cw-textarea, .cw-dropdown, .cw-multiselect, .cw-date-picker, .cw-time-picker, .cw-listbox';

/**
 * The error a CWUI form control shows for `element` (the control or anything
 * inside it), or null when it shows none. CWUI keeps the message in the
 * tooltip of the status bar at the control's left edge, not under the field.
 */
export function fieldError(element: Element | null | undefined): string | null {
	const status = element?.closest(CONTROLS)?.querySelector('.cw-field-status');
	if (!status?.querySelector('.cw-field-status__button--danger')) return null;
	return status.querySelector('[role="tooltip"]')?.textContent?.trim() ?? null;
}
