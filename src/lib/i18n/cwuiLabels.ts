/**
 * Localized label builders for `@cropwatchdevelopment/cwui` components.
 *
 * CWUI components keep their text out of the component and accept a `labels`
 * prop (English defaults). These builders translate that surface via Paraglide
 * so every call site is a one-liner: `labels={cwDataTableLabels()}`.
 *
 * Call the builder INSIDE the template (e.g. `labels={cwDataTableLabels()}`) so
 * it re-evaluates on locale change, exactly like a bare `m.key()` call.
 */
import type { Component } from 'svelte';
import { CW_EMPTY_VALUE } from '@cropwatchdevelopment/cwui';
import { m } from '#lib/paraglide/messages.js';
import type {
	CwAboveBelowChartLabels,
	CwCalendar,
	CwDropdown,
	CwInput,
	CwLocationCard,
	CwMultiSelect,
	CwSearchInput,
	CwSensorCard,
	CwSideNav,
	CwThemePicker,
	CwDataTableLabels,
	CwResponsiveLineChartLabels,
	CwDonutChartLabels,
	CwStackedBarChartLabels,
	CwHeatmapLabels,
	CwPPFDChartLabels,
	CwVPDChartLabels,
	CwOfflineOverlayLabels,
	CwCalendarScrollLabels,
	CwDateTimeRangePickerLabels,
	CwCopyLabels,
	CwFieldStatusLabels,
	CwStatCardLabels,
	CwTimePickerLabels,
	CwWindCompassLabels
} from '@cropwatchdevelopment/cwui';

export function cwDataTableLabels(): CwDataTableLabels {
	return {
		searchPlaceholder: m.cwui_table_search(),
		loading: m.cwui_table_loading(),
		loadingMore: m.cwui_table_loading_more(),
		noSort: m.cwui_table_no_sort(),
		sortAscOption: (header) => m.cwui_table_sort_asc({ header }),
		sortDescOption: (header) => m.cwui_table_sort_desc({ header }),
		pageSizeOption: (n) => m.cwui_table_page_size({ n }),
		pageSizeBatchOption: (n) => m.cwui_table_page_size_batch({ n }),
		toolbarMenu: m.cwui_table_toolbar_menu(),
		columnsSettings: m.cwui_table_columns_settings(),
		refresh: m.cwui_table_refresh(),
		actions: m.cwui_table_actions(),
		errorPrefix: (message) => m.cwui_table_error_prefix({ message }),
		errorTitle: m.cwui_table_error_title(),
		retry: m.cwui_table_retry(),
		empty: m.cwui_table_empty(),
		noResults: (query) => m.cwui_table_no_results({ query }),
		ungrouped: m.cwui_table_ungrouped(),
		genericError: m.cwui_table_generic_error(),
		loadMoreError: m.cwui_table_load_more_error(),
		groupCount: (count) => m.cwui_table_group_count({ count }),
		paginationRange: (from, to, total) => m.cwui_table_range({ from, to, total }),
		virtualRange: (from, to, total) => m.cwui_table_range({ from, to, total }),
		virtualRangeLoaded: (from, to) => m.cwui_table_range_loaded({ from, to }),
		loadInterrupted: m.cwui_table_load_interrupted(),
		scrollToLoadMore: m.cwui_table_scroll_to_load_more(),
		allRowsLoaded: (total) => m.cwui_table_all_rows_loaded({ total }),
		allLoadedVisible: m.cwui_table_all_loaded_visible(),
		previousPage: m.cwui_table_previous_page(),
		nextPage: m.cwui_table_next_page(),
		pageOf: (page, totalPages) => m.cwui_table_page_of({ page, totalPages }),
		columnSettingsCopy: m.cwui_table_column_settings_copy(),
		visibleColumns: m.cwui_table_visible_columns(),
		selectAtLeastOne: m.cwui_table_select_at_least_one(),
		close: m.cwui_table_close(),
		resetToDefault: m.cwui_table_reset_default(),
		save: m.cwui_table_save()
	};
}

