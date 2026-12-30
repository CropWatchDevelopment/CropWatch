import type { CwDevice } from '../interfaces/CwDevice.interface.ts';
import type { CwDeviceOwner } from '../interfaces/CwDeviceOwner.interface.ts';
import type { CwDeviceType } from '../interfaces/CwDeviceTypeDto.interface.ts';

export interface LoginRequest {
	email: string;
	password: string;
}

export interface LoginResponse {
	message: string;
	data?: Record<string, unknown>;
	result?: {
		accessToken?: string;
		expires_at_datetime?: string;
		[key: string]: unknown;
	};
	[key: string]: unknown;
}

export interface ProfileDto {
	id: string;
	email: string | null;
	username: string | null;
	full_name: string | null;
	website: string | null;
	employer: string | null;
	phone_number: string | null;
	avatar_url?: string | null;
	[key: string]: unknown;
}

export interface PushRecipientCandidateDto {
	userId: string;
	displayName: string;
	pushEnabled: boolean;
}

/** One device the signed-in account receives push alerts on. */
export interface PushDeviceDto {
	/** SHA-256 hex of the device's FCM token (see `pushDeviceId`). */
	id: string;
	deviceLabel: string | null;
	createdAt: string | null;
	lastSeenAt: string | null;
}

export interface RegisterPushTokenRequest {
	token: string;
	deviceLabel?: string | null;
}

export interface RefreshPushTokenRequest {
	token: string;
	/** The token this browser had before, when Firebase has issued a new one. */
	previousToken?: string;
	deviceLabel?: string | null;
}

export interface AccountRemovalChallengeDto {
	question: string;
	token: string;
}

export interface RequestAccountRemovalRequest {
	email: string;
	message?: string;
	answer: number;
	token: string;
}

export interface UpdateProfileRequest {
	full_name?: string | null;
	username?: string | null;
	website?: string | null;
	employer?: string | null;
	phone_number?: string | null;
}

export interface UpdateEmailRequest {
	email: string;
}

export type LegalDocumentKind = 'privacy_policy' | 'terms_of_service' | 'eula';

export interface LegalDocumentStatusDto {
	kind: LegalDocumentKind;
	current_version: number;
	url: string;
	effective_at: string;
	accepted_version: number | null;
	accepted_at: string | null;
	needs_acceptance: boolean;
}

export interface LegalStatusDto {
	needs_acceptance: boolean;
	documents: LegalDocumentStatusDto[];
}

export interface AcceptLegalRequest {
	kinds: LegalDocumentKind[];
}

export interface WhatsNewStatusDto {
	current_release: number;
	seen_release: number | null;
	show: boolean;
}

export interface EmailChangeResponse {
	pending: boolean;
	message?: string;
}

export type ThemePreference = 'light' | 'dark' | 'system';
export type TemperatureUnit = 'celsius' | 'fahrenheit' | 'kelvin';
export type WeightUnit = 'kg' | 'lb';
export type EcUnit = 'ms_cm' | 'ds_cm' | 'us_cm';
export type WaterLevelUnit = 'cm' | 'mm' | 'inch' | 'foot' | 'meter' | 'yard';

export interface PreferencesDto {
	user_id: string;
	theme: ThemePreference | null;
	temperature_unit: TemperatureUnit | null;
	weight_unit: WeightUnit | null;
	ec_unit: EcUnit | null;
	water_level_unit: WaterLevelUnit | null;
	timezone: string | null;
	distance_unit: string | null;
	area_unit: string | null;
	soil_moisture_unit: string | null;
	pressure_unit: string | null;
	rainfall_unit: string | null;
	wind_speed_unit: string | null;
	co2_unit: string | null;
	date_format: string | null;
	time_format: string | null;
	/** Missing from an API older than this app. */
	language?: string | null;
	created_at?: string;
	updated_at?: string;
}

export interface UpdatePreferencesRequest {
	theme?: ThemePreference | null;
	temperature_unit?: TemperatureUnit | null;
	weight_unit?: WeightUnit | null;
	ec_unit?: EcUnit | null;
	water_level_unit?: WaterLevelUnit | null;
	timezone?: string | null;
	distance_unit?: string | null;
	area_unit?: string | null;
	soil_moisture_unit?: string | null;
	pressure_unit?: string | null;
	rainfall_unit?: string | null;
	wind_speed_unit?: string | null;
	co2_unit?: string | null;
	date_format?: string | null;
	time_format?: string | null;
	language?: string | null;
}

export type DeviceOwnerDto = CwDeviceOwner;

export type DeviceTypeDto = CwDeviceType;

export interface DeviceDto extends CwDevice {
	/** Only on a single device (GET /devices/:dev_eui): the list has just the `type` id. */
	cw_device_type: DeviceTypeDto;
	cw_locations?: Record<string, unknown> | Array<Record<string, unknown>>;
	cw_device_owners?: DeviceOwnerDto[];
	/** The caller may add, edit and delete notes on this device (User level or above). */
	can_write_notes?: boolean;
	/** Device licenses attached to this device (empty array = unlicensed). */
	device_licenses?: { id: number }[];
}

/** When a crop target applies: daylight only, night only, or at any time. */
export type CropTargetPeriod = 'all' | 'day' | 'night';

/** GET /crops — a crop a soil sensor can be set to (the picker's options). */
export interface CropTypeDto {
	id: number;
	code: string;
	name_en: string;
	name_ja: string;
	category: string;
	cultivation: 'greenhouse' | 'open_field' | 'both' | string;
	sort_order: number;
}

/**
 * A crop's growing target for one metric and period: the optimal band
 * [optimal_min, optimal_max] inside the stress limits [min_value, max_value].
 * Any bound may be null (no defensible value).
 */
export interface CropTargetDto {
	/** soil_temperature, soil_water_tension, soil_moisture, soil_ec, soil_ec_1to5, soil_ph, air_temperature, air_humidity, co2, ppfd, dli or vpd. */
	metric: string;
	period: CropTargetPeriod;
	unit: string;
	min_value: number | null;
	optimal_min: number | null;
	optimal_max: number | null;
	max_value: number | null;
	notes: string | null;
	sources: string[];
}

/** GET /crops/{id} — one crop with all of its targets. */
export interface CropTypeDetailDto extends CropTypeDto {
	notes: string | null;
	is_active: boolean;
	targets: CropTargetDto[];
}

