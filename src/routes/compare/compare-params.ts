/** What the compare page compares. It lives in the address, so a comparison can be shared. */

/** The API reads at most this many days at once. */
export const MAX_DAYS = 31;
export const DEFAULT_DAYS = 14;
const DAY_MS = 86_400_000;

/** Local dates, both included (YYYY-MM-DD). */
export interface Period {
	from: string;
	to: string;
}

export interface CompareSelection {
	/** The same sensor in two periods, or two sensors in one period. */
	mode: 'periods' | 'sensors';
	sensorA: string;
	sensorB: string;
	periodA: Period;
	periodB: Period;
	/** The second period is the one right before the first. */
	previous: boolean;
}

type Params = Pick<URLSearchParams, 'get'>;

/** What choosing needs to know of a sensor. */
export interface SelectableSensor {
	devEui: string;
	kind: string;
}

/** The other sensors a sensor can be compared with. */
export function sameKind<T extends SelectableSensor>(sensors: readonly T[], devEui: string): T[] {
	const kind = sensors.find((sensor) => sensor.devEui === devEui)?.kind;
	return sensors.filter((sensor) => sensor.kind === kind && sensor.devEui !== devEui);
}

const toTime = (date: string) => Date.parse(`${date}T00:00:00Z`);

export function addDays(date: string, days: number): string {
	return new Date(toTime(date) + days * DAY_MS).toISOString().slice(0, 10);
}

export function countDays({ from, to }: Period): number {
	return Math.round((toTime(to) - toTime(from)) / DAY_MS) + 1;
}

/** The period of the same length that ends the day before. */
export function previousPeriod(period: Period): Period {
	return { from: addDays(period.from, -countDays(period)), to: addDays(period.from, -1) };
}

/** Today's date in a time zone. */
export function todayIn(timeZone: string, now = new Date()): string {
	return new Intl.DateTimeFormat('en-CA', {
		timeZone,
		year: 'numeric',
		month: '2-digit',
		day: '2-digit'
	}).format(now);
}

function isDate(value: string | null): value is string {
	if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
	const time = toTime(value);
	return !Number.isNaN(time) && new Date(time).toISOString().startsWith(value);
}

export function isPeriod({ from, to }: Period): boolean {
	const days = countDays({ from, to });
	return days >= 1 && days <= MAX_DAYS;
}

function readPeriod(params: Params, side: 'a' | 'b'): Period | null {
	const from = params.get(`from_${side}`);
	const to = params.get(`to_${side}`);
	return isDate(from) && isDate(to) && isPeriod({ from, to }) ? { from, to } : null;
}

/**
 * The comparison an address asks for. What is missing or not valid gets a
 * default: the first sensor, the last {@link DEFAULT_DAYS} full days, and the
 * period before them. A second sensor of another kind is ignored. Null when there is no sensor to compare.
 */
export function readSelection(
	params: Params,
	sensors: readonly SelectableSensor[],
	today: string
): CompareSelection | null {
	const known = (devEui: string | null, among: readonly SelectableSensor[]) =>
		among.find((sensor) => sensor.devEui === devEui)?.devEui;
	const sensorA = known(params.get('dev_eui_a'), sensors) ?? sensors[0]?.devEui;
	if (!sensorA) return null;

	const sensorB = known(params.get('dev_eui_b'), sameKind(sensors, sensorA)) ?? sensorA;
	const periodA = readPeriod(params, 'a') ?? {
		from: addDays(today, -DEFAULT_DAYS),
		to: addDays(today, -1)
	};
	if (sensorB !== sensorA) {
		return { mode: 'sensors', sensorA, sensorB, periodA, periodB: periodA, previous: false };
	}
	const before = previousPeriod(periodA);
	const periodB = readPeriod(params, 'b') ?? before;
	const previous = periodB.from === before.from && periodB.to === before.to;
	return { mode: 'periods', sensorA, sensorB, periodA, periodB, previous };
}

/** The query of a comparison. The previous period is left out: it follows the first one. */
export function writeSelection(selection: CompareSelection, backTo?: string | null): string {
	const { mode, sensorA, sensorB, periodA, periodB, previous } = selection;
	const params = new URLSearchParams({ dev_eui_a: sensorA });
	if (mode === 'sensors') params.set('dev_eui_b', sensorB);
	params.set('from_a', periodA.from);
	params.set('to_a', periodA.to);
	if (mode === 'periods' && !previous) {
		params.set('from_b', periodB.from);
		params.set('to_b', periodB.to);
	}
	if (backTo) params.set('backTo', backTo);
	return `?${params}`;
}