export function cwResponsiveLineChartLabels(): CwResponsiveLineChartLabels {
	return {
		range1h: m.cwui_chart_range_1h(),
		range24h: m.cwui_chart_range_24h(),
		range7d: m.cwui_chart_range_7d(),
		rangeGroupAria: m.cwui_chart_range_group_aria(),
		toggleThemeAria: m.cwui_chart_toggle_theme_aria(),
		sensorsOnOf: (on, total) => m.cwui_chart_sensors_on_of({ on, total }),
		anomaly: m.cwui_chart_anomaly(),
		dataGap: m.cwui_chart_data_gap(),
		noSignal: m.cwui_chart_no_signal(),
		zoomHint: m.cwui_chart_zoom_hint(),
		statMin: m.cwui_chart_stat_min(),
		statAvg: m.cwui_chart_stat_avg(),
		statMax: m.cwui_chart_stat_max(),
		axisLeftShort: m.cwui_chart_axis_left_short(),
		axisRightShort: m.cwui_chart_axis_right_short(),
		axisLeft: m.cwui_chart_axis_left(),
		axisRight: m.cwui_chart_axis_right(),
		chart: m.cwui_chart_chart(),
		seriesSummary: (label, min, avg, max, latest) =>
			m.cwui_chart_series_summary({ label, min, avg, max, latest }),
		keyboardHint: m.cwui_chart_keyboard_hint(),
		loading: m.cwui_chart_loading(),
		lastSensorTitle: () => m.cwui_chart_last_sensor(),
		hideSeries: (label) => m.cwui_chart_hide_series({ label }),
		showSeries: (label) => m.cwui_chart_show_series({ label })
	};
}

export function cwDonutChartLabels(): CwDonutChartLabels {
	return {
		ariaLabel: m.cwui_donut_aria(),
		total: m.cwui_donut_total(),
		ofTotal: (total) => m.cwui_donut_of_total({ total }),
		segmentLabel: (label, value) => m.cwui_donut_segment({ label, value }),
		loading: m.cwui_chart_loading_short()
	};
}

export function cwStackedBarChartLabels(): CwStackedBarChartLabels {
	return {
		ariaLabel: m.cwui_stacked_bar_aria(),
		total: m.cwui_stacked_bar_total(),
		barLabel: (label, total) => m.cwui_stacked_bar_bar({ label, total }),
		loading: m.cwui_chart_loading_short()
	};
}

export function cwHeatmapLabels(): CwHeatmapLabels {
	return {
		title: m.cwui_heatmap_title(),
		noData: m.cwui_heatmap_no_data(),
		loading: m.cwui_heatmap_loading(),
		summary: ({ title, days, min, max }) => m.cwui_heatmap_summary({ title, days, min, max })
	};
}

export function cwPpfdChartLabels(): CwPPFDChartLabels {
	return {
		eyebrow: m.cwui_ppfd_eyebrow(),
		heading: m.cwui_ppfd_heading(),
		headingWithPlant: (plant) => m.cwui_ppfd_heading_plant({ plant }),
		currentPpfd: m.cwui_ppfd_current(),
		current: m.cwui_ppfd_current_marker(),
		dliReading: m.cwui_ppfd_dli_reading(),
		dliStat: m.cwui_ppfd_dli_stat(),
		targetRange: m.cwui_ppfd_target_range(),
		status: m.cwui_ppfd_status(),
		tooLow: m.cwui_ppfd_too_low(),
		tooHigh: m.cwui_ppfd_too_high(),
		optimal: m.cwui_ppfd_optimal(),
		insideBand: m.cwui_ppfd_inside_band(),
		deltaBelow: (amount, unit) => m.cwui_ppfd_delta_below({ amount, unit }),
		deltaAbove: (amount, unit) => m.cwui_ppfd_delta_above({ amount, unit }),
		updated: (when) => m.cwui_ppfd_updated({ when }),
		low: m.cwui_ppfd_low(),
		optimalZone: m.cwui_ppfd_optimal_zone(),
		high: m.cwui_ppfd_high(),
		loading: m.cwui_ppfd_loading()
	};
}