/**
 * GET /location-groups, GET /device-groups — a group a location or device can
 * be put in. Locations and devices have separate pools. Lists hold the groups
 * the caller created plus those on locations/devices the caller can open (staff:
 * every group). Locations and devices still send and receive `group` as its name.
 */
export interface GroupDto {
	id: number;
	name: string;
	/** The organization the group belongs to (one group per name per org). */
	org_id: string | null;
	/** The caller may rename or delete it (its creator, the org's owner/managers, or staff). */
	can_manage: boolean;
}

export type AiReportType = 'daily' | 'weekly';

/** One "what this value means" line per measurement, written by the rules engine. */
export interface AiRecommendationDetailDto {
	metric: string;
	period: CropTargetPeriod;
	/** 0 ok, 1 close to target, 2 needs attention, 3 outside safe limits; null when not judged. */
	severity?: number | null;
	what_ja?: string;
	what_en?: string;
	ja: string;
	en: string;
}

/** A finding's text in one language, laid out by the app as a table row and an action. */
export interface AiFindingTextDto {
	what: string;
	/** The low or high end (p10/p90), or the day total for DLI; null for a sensor fault. */
	value: string | null;
	average: string | null;
	target: string | null;
	action_title: string;
	action: string;
	/** Set when another action covers this finding (heating lowers night humidity). */
	note: string | null;
	/** Weekly reports: on how many days it was off. */
	days_off: string | null;
}

/** How to show a finding; written with the report, deterministic. */
export interface AiFindingDisplayDto {
	/** low_end_below / peak_above: the low or high end is off while the average is on target. */
	status: 'below' | 'above' | 'low_end_below' | 'peak_above' | 'invalid' | string;
	/** Which end `value` is, when an average is shown. */
	kind: 'low' | 'high' | null;
	ja: AiFindingTextDto;
	en: AiFindingTextDto;
}

/** Something to act on; every number comes from the rules engine, never the model. */
export interface AiRecommendationFindingDto {
	metric: string;
	period: CropTargetPeriod;
	/** 2 needs attention, 3 outside safe limits. */
	severity: number;
	kind: 'target' | 'sensor' | string;
	action: string;
	value?: number | null;
	mean?: number | null;
	direction?: 'low' | 'high' | null;
	/** Absent on reports written before the display format. */
	display?: AiFindingDisplayDto;
}

/**
 * GET /devices/{dev_eui}/ai-recommendations — a soil sensor's daily or weekly
 * growing-environment report from the CropWatch AI worker (Japanese and English).
 */
export interface AiRecommendationDto {
	id: number;
	dev_eui: string;
	report_type: AiReportType;
	/** First local day covered, YYYY-MM-DD. */
	period_start: string;
	/** Last local day covered (inclusive), YYYY-MM-DD. */
	period_end: string;
	timezone: string;
	status: 'good' | 'action' | 'insufficient_data' | string;
	/** 0 ok, 1 close to target, 2 needs attention, 3 outside safe limits. */
	max_severity: number;
	headline_ja: string;
	body_ja: string;
	headline_en: string;
	body_en: string;
	findings: AiRecommendationFindingDto[];
	details: AiRecommendationDetailDto[];
	/** llm: phrased by the local model and validated; template: fixed text. */
	text_source: 'llm' | 'template' | string;
	created_at: string;
	updated_at: string;
}

/**
 * DELETE /devices/{dev_eui}. `complete: false` means the data purge paused on
 * the API's per-request time budget and the device still exists — call again.
 */
export interface DeleteDeviceResultDto {
	dev_eui: string;
	complete: boolean;
	/** Sensor-data rows removed by this call's batched purge. */
	purgedRows: number;
	/** Per-table counts from the final delete (only when complete). */
	deleted?: Record<string, number>;
}

/** GET /locations/{id}/delete-preflight — owner-only; 403/404 for everyone else. */
export interface LocationDeletePreflightDto {
	location_id: number;
	/** Devices still in the location; it can only be deleted at 0. */
	device_count: number;
}

/** DELETE /locations/{id} — refused with 409 while the location has devices. */
export interface DeleteLocationResultDto {
	location_id: number;
}

export interface CreateDeviceOwnerRequest {
	user_id: string;
	permission_level: number;
	dev_eui?: string;
	owner_id?: number | null;
	[key: string]: unknown;
}

export interface CreateDeviceRequest extends Partial<CwDevice> {
	dev_eui: string;
	name: string;
	type?: number | null;
	location_id?: number | null;
	/** Unassigned device license consumed by the create (required for non-staff). */
	license_id?: number;
	cw_device_owners?: CreateDeviceOwnerRequest[];
}

export type UpdateDeviceRequest = Partial<CreateDeviceRequest>;

export interface DevicePrimaryDataDto {
	dev_eui: string;
	created_at: string;
	name?: string;
	location_id?: number | null;
	location_name?: string;
	group?: string | null;
	co2?: number | null;
	humidity?: number | null;
	temperature_c?: number | null;
	/** Every gateway's latest reading of the device (GET /devices/location/:id only). */
	gateway_signals?: DeviceGatewaySignalDto[];
	[key: string]: unknown;
}

/** One gateway's latest reading of a device, without the gateway's identity. */
export interface DeviceGatewaySignalDto {
	rssi: number | null;
	snr: number | null;
	last_update: string | null;
}

export interface DeviceStatusSummary {
	online: number;
	offline: number;
	[key: string]: unknown;
}

export interface PaginatedResponse<T> {
	data: T[];
	total: number;
	[key: string]: unknown;
}

export type ListOrPaginatedResponse<T> = T[] | PaginatedResponse<T>;

export interface TimeRangeQuery {
	start?: string | Date;
	end?: string | Date;
	timezone?: string;
}

export interface PaginationQuery {
	skip?: number;
	take?: number;
}

export interface DeviceListQuery extends PaginationQuery {
	dev_eui?: string;
	group?: string;
	name?: string;
	location?: string;
}

export interface DeviceDataWithinRangeQuery extends PaginationQuery {
	start?: string | Date;
	end?: string | Date;
	timezone?: string;
}

export interface LatestPrimaryDataQuery extends PaginationQuery {
	dev_eui?: string;
	group?: string;
	locationGroup?: string;
	location?: string;
	name?: string;
}

export interface DashboardQuery extends PaginationQuery {
	group?: string;
	locationGroup?: string;
	location?: string;
	name?: string;
}