/** The soil board panel; its status chips reuse the crop targets card's wording. */
export function cwAboveBelowChartLabels(): CwAboveBelowChartLabels {
	return {
		title: m.cwui_above_below_title(),
		light: m.cwui_above_below_light(),
		air: m.cwui_above_below_air(),
		ground: m.cwui_above_below_ground(),
		groundLevel: m.cwui_above_below_ground_level(),
		ppfdNow: m.cwui_above_below_ppfd_now(),
		ppfdPeak: m.cwui_above_below_ppfd_peak(),
		dliToday: m.cwui_above_below_dli_today(),
		dliGoal: (crop) =>
			crop ? m.cwui_above_below_dli_goal_crop({ crop }) : m.cwui_above_below_dli_goal(),
		low: m.cwui_above_below_low(),
		average: m.cwui_above_below_average(),
		high: m.cwui_above_below_high(),
		target: (range) => m.cwui_above_below_target({ range }),
		legend: m.cwui_above_below_legend(),
		legendNow: m.cwui_above_below_legend_now(),
		legendAverage: m.cwui_above_below_legend_average(),
		legendRange: m.cwui_above_below_legend_range(),
		legendTarget: (crop) =>
			crop ? m.cwui_above_below_legend_target_crop({ crop }) : m.cwui_above_below_legend_target(),
		statusTooLow: m.soil_target_status_too_low(),
		statusLow: m.soil_target_status_low(),
		statusOptimal: m.soil_target_status_optimal(),
		statusHigh: m.soil_target_status_high(),
		statusTooHigh: m.soil_target_status_too_high(),
		yesterday: m.cwui_above_below_yesterday(),
		dayAverage: m.cwui_above_below_day_average(),
		nightAverage: m.cwui_above_below_night_average(),
		dayNightDifference: m.cwui_above_below_day_night_difference()
	};
}

export function cwVpdChartLabels(): CwVPDChartLabels {
	return {
		caption: m.cwui_vpd_caption(),
		zones: {
			wet: m.cwui_vpd_zone_wet(),
			humid: m.cwui_vpd_zone_humid(),
			balanced: m.cwui_vpd_zone_balanced(),
			optimal: m.cwui_vpd_zone_optimal(),
			firm: m.cwui_vpd_zone_firm(),
			dry: m.cwui_vpd_zone_dry(),
			stress: m.cwui_vpd_zone_stress()
		},
		cellAriaLabel: ({ temperatureC, humidity, vpd, unit, zoneLabel, inTarget, isCurrent }) =>
			m.cwui_vpd_cell({ t: temperatureC, h: humidity, vpd, unit, zone: zoneLabel }) +
			(inTarget ? m.cwui_vpd_cell_in_target() : '') +
			(isCurrent ? m.cwui_vpd_cell_current() : ''),
		roomVpd: (temperature, humidity) => m.cwui_vpd_room({ temperature, humidity }),
		target: m.cwui_vpd_target(),
		onTarget: m.cwui_vpd_on_target(),
		offTarget: m.cwui_vpd_off_target(),
		inTargetBand: m.cwui_vpd_in_target_band(),
		now: m.cwui_vpd_now(),
		loading: m.cwui_vpd_loading()
	};
}

export function cwOfflineOverlayLabels(): CwOfflineOverlayLabels {
	return {
		title: m.cwui_offline_title(),
		message: m.cwui_offline_message(),
		retryLabel: m.cwui_offline_retry(),
		footnote: m.cwui_offline_footnote(),
		helpTitle: m.cwui_offline_help_title(),
		helpItemWifi: m.cwui_offline_help_wifi(),
		helpItemRouter: m.cwui_offline_help_router(),
		helpItemMobileData: m.cwui_offline_help_mobile(),
		reconnectedTitle: m.cwui_offline_reconnected_title(),
		reconnectedSubtitle: m.cwui_offline_reconnected_subtitle(),
		stillOffline: m.cwui_offline_still_offline()
	};
}

export function cwCalendarScrollLabels(): CwCalendarScrollLabels {
	return {
		ariaLabel: m.cwui_cal_aria(),
		today: m.cwui_cal_today(),
		dataAvailable: m.cwui_cal_data_available(),
		noData: m.cwui_cal_no_data(),
		rowAriaLabel: (key, status) => m.cwui_cal_row_aria({ key, status }),
		actionsAriaLabel: (key) => m.cwui_cal_actions_aria({ key }),
		contentPlaceholder: m.cwui_cal_content_placeholder(),
		noDataForDate: m.cwui_cal_no_data_for_date(),
		emptyTitle: m.cwui_cal_empty_title(),
		emptyCopy: m.cwui_cal_empty_copy()
	};
}

/**
 * The names of the status bar inside the left edge of every CWUI form control
 * (screen readers read them; `statusValid` is also the tooltip of `valid`).
 */
export function cwFieldStatusLabels(): CwFieldStatusLabels {
	return {
		statusError: m.cwui_field_status_error(),
		statusValid: m.cwui_field_status_valid(),
		statusInfo: m.cwui_field_status_info()
	};
}

export function cwDateTimeRangePickerLabels(): CwDateTimeRangePickerLabels {
	return {
		placeholder: m.cwui_dtr_placeholder(),
		dialog: m.cwui_dtr_dialog(),
		previous: m.cwui_dtr_previous(),
		next: m.cwui_dtr_next(),
		time: m.cwui_dtr_time(),
		startTime: m.cwui_dtr_start_time(),
		endTime: m.cwui_dtr_end_time(),
		cancel: m.cwui_dtr_cancel(),
		set: m.cwui_dtr_set(),
		hours: m.cwui_dtr_hours(),
		minutes: m.cwui_dtr_minutes(),
		...cwFieldStatusLabels()
	};
}

export function cwTimePickerLabels(): CwTimePickerLabels & CwFieldStatusLabels {
	return {
		clock24: m.cwui_time_clock24(),
		group: m.cwui_time_group(),
		hour: m.cwui_time_hour(),
		minute: m.cwui_time_minute(),
		hourInput: m.cwui_time_hour_input(),
		minuteInput: m.cwui_time_minute_input(),
		decreaseHour: m.cwui_time_decrease_hour(),
		increaseHour: m.cwui_time_increase_hour(),
		decreaseMinute: m.cwui_time_decrease_minute(),
		increaseMinute: m.cwui_time_increase_minute(),
		display12: m.cwui_time_display12(),
		...cwFieldStatusLabels()
	};
}

export function cwWindCompassLabels(): CwWindCompassLabels {
	const cardinals = m.cwui_wind_cardinals().split(',');
	const [cn, ce, cs, cw] = m.cwui_wind_cardinal_letters().split(',');
	const beaufortNames = m.cwui_wind_beaufort_names().split(',');
	return {
		eyebrow: m.cwui_wind_eyebrow(),
		headingFallback: m.cwui_wind_heading_fallback(),
		heading: (location) => m.cwui_wind_heading({ location }),
		beaufortPill: (force, label) => m.cwui_wind_pill({ force, label }),
		readingLabel: (word) => m.cwui_wind_reading({ word }),
		updatedLabel: (formatted) => m.cwui_wind_updated({ formatted }),
		conventionFrom: m.cwui_wind_from(),
		conventionTo: m.cwui_wind_to(),
		statDirection: m.cwui_wind_stat_direction(),
		statHeading: (word) => m.cwui_wind_stat_heading({ word }),
		statSpeed: m.cwui_wind_stat_speed(),
		statBeaufort: m.cwui_wind_stat_beaufort(),
		statBeaufortValue: (force, label) => m.cwui_wind_stat_beaufort_value({ force, label }),
		statConditions: m.cwui_wind_stat_conditions(),
		cardinals,
		cardinalLetters: { n: cn, e: ce, s: cs, w: cw },
		beaufortNames,
		srWind: (word, direction, cardinal) => m.cwui_wind_sr_wind({ word, direction, cardinal }),
		srSpeed: (speed) => m.cwui_wind_sr_speed({ speed }),
		srBeaufort: (force, label) => m.cwui_wind_sr_beaufort({ force, label }),
		loading: m.cwui_wind_loading()
	};
}