export interface DashboardDeviceType {
	id: number;
	name: string;
	data_table_v2: string;
	primary_data_v2: string;
	secondary_data_v2: string;
	default_upload_interval: number | null;
}

export interface DashboardLocation {
	location_id: number;
	name: string;
	group: string | null;
}

export interface DashboardLatest {
	created_at: string | null;
	primary: number | string | boolean | null;
	secondary: number | string | boolean | null;
}

/** A rule alarm a device was in at one of its readings (`alerts` on device data rows). */
export interface ReadingAlertDto {
	template_id: number;
	/** null when the rule has since been deleted. */
	rule_name: string | null;
	triggered_at: string;
	reset_at: string | null;
}

export interface DashboardRow {
	dev_eui: string;
	name: string;
	group: string | null;
	upload_interval: number | null;
	last_data_updated_at: string | null;
	/** Device-reported fault string; non-empty means the sensor needs attention. */
	error_status: string | null;
	device_type: DashboardDeviceType;
	location: DashboardLocation | null;
	latest: DashboardLatest | null;
	/** The caller may add notes to this device (User level or above). */
	can_write_notes?: boolean;
}

export interface DashboardPage {
	rows: DashboardRow[];
	total: number;
	skip: number;
	take: number;
}

export interface DashboardLocationGroup {
	key: string;
	location: DashboardLocation | null;
	devices: DashboardRow[];
}

export interface DashboardLocationPage {
	groups: DashboardLocationGroup[];
	total: number;
	skip: number;
	take: number;
}

export interface SensorTimeSeriesPoint {
	created_at: string;
	dev_eui: string;
	[key: string]: unknown;
}

export interface WaterDataPoint extends SensorTimeSeriesPoint {
	id: number;
}

export interface TrafficDataPoint extends SensorTimeSeriesPoint {
	id: number;
}

export interface TrafficMonthlyReportDto {
	traffic_day: string;
	total_people: number;
	total_bicycles: number;
	total_vehicles: number;
}

export interface TrafficMonthlyQuery {
	year: number;
	month: number;
	timezone?: string;
}

export interface PulseRelayRequest {
	relay: number;
	durationSeconds: number;
}

export interface UpdateRelayRequest {
	relay: number;
	targetState: 'on' | 'off';
}

export type RelayCommandKind = 'fixed' | 'pulse' | 'status';

/**
 * Whether the device confirmed a command (same rules as the relay page):
 * `confirmed` / `mismatch` (reported the old state) / `unconfirmed` (no
 * report settled it) / `pending` (still within the confirmation window) /
 * `answered` (a status request the device replied to).
 */
export type RelayCommandOutcome = 'answered' | 'confirmed' | 'mismatch' | 'pending' | 'unconfirmed';

/** A device report that changed at least one relay. */
export interface RelayStateChangeEntryDto {
	id: string;
	kind: 'state_change';
	at: string;
	relay_1: boolean | null;
	relay_2: boolean | null;
	changed_relays: Array<1 | 2>;
}

/** A command sent from CropWatch and how the device answered it. */
export interface RelayCommandEntryDto {
	id: string;
	kind: 'command';
	at: string;
	command: RelayCommandKind;
	relay: 1 | 2 | null;
	target_state: 'on' | 'off' | null;
	duration_seconds: number | null;
	/** Full name or username of who sent it. */
	requested_by: string | null;
	outcome: RelayCommandOutcome;
	/** When the report that settled it arrived. */
	settled_at: string | null;
	/** Relay states in that report. */
	relay_1: boolean | null;
	relay_2: boolean | null;
}

/** GET /relay/:dev_eui/history — newest first. */
export type RelayHistoryEntryDto = RelayStateChangeEntryDto | RelayCommandEntryDto;

export interface RuleCriteriaDto {
	id: number;
	operator: string;
	ruleGroupId: string;
	subject: string;
	trigger_value: number;
	created_at?: string;
	criteria_id?: string | null;
	parent_id?: string | null;
	reset_value?: number | null;
	[key: string]: unknown;
}

export interface RulesQuery {
	name?: string;
}

export interface RuleDto {
	id: number;
	name: string;
	action_recipient: string;
	notifier_type: number;
	ruleGroupId: string;
	profile_id: string;
	dev_eui?: string | null;
	send_using?: string | null;
	is_triggered: boolean;
	trigger_count: number;
	created_at: string;
	last_triggered?: string | null;
	cw_rule_criteria?: RuleCriteriaDto[];
	[key: string]: unknown;
}

export interface CreateRuleRequest extends Partial<RuleDto> {
	action_recipient: string;
	name: string;
	notifier_type: number;
	ruleGroupId: string;
}

export type UpdateRuleRequest = Partial<CreateRuleRequest>;

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export interface RuleTemplateCriterionDto {
	id: number;
	templateId: number;
	subject: string;
	operator: string;
	triggerValue: number;
	resetValue: number;
	createdAt: string | null;
}

export interface RuleTemplateActionDto {
	id: number;
	templateId: number;
	actionType: number;
	actionTypeName?: string | null;
	actionTypeValue?: string | null;
	config: Json;
	createdAt: string | null;
}

export interface RuleActionTypeDto {
	id: number;
	name: string;
	value?: string | null;
	createdAt: string;
}

export interface RuleTemplateStateDto {
	id: number;
	devEui: string;
	templateId: number;
	isTriggered: boolean;
	lastTriggeredAt: string | null;
	lastResetAt: string | null;
}

export interface RuleTemplateAssignmentDto {
	id: number;
	devEui: string;
	templateId: number;
	isActive: boolean;
	createdAt: string | null;
	deviceName: string | null;
	locationName: string | null;
	permissionLevel: number | null;
	state: RuleTemplateStateDto | null;
}

/** `scheduled`: paused now, with a start already planned (see `nextStart`). */
export type RuleRunState = 'running' | 'paused' | 'scheduled';

/** Why a rule last started or paused. */
export type RuleStatusReason = 'manual' | 'auto_start' | 'auto_pause' | 'chain' | 'rule_action';

/** Another rule; `name` is null when the viewer cannot see that rule. */
export interface RuleRefDto {
	id: number;
	name: string | null;
}

/** `schedule`: a Date/Time rule, run by the clock instead of by sensor readings. */
export type RuleTriggerKind = 'sensor' | 'schedule';