export function cwStatCardLabels(): CwStatCardLabels {
	return {
		min: m.stat_min(),
		avg: m.stat_avg(),
		max: m.stat_max(),
		count: m.stat_count(),
		median: m.stat_median(),
		stdDev: m.stat_stdDev(),
		range: m.stat_range(),
		aboveAvg: m.stat_aboveAvg(),
		belowAvg: m.stat_belowAvg(),
		atAvg: m.stat_atAvg(),
		showDetails: m.common_show_details(),
		hideDetails: m.common_hide_details()
	};
}

export function cwCopyLabels(): CwCopyLabels {
	return {
		copy: m.cwui_copy_copy(),
		copied: m.cwui_copy_copied(),
		copiedFeedback: m.cwui_copy_feedback(),
		failedFeedback: m.cwui_copy_failed()
	};
}

// The components below don't export a named labels type, so derive it from props.
type LabelsOf<C> =
	C extends Component<infer P, object, string>
		? NonNullable<(P & { labels?: unknown })['labels']>
		: never;

export function cwSensorCardLabels(): LabelsOf<typeof CwSensorCard> {
	return {
		error: m.cwui_sensor_error(),
		details: m.common_details(),
		noDetails: m.cwui_sensor_no_details(),
		noValue: CW_EMPTY_VALUE,
		lastSeen: m.cwui_sensor_last_seen(),
		ago: m.cwui_sensor_ago()
	};
}

export function cwLocationCardLabels(name: string): LabelsOf<typeof CwLocationCard> {
	return {
		online: m.status_online(),
		offline: m.status_offline(),
		warning: m.status_warning(),
		loading: m.status_loading(),
		viewLocation: m.cwui_location_view({ name })
	};
}

export function cwInputLabels(): LabelsOf<typeof CwInput> {
	return {
		clear: m.cwui_input_clear(),
		showPassword: m.cwui_input_show_password(),
		hidePassword: m.cwui_input_hide_password(),
		increase: m.cwui_input_increase(),
		decrease: m.cwui_input_decrease(),
		...cwFieldStatusLabels()
	};
}

export function cwDropdownLabels(): LabelsOf<typeof CwDropdown> {
	return { empty: m.cwui_select_empty(), ...cwFieldStatusLabels() };
}

export function cwMultiSelectLabels(): LabelsOf<typeof CwMultiSelect> {
	return {
		remove: m.cwui_multi_remove({ label: '{label}' }),
		more: m.cwui_multi_more({ count: '{count}' }),
		selectAllInGroup: m.cwui_multi_select_all_group({ group: '{group}' }),
		clearAllInGroup: m.cwui_multi_clear_all_group({ group: '{group}' }),
		empty: m.cwui_select_empty(),
		...cwFieldStatusLabels()
	};
}

export function cwSearchInputLabels(): LabelsOf<typeof CwSearchInput> {
	return {
		noResults: m.cwui_search_no_results(),
		error: m.cwui_search_error(),
		clear: m.cwui_input_clear(),
		...cwFieldStatusLabels()
	};
}

export function cwThemePickerLabels(): LabelsOf<typeof CwThemePicker> {
	return {
		trigger: m.cwui_theme_trigger(),
		menu: m.cwui_theme_menu(),
		light: m.cwui_theme_light(),
		dark: m.cwui_theme_dark(),
		system: m.cwui_theme_system()
	};
}

export function cwSideNavLabels(): LabelsOf<typeof CwSideNav> {
	return {
		close: m.cwui_sidenav_close(),
		collapse: m.cwui_sidenav_collapse(),
		expand: m.cwui_sidenav_expand()
	};
}

export function cwCalendarLabels(): LabelsOf<typeof CwCalendar> {
	return {
		previousMonth: m.cwui_cal_previous_month(),
		nextMonth: m.cwui_cal_next_month()
	};
}