/** A rule another rule may start or pause, or start after its pause date. */
export interface RuleOptionDto {
	id: number;
	name: string | null;
	/** The one organization the rule sits in (absent from an older API). */
	orgId?: string;
	triggerKind?: RuleTriggerKind;
}

/** When a Date/Time rule runs: a wall-clock time on chosen weekdays, in a time zone. */
export interface RuleScheduleInput {
	/** HH:mm, 24-hour clock, in `timezone`. */
	timeOfDay: string;
	/** ISO weekdays: 1 = Monday ... 7 = Sunday. */
	daysOfWeek: number[];
	/** IANA name, e.g. Asia/Tokyo. */
	timezone: string;
}

export interface RuleScheduleDto extends RuleScheduleInput {
	/** The next run; null while the rule is paused. */
	nextFireAt: string | null;
	lastFiredAt: string | null;
}

export interface RuleNextStartDto {
	at: string;
	/** `date`: the rule's own start date. `chain`: another rule starts it when that rule pauses on its date. */
	source: 'date' | 'chain';
	byRule: RuleRefDto | null;
}

export interface RuleStatusDto {
	state: RuleRunState;
	/** When it last started or paused; the creation time for a rule that never changed. */
	since: string | null;
	reason: RuleStatusReason | null;
	/** Who started or paused it by hand (never a CropWatch staff member for a customer). */
	byUserName: string | null;
	byRule: RuleRefDto | null;
	/** A running rule: when it pauses by itself. */
	autoPauseAt: string | null;
	/** The rule that starts after that pause. */
	thenStart: RuleRefDto | null;
	nextStart: RuleNextStartDto | null;
}

export interface RuleTemplateDto {
	id: number;
	name: string;
	description: string | null;
	deviceTypeId: number | null;
	isActive: boolean;
	createdAt: string | null;
	// The four below come with the start/pause API; an older API leaves them out.
	autoStartAt?: string | null;
	autoPauseAt?: string | null;
	/** The rule that starts when this one pauses on its pause date. */
	onAutoPauseStartTemplateId?: number | null;
	status?: RuleStatusDto;
	// With the Date/Time rules API; absent means a sensor rule.
	triggerKind?: RuleTriggerKind;
	orgId?: string | null;
	schedule?: RuleScheduleDto | null;
	// With the re-send API. null = the rule alerts once per alarm.
	/** Send the actions marked `config.repeat` again after this many reports that still break the threshold. */
	resendAfterReports?: number | null;
	/** How many times at most per alarm. */
	resendMax?: number;
	assignments: RuleTemplateAssignmentDto[];
	criteria: RuleTemplateCriterionDto[];
	actions: RuleTemplateActionDto[];
}

export interface RuleTriggerLogDto {
	id: number;
	devEui: string;
	deviceName: string | null;
	templateId: number;
	triggeredAt: string | null;
	triggeredValue: number | null;
	resetAt: string | null;
	resetValue: number | null;
	createdAt: string | null;
}

export interface RuleTemplateCriterionInput {
	id?: number | null;
	subject: string;
	operator: string;
	triggerValue: number;
	resetValue: number;
}

export interface RuleTemplateActionInput {
	id?: number | null;
	actionType: number;
	config: Json;
}

export interface RuleTemplateSaveRequest {
	name: string;
	description?: string | null;
	deviceTypeId?: number | null;
	/** Left out: a new rule runs, an existing rule keeps its status. */
	isActive?: boolean;
	/** ISO 8601 with a UTC offset. null clears the date; left out keeps it. */
	autoStartAt?: string | null;
	autoPauseAt?: string | null;
	onAutoPauseStartTemplateId?: number | null;
	/** Left out: a sensor rule. Fixed once the rule exists. */
	triggerKind?: RuleTriggerKind;
	/** A Date/Time rule's schedule (it has no devices and no conditions). */
	schedule?: RuleScheduleInput;
	/** Re-send every N reports (3 to 1000); null turns it off; left out keeps it. */
	resendAfterReports?: number | null;
	/** At most this many re-sends per alarm (1 to 50); left out keeps it. */
	resendMax?: number;
	devEuis: string[];
	criteria: RuleTemplateCriterionInput[];
	actions: RuleTemplateActionInput[];
}

export interface RuleTemplateListQuery {
	search?: string;
}

export interface RuleFormContextDto {
	devices: DeviceDto[];
	locations: LocationDto[];
	actionTypes: RuleActionTypeDto[];
	template: RuleTemplateDto | null;
	/** Rules this rule may start or pause (absent from an older API). */
	ruleOptions?: RuleOptionDto[];
	/** Owner or manager of an organization, or staff: may create Date/Time rules. */
	canManageDateTimeRules?: boolean;
}

export interface ReportUserScheduleDto {
	id?: number;
	dev_eui: string;
	report_user_schedule_id?: number;
	is_active?: boolean;
	end_of_week?: boolean;
	end_of_month?: boolean;
	end_of_day?: boolean;
	user_id?: string;
	report_id?: string | null;
	created_at?: string;
	[key: string]: unknown;
}

export interface CreateReportUserScheduleRequest {
	created_at?: string;
	dev_eui: string;
	end_of_month?: boolean;
	end_of_day?: boolean;
	end_of_week?: boolean;
	id?: number;
	is_active?: boolean;
	report_id?: string | null;
	report_user_schedule_id?: number;
	user_id?: string;
	[key: string]: unknown;
}

export interface ReportAlertPointDto {
	id?: number;
	data_point_key: string;
	name: string;
	report_id: string;
	user_id?: string;
	value?: number | null;
	min?: number | null;
	max?: number | null;
	operator?: string | null;
	hex_color?: string | null;
	created_at?: string;
	[key: string]: unknown;
}

export interface CreateReportAlertPointRequest {
	created_at?: string;
	data_point_key: string;
	hex_color?: string | null;
	id?: number;
	max?: number | null;
	min?: number | null;
	name: string;
	operator?: string | null;
	report_id?: string | null;
	user_id?: string | null;
	value?: number | null;
	[key: string]: unknown;
}

export interface ReportRecipientDto {
	id?: number;
	communication_method: number;
	report_id: string;
	name?: string | null;
	email?: string | null;
	user_id?: string | null;
	created_at?: string;
	[key: string]: unknown;
}

export interface CreateReportRecipientRequest {
	communication_method: number;
	created_at?: string;
	email?: string | null;
	id?: number;
	name?: string | null;
	report_id?: string | null;
	user_id?: string | null;
	[key: string]: unknown;
}

export interface ReportDataProcessingScheduleDto {
	created_at: string;
	crosses_midnight: boolean;
	day_of_week: number;
	end_time: string;
	id: string;
	is_enabled: boolean;
	report_id: string;
	rule_type: string;
	start_time: string;
	timezone: string;
	updated_at: string;
	valid_from?: unknown | null;
	valid_to?: unknown | null;
	[key: string]: unknown;
}

export interface CreateReportDataProcessingScheduleRequest {
	created_at?: string;
	crosses_midnight?: boolean;
	day_of_week: number;
	end_time: string;
	id?: string;
	is_enabled?: boolean;
	report_id?: string;
	rule_type?: string;
	start_time: string;
	timezone?: string;
	updated_at?: string;
	valid_from?: unknown | null;
	valid_to?: unknown | null;
	[key: string]: unknown;
}

export interface ReportsQuery {
	name?: string;
}

export interface ReportDto {
	id: number;
	report_id: string;
	name: string;
	data_pull_interval?: number | null;
	dev_eui: string;
	created_at: string;
	user_id?: string | null;
	report_user_schedule?: ReportUserScheduleDto[];
	report_alert_points?: ReportAlertPointDto[];
	report_recipients?: ReportRecipientDto[];
	report_data_processing_schedules?: ReportDataProcessingScheduleDto[];
	[key: string]: unknown;
}

export interface CreateReportRequest {
	created_at?: string;
	data_pull_interval?: number;
	dev_eui: string;
	id?: number;
	name: string;
	report_id?: string;
	user_id?: string | null;
	report_user_schedule?: CreateReportUserScheduleRequest[];
	report_alert_points?: CreateReportAlertPointRequest[];
	report_recipients?: CreateReportRecipientRequest[];
	report_data_processing_schedules?: CreateReportDataProcessingScheduleRequest[];
}

export type UpdateReportRequest = Partial<CreateReportRequest>;

// --- Report templates --------------------------------------------------------

export interface ReportTemplateAssignmentDto {
	id: number;
	devEui: string;
	templateId: number;
	isActive: boolean;
	createdAt: string | null;
	deviceName: string | null;
	locationName: string | null;
	permissionLevel: number | null;
	/** The caller may manage this device: edit the report's notes and regenerate it. */
	canManage?: boolean;
}

export interface ReportTemplateScheduleDto {
	id: number;
	templateId: number;
	endOfDay: boolean;
	endOfWeek: boolean;
	endOfMonth: boolean;
	utcOffset: number;
	isActive: boolean;
	createdAt: string | null;
}

export interface ReportTemplateRecipientDto {
	id: number;
	templateId: number;
	communicationMethod: number;
	email: string | null;
	name: string | null;
	createdAt: string | null;
}

export interface ReportTemplateAlertPointDto {
	id: number;
	templateId: number;
	name: string;
	dataPointKey: string;
	operator: string | null;
	min: number | null;
	max: number | null;
	value: number | null;
	hexColor: string | null;
	createdAt: string | null;
}

export interface ReportTemplateDataProcessingScheduleDto {
	id: string;
	templateId: number;
	dayOfWeek: number;
	startTime: string;
	endTime: string;
	crossesMidnight: boolean;
	ruleType: string;
	validFrom: string | null;
	validTo: string | null;
	timezone: string;
	isEnabled: boolean;
	createdAt: string | null;
	updatedAt: string | null;
}

export interface ReportTemplateDto {
	id: number;
	name: string;
	description: string | null;
	deviceTypeId: number | null;
	dataPullInterval: number;
	isActive: boolean;
	createdAt: string | null;
	assignments: ReportTemplateAssignmentDto[];
	schedule: ReportTemplateScheduleDto[];
	recipients: ReportTemplateRecipientDto[];
	alertPoints: ReportTemplateAlertPointDto[];
	dataProcessingSchedules: ReportTemplateDataProcessingScheduleDto[];
}

export interface CommunicationMethodDto {
	communicationMethodId: number;
	name: string | null;
	isActive: boolean;
}

export interface ReportTemplateHistoryItemDto {
	devEui: string;
	deviceName: string | null;
	name: string;
	id: string | null;
	createdAt: string | null;
	updatedAt: string | null;
	lastAccessedAt: string | null;
	metadata: Record<string, unknown> | null;
}

export interface ReportRegenerationRequestInput {
	devEui: string;
	periodStart: string;
	periodEnd: string;
	sourceObjectName: string;
	timezone?: string;
	/** Note edits in this save; accumulates onto the pending queue row. */
	editCount?: number;
}

export interface ReportRegenerationItemDto {
	id: number;
	templateId: number;
	devEui: string;
	periodStart: string;
	periodEnd: string;
	status: string;
	requestedAt: string;
	editCount: number;
}

export interface ReportTemplateScheduleInput {
	endOfDay?: boolean;
	endOfWeek?: boolean;
	endOfMonth?: boolean;
	utcOffset?: number;
	isActive?: boolean;
}

export interface ReportTemplateRecipientInput {
	communicationMethod: number;
	email?: string | null;
	name?: string | null;
}

export interface ReportTemplateAlertPointInput {
	name: string;
	dataPointKey: string;
	operator?: string | null;
	min?: number | null;
	max?: number | null;
	value?: number | null;
	hexColor?: string | null;
}

export interface ReportTemplateDataProcessingScheduleInput {
	dayOfWeek: number;
	startTime: string;
	endTime: string;
	crossesMidnight?: boolean;
	ruleType?: string;
	validFrom?: string | null;
	validTo?: string | null;
	timezone?: string;
	isEnabled?: boolean;
}

export interface ReportTemplateSaveRequest {
	name: string;
	description?: string | null;
	dataPullInterval?: number;
	deviceTypeId?: number | null;
	isActive?: boolean;
	devEuis: string[];
	schedule?: ReportTemplateScheduleInput[];
	recipients?: ReportTemplateRecipientInput[];
	alertPoints?: ReportTemplateAlertPointInput[];
	dataProcessingSchedules?: ReportTemplateDataProcessingScheduleInput[];
}

export interface ReportTemplateListQuery {
	search?: string;
}

export interface ReportFormContextDto {
	devices: DeviceDto[];
	locations: LocationDto[];
	communicationMethods: CommunicationMethodDto[];
	template: ReportTemplateDto | null;
}

export type TriggeredRulesCountResponse =
	| number
	| {
			count: number;
			[key: string]: unknown;
	  };

export interface LocationOwnerDto {
	admin_user_id: string;
	description?: Record<string, unknown> | null;
	id: number;
	is_active?: Record<string, unknown> | null;
	location_id: number;
	owner_id: number;
	permission_level?: Record<string, unknown> | null;
	user_id: string;
	[key: string]: unknown;
}

export interface LocationsQuery {
	name?: string;
}

export interface LocationDto {
	created_at: string;
	description?: Record<string, unknown> | null;
	group?: string | null;
	lat?: Record<string, unknown> | null;
	location_id: number;
	long?: Record<string, unknown> | null;
	map_zoom?: Record<string, unknown> | null;
	name: string;
	owner_id?: Record<string, unknown> | null;
	/** The organization the location belongs to. */
	org_id?: string | null;
	cw_location_owners?: LocationOwnerDto[];
	[key: string]: unknown;
}

export interface CreateLocationOwnerRequest {
	admin_user_id: string;
	location_id: number;
	user_id: string;
	description?: Record<string, unknown> | null;
	id?: number;
	is_active?: Record<string, unknown> | null;
	owner_id?: number;
	permission_level?: Record<string, unknown> | null;
	[key: string]: unknown;
}

export interface UpdateLocationOwnerRequest {
	admin_user_id?: string;
	location_id?: number;
	user_id?: string;
	description?: Record<string, unknown> | null;
	id?: number;
	is_active?: Record<string, unknown> | null;
	owner_id?: number;
	permission_level?: Record<string, unknown> | null;
	[key: string]: unknown;
}

export interface CreateLocationRequest {
	name: string;
	description?: string | null;
	group?: string | null;
	lat?: number | null;
	long?: number | null;
	[key: string]: unknown;
}

export type UpdateLocationRequest = {
	name?: string;
	description?: string | null;
	group?: string | null;
	lat?: number | null;
	long?: number | null;
	map_zoom?: number | null;
};

export interface GatewayOwnerDto {
	created_at: string;
	gateway_id: number;
	id: number;
	user_id: string;
}

export interface GatewayDto {
	created_at: string;
	gateway_id: string;
	gateway_name: string;
	id: number;
	is_online: boolean;
	is_public: boolean;
	org_id?: string | null;
	updated_at: string | null;
	last_seen_at?: string | null;
	status_checked_at?: string | null;
	connected_at?: string | null;
	connected_device_count?: number;
	cw_gateways_owners?: GatewayOwnerDto[];
}

/** A device heard by a gateway within the API's connected window. */
export interface GatewayDeviceDto {
	dev_eui: string;
	name: string | null;
	location_id: number | null;
	location_name: string | null;
	rssi: number | null;
	snr: number | null;
	last_update: string | null;
}

export interface GatewayDevicesResponseDto {
	devices: GatewayDeviceDto[];
	/** Devices on this gateway that the caller cannot see. */
	other_device_count: number;
}

/** A gateway that heard a device. Gateways the caller cannot see are anonymized. */
export interface DeviceGatewayDto {
	anonymized: boolean;
	gateway_id: string | null;
	gateway_name: string | null;
	is_online: boolean | null;
	rssi: number | null;
	snr: number | null;
	last_update: string | null;
}

// --- Billing / Stripe subscriptions --------------------------------------

/**
 * How a customer pays.
 *  - `stripe`: self-serve subscriptions via Stripe Checkout (default).
 *  - `manual`: invoiced outside Stripe; seats and reporting are granted by
 *    CropWatch staff.
 */
export type BillingMode = 'stripe' | 'manual';

export interface BillingLicense {
	id: number;
	seatIndex: number;
	status: string; // 'assigned' | 'unassigned'
	devEui: string | null;
	deviceName: string | null;
	/** True when the seat was granted by staff (not backed by a Stripe subscription). */
	manual: boolean;
}

export interface DeviceSubscriptionState {
	subscriptionId: string | null;
	// Stripe subscription status. Commonly active | trialing | past_due |
	// canceled | null; other Stripe statuses (incomplete, unpaid, paused, …)
	// may appear and should render as "not subscribed".
	status: string | null;
	seats: number; // paid (or staff-granted) licenses
	minimumSeats: number; // a device subscription never carries fewer seats
	assignedCount: number; // licenses currently attached to a device
	availableCount: number; // seats - assignedCount
	currentPeriodEnd: string | null;
	cancelAtPeriodEnd: boolean;
}

export interface ReportingSubscriptionState {
	subscriptionId: string | null;
	status: string | null;
	currentPeriodEnd: string | null;
	cancelAtPeriodEnd: boolean;
	/** Whether the user may create/edit/regenerate reports right now. */
	entitled: boolean;
	/** True when the entitlement was granted by staff rather than Stripe. */
	manual: boolean;
}

export interface SubscriptionStateResponse {
	billingMode: BillingMode;
	device: DeviceSubscriptionState;
	reporting: ReportingSubscriptionState;
	licenses: BillingLicense[];
}

/**
 * Cheap, DB-only entitlement summary for pages that just need to know what
 * the user may do (e.g. the reports pages). Never calls Stripe.
 */
export interface BillingEntitlements {
	billingMode: BillingMode;
	isStaff: boolean;
	seats: number;
	reporting: boolean;
}

/** One row of the staff billing overview (`GET /payments/admin/customers`). */
export interface AdminBillingCustomer {
	userId: string;
	email: string | null;
	fullName: string | null;
	billingMode: BillingMode;
	/** Devices this user owns. */
	deviceCount: number;
	/** Of those devices, how many carry a license (from any user). */
	licensedDeviceCount: number;
	/** Total license rows owned by this user. */
	seatCount: number;
	/** License rows granted by staff (NULL subscription id). */
	manualSeatCount: number;
	stripeCustomerId: string | null;
	deviceSubscriptionId: string | null;
	deviceSeats: number;
	reportingStatus: string | null;
	reportingManual: boolean;
}

export interface BillingPrice {
	amountType: string; // Stripe billing_scheme: 'per_unit' | 'tiered'
	priceAmount: number | null; // minor units (JPY is zero-decimal: 15000 = ¥15,000)
	priceCurrency: string | null;
}

export interface BillingProduct {
	id: string; // Stripe price id (price_...), not the product id
	name: string;
	description: string | null;
	recurringInterval: string | null;
	prices: BillingPrice[];
}

export interface BillingProductsResponse {
	device: BillingProduct | null;
	reporting: BillingProduct | null;
}

// ---------------------------------------------------------------------------
// Organizations (PR-B)
// ---------------------------------------------------------------------------

export type OrgRole = 'owner' | 'manager' | 'member' | 'guest';
export type OrgType = 'personal' | 'company';

export interface MeOrgDto {
	id: string;
	type: OrgType;
	name: string;
	role: Exclude<OrgRole, 'guest'>;
	capabilities: string[];
}

export interface MeContextDto {
	orgs_enabled: boolean;
	is_staff: boolean;
	suspended: boolean;
	org: MeOrgDto | null;
	guest_orgs: { id: string; name: string; expires_at: string | null }[];
	child_orgs: { id: string; name: string }[];
}

export interface OrganizationDto {
	id: string;
	type: OrgType;
	name: string;
	role: OrgRole | 'staff' | null;
	parent: { id: string; name: string | null } | null;
	created_at: string;
}

export interface OrgMemberDto {
	user_id: string;
	email: string | null;
	full_name: string | null;
	role: OrgRole;
	status: 'active' | 'suspended';
	expires_at: string | null;
	suspended_at: string | null;
	created_at: string;
}

export interface OrgLocationGrantDto {
	location_id: number;
	default_role: number;
}

export interface CreateOrgInviteRequest {
	email: string;
	role: 'manager' | 'member' | 'guest';
	location_grants?: OrgLocationGrantDto[];
	member_expires_at?: string;
}

export interface OrgInviteDto {
	id: string;
	email: string;
	role: 'manager' | 'member' | 'guest';
	status: 'pending' | 'accepted' | 'revoked' | 'expired';
	expires_at: string;
	created_at: string;
	member_expires_at: string | null;
	invited_by: string | null;
}

export interface InvitePreviewDto {
	org_name: string | null;
	role: string;
	status: string;
	masked_email: string;
	/** null when a CropWatch staff member sent it (see invited_by_staff). */
	invited_by: string | null;
	invited_by_staff?: boolean;
	expires_at: string;
}

export interface OrgChildrenDto {
	children: { id: string; name: string; type: OrgType }[];
	pending_requests: { id: string; child_org_id: string; status: string; created_at: string }[];
}

export interface OrgParentRequestDto {
	id: string;
	parent_org_id: string;
	status: string;
	created_at: string;
	organizations?: { name: string } | null;
}

// ---------------------------------------------------------------------------
// Guided device setup (/v1/device-setup)
// ---------------------------------------------------------------------------

export type NetworkRegion = 'as1' | 'au1' | 'eu1' | 'nam1';

export interface DeviceSetupLookupRequest {
	dev_eui: string;
	location_id: number;
}

export type DeviceSetupOwnership =
	| { status: 'available' }
	| {
			status: 'yours';
			device: {
				dev_eui: string;
				name: string;
				location_id: number | null;
				location_name: string | null;
			};
	  }
	| { status: 'other_account' };

export interface DeviceSetupLookupResult {
	dev_eui: string;
	region: NetworkRegion;
	ownership: DeviceSetupOwnership;
	model: {
		device_type_id: number | null;
		source: 'inventory' | 'prefix' | null;
		suggested_device_type_ids: number[];
	};
	/** Where the join keys come from; 'required' means the user enters them. */
	keys: 'inventory' | 'network' | 'required';
	network:
		| { status: 'registered'; application_id: string }
		| { status: 'not_registered' }
		| { status: 'unknown' };
	supported_device_type_ids: number[];
}

export interface DeviceSetupRequest extends DeviceSetupLookupRequest {
	device_type_id: number;
	name: string;
	group?: string;
	installed_at?: string;
	lat?: number;
	long?: number;
	license_id?: number;
	join_eui?: string;
	app_key?: string;
}

export type DeviceSetupStep =
	| { key: 'availability'; outcome: 'done' }
	| {
			key: 'network';
			outcome: 'created' | 'adopted' | 'existing';
			application_id: string;
			region: NetworkRegion;
	  }
	| { key: 'saved'; outcome: 'done' | 'existing' }
	| { key: 'license'; outcome: 'done' | 'existing' | 'skipped' };

export interface DeviceSetupResult {
	dev_eui: string;
	location_id: number;
	name: string;
	steps: DeviceSetupStep[];
}

export type DeviceSetupErrorCode =
	| 'INVALID_DEV_EUI'
	| 'INVALID_NAME'
	| 'INVALID_KEYS'
	| 'KEYS_REQUIRED'
	| 'KEYS_DO_NOT_MATCH'
	| 'DEVICE_OWNED_BY_OTHER_ACCOUNT'
	| 'DEVICE_ALREADY_YOURS'
	| 'SETUP_IN_PROGRESS'
	| 'MODEL_NOT_AVAILABLE_IN_REGION'
	| 'NETWORK_MODEL_MISMATCH'
	| 'LICENSE_REQUIRED'
	| 'NETWORK_EUI_CLAIMED_ELSEWHERE'
	| 'NETWORK_DEVICE_UNVERIFIABLE'
	| 'NETWORK_UNAVAILABLE'
	| 'NETWORK_NOT_CONFIGURED'
	| 'SETUP_FAILED';

/** Error body of the setup endpoints. */
export interface DeviceSetupErrorPayload {
	statusCode: number;
	code: DeviceSetupErrorCode;
	message: string;
	reference: string;
	details?: Record<string, unknown>;
}

// ── Overview (GET /v1/overview, 033_overview.sql) ──────────────────────────

export type OverviewRange = '24h' | '7d' | '30d';

export type OverviewFeedKind =
	| 'alert_triggered'
	| 'alert_resolved'
	| 'device_offline'
	| 'device_online'
	| 'report'
	| 'data_hour'
	| 'data_day';

export interface OverviewAttentionGroupDto {
	/** null = devices without a location. */
	locationId: number | null;
	name: string | null;
	count: number;
}

export interface OverviewReportDto {
	devEui: string;
	deviceName: string | null;
	locationId: number | null;
	locationName: string | null;
	/** `<YYYY_MM_DD>-<YYYY_MM_DD>.pdf` inside the device's report folder. */
	file: string;
	createdAt: string;
}

export interface OverviewFeedItemDto {
	kind: OverviewFeedKind;
	at: string;
	devEui?: string;
	deviceName?: string | null;
	/** Items that name a device: its location, for the device link. */
	locationId?: number | null;
	locationName?: string | null;
	ruleName?: string | null;
	/** alert_resolved: when the episode started. */
	triggeredAt?: string | null;
	/** device_*: the last uplink before the device went silent. */
	lastSeenAt?: string | null;
	file?: string;
	reporting?: number;
	total?: number;
	uplinks?: number;
}

/** One of the devices with the most alerts in the range. */
export interface OverviewAlertDeviceDto {
	devEui: string;
	deviceName: string | null;
	locationId: number | null;
	locationName: string | null;
	count: number;
}

export interface OverviewDto {
	range: OverviewRange;
	generatedAt: string;
	since: string;
	devices: {
		total: number;
		online: number;
		offline: number;
		lastDataAt: string | null;
		locationCount: number;
	};
	gateways: { total: number; online: number };
	alerts: {
		count: number;
		previousCount: number;
		active: number;
		/** Up to five devices with the most alerts in the range, most first. */
		topDevices: OverviewAlertDeviceDto[];
	};
	reports: { count: number; lastAt: string | null; recent: OverviewReportDto[] };
	uplinks: { count: number; delivered: number; expected: number };
	/** The last 24 complete hours, oldest first. */
	hourly: { hour: string; reporting: number }[];
	locations: {
		locationId: number | null;
		name: string | null;
		total: number;
		online: number;
		alerts: number;
	}[];
	/** Devices per cw_device_type.data_table_v2. */
	types: { dataTable: string; total: number }[];
	notes: {
		id: number;
		devEui: string;
		deviceName: string | null;
		locationId: number | null;
		locationName: string | null;
		title: string;
		note: string | null;
		/** null when a CropWatch staff member wrote it and the viewer is not staff. */
		author: string | null;
		authorIsStaff: boolean;
		createdAt: string;
	}[];
	feed: {
		counts: { alert: number; device: number; report: number; data: number };
		/** Newest first; up to 20 per group. */
		items: OverviewFeedItemDto[];
	};
	attention: {
		offline: OverviewAttentionGroupDto[];
		activeAlerts: OverviewAttentionGroupDto[];
	};
}

// ── Users (staff only; GET /v1/admin/users) ─────────────────────────────────

/** One account in the staff's list. */
export interface AdminUserDto {
	userId: string;
	email: string | null;
	fullName: string | null;
	createdAt: string;
	/** Null: never. People who stay logged in for weeks keep an old date. */
	lastLoginAt: string | null;
	/** The last use of CropWatch, logged in anew or not. Null: never, or not known. */
	lastActiveAt: string | null;
	banned: boolean;
	/** API requests since midnight in Japan. This and the two below are null while not known. */
	requestsToday: number | null;
	/** How many of today's the call limit refused. */
	refusedToday: number | null;
	/** The average of the last 7 full days. */
	requestsPerDay: number | null;
}

// ── Audit log (staff only; GET /v1/admin/audit/*) ───────────────────────────

export type AuditOutcome = 'success' | 'denied' | 'failed';

/** One action: a login, a logout, a create / update / delete, an export. */
export interface AuditEventDto {
	id: number;
	occurred_at: string;
	/** `api`, `supabase-auth`, … */
	source: string;
	request_id: string | null;
	session_id: string | null;
	actor_type: 'user' | 'staff' | 'service' | 'webhook' | 'system' | 'anonymous';
	actor_user_id: string | null;
	actor_email: string | null;
	org_id: string | null;
	/** `<thing>.<verb>`, e.g. `report_template.update`, `auth.login`, `supabase.logout`. */
	action: string;
	outcome: AuditOutcome;
	http_method: string | null;
	route: string | null;
	status_code: number | null;
	target_type: string | null;
	target_id: string | null;
	dev_eui: string | null;
	location_id: number | null;
	/** `web`, `android`, `widget`, `api`. */
	client: string | null;
	ip: string | null;
	user_agent: string | null;
	details: Record<string, unknown> | null;
	duration_ms: number | null;
}

/** One database row inserted, updated or deleted. */
export interface AuditRowChangeDto {
	id: number;
	occurred_at: string;
	tx_id: number;
	request_id: string | null;
	/** `api`, `sql-ops`, `sql`, or a service name. */
	source: string;
	actor_user_id: string | null;
	actor_email: string | null;
	/** Who ran a hand-written SQL session (`cw.actor`). */
	actor_label: string | null;
	reason: string | null;
	db_role: string | null;
	application_name: string | null;
	table_name: string;
	op: 'INSERT' | 'UPDATE' | 'DELETE';
	row_key: Record<string, unknown> | null;
	org_id: string | null;
	dev_eui: string | null;
	location_id: number | null;
	template_id: number | null;
	/** DELETE: the whole row; UPDATE: the changed columns. */
	old_values: Record<string, unknown> | null;
	/** INSERT: the whole row; UPDATE: the changed columns. */
	new_values: Record<string, unknown> | null;
	changed_columns: string[] | null;
}

export interface AuditCursor {
	before_at: string;
	before_id: number;
}

/** A page of results, newest first; `next` asks for the following page. */
export interface AuditPageDto<T> {
	items: T[];
	next: AuditCursor | null;
}

export interface AuditRequestTrailDto {
	events: AuditEventDto[];
	row_changes: AuditRowChangeDto[];
}

interface AuditQueryBase {
	from?: string;
	to?: string;
	org_id?: string;
	dev_eui?: string;
	location_id?: number;
	request_id?: string;
	actor_user_id?: string;
	source?: string;
	before_at?: string;
	before_id?: number;
	limit?: number;
}

export interface AuditEventsQuery extends AuditQueryBase {
	actor_email?: string;
	action?: string;
	outcome?: AuditOutcome;
	client?: string;
	target_type?: string;
	target_id?: string;
	include_session_refresh?: boolean;
}

export interface AuditRowChangesQuery extends AuditQueryBase {
	table_name?: string;
	op?: 'INSERT' | 'UPDATE' | 'DELETE';
	template_id?: number;
	without_request?: boolean;
}
