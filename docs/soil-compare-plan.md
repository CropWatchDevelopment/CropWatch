# Plan: soil comparison page (`/compare`)

Approved by Kevin on 2026-12-05. The work spans three repos: the API (`api`),
CWUI and this app.

## Status (2026-12-10)

| Step                      | State                                                                                                                                                                   |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0. Design mockup          | Published 2026-12-05 as the claude.ai canvas "Soil Comparison Page" (https://claude.ai/artifact/HeZBtJPaoS6o1qJ7BZRY2P). Waiting for approval.                          |
| 2a. API core move         | Staged, not committed, on API branch `refactor/core-shared-code`. Waits for API PR #129 (still open) to merge, then gets rebased and re-verified before a PR is opened. |
| 1. `046_soil_hourly.sql`  | Not started.                                                                                                                                                            |
| 2b. API v2 soil analytics | Not started.                                                                                                                                                            |
| 3. CWUI 0.1.125           | Not started.                                                                                                                                                            |
| 4. App `/compare` page    | Not started. The day/night DIF work it builds on is on `develop` (c4210e4f, 2026-12-17).                                                                                |

Open questions:

- Approval of the mockup.
- Sign-off on the findings thresholds (table under Step 4).
- Whether to add a rule that suppresses findings for a metric whose readings
  step change mid-period (for example a soil probe that was moved or
  reinserted).

## Context

Growers need to learn why one bed or one season did better than another. A soil sensor's page
today shows only its live state and the last 7 days, so nothing puts two beds or two periods
side by side.

This plan adds a comparison page for soil sensors (`cw_soil_data` device types only). Each side
is **one sensor over one date range**, so a single model covers both cases:

- **Two periods:** sensor A now against sensor A in an earlier period.
- **Two sensors:** sensor A against sensor B over the same dates.

Page requirements:

- It opens from `?dev_eui_a=…&dev_eui_b=…`, so any button can deep-link into it.
- A dropdown picks the comparison sensor, and two date ranges set the periods.
- It shows rule-based findings, prints, and leaves room for harvest results.

Kevin's decisions:

- Harvests will belong to a **crop cycle at a location**.
- Findings are **rule-based**: deterministic, EN and JA, no AI.
- The first entry points are a **Compare button on the soil device page** and a **side-nav item**.

## Data volume: what was measured, and the decision

Measured on prod (read-only):

- `cw_soil_data` holds 727k rows (375 MB) from 24 devices. Most send 144 rows a day, so one
  sensor-year is about 53k rows.
- PostgREST returns at most 1000 rows per response. A raw year for one side means about 54
  requests and about 2 MB of JSON.
- Aggregating straight from the raw table is too slow for a page view. A daily average over 365
  days took **7.2 s** cold, because all devices' rows are interleaved and the scan touches 15k
  pages. Hourly averages over 90 days took 1.0 s.
- The overview page already follows the rule "a page view never reads the telemetry tables"
  (033/035 hourly rollup filled by pg_cron).

**Decision: an hourly rollup, with the analytics computed in the API.**

- **No history backfill** (Kevin's decision, 2026-12-05). The rollup covers the day 046 is run
  (from Asia/Tokyo midnight) and every hour after it.
- Rollup size: ~16 active sensors × 24 h ≈ 400 rows a day, about 140k rows (~30–40 MB with
  the index) a year.
- Reads: a year for one side is ≤ 8,760 rows by primary key, in milliseconds.
- Payload: the browser gets ≤ ~750 points per series, a daily table of ≤ 366 rows and a
  24-row profile.
- Limits: ≤ 366 days per side. Hourly resolution only for spans ≤ 31 days; longer spans are
  daily.
- Caching: the client keeps a cache per side, so changing B never refetches A.

**What starting on the day 046 runs means for the page:**

- Periods before the rollup start have no data. Each response carries `dataFrom`, the sensor's
  first rollup hour.
- The date pickers' `minDate` is set from it, and the defaults are clamped to it.
- A neutral notice explains, for example "Comparison data starts on 5 Dec 2026".
- For the first weeks the useful comparisons are **two sensors** and **recent weeks against
  each other**. "Same period last year" stays hidden until a year exists.
- If history is ever wanted: `cw_soil_hourly_recompute` can be called for past weekly windows
  in quiet hours. A week of all sensors measured 0.9 s, so a year is about 1 min of DB time
  spread over 52 calls. Nothing in this plan does it.

## Database load budget (measured 2026-12-05, read-only)

- **Server:** 256 MB shared_buffers, 60 max connections, 3.35 GB database, 99.06 % cache hit
  rate.
- **Existing pg_cron work** (last 24 h, all runs succeeded):

  | Job           | Duration  | Frequency | DB time per day |
  | ------------- | --------- | --------- | --------------- |
  | overview tick | 99 ms avg | 144×/day  | ~14 s           |
  | audit copy    | 225 ms    | 288×/day  | ~65 s           |
  | rules tick    | 22 ms     | 1440×/day | ~32 s           |
  | gateway sync  | 29 ms     | 144×/day  | ~4 s            |

  Total ≈ 115 s of DB time a day.

- **Rollup work added:**
  - Hourly job at :07 recomputing the last 3 _completed_ hours. Measured 9.6 ms (211 buffers,
    all cache hits) → 24 × 10 ms ≈ **0.25 s/day**.
  - Nightly job recomputing the last 2 days: the measured 7-day window took 0.9 s, so ~0.25 s.
  - Together about **0.5 s a day, under 0.5 % of today's cron load**.
- **Writes:**
  - Only completed hours are written, so each row is inserted once (~16–24 rows an hour).
  - Re-runs use a guarded upsert (`… DO UPDATE … WHERE … IS DISTINCT FROM …`) and change
    nothing unless late uplinks arrived. Hours whose raw rows vanished are deleted.
  - Almost no dead tuples result, which keeps the index-only scans below effective.
- **Page views:**
  - Two RPC calls (one per side). Each is an **index-only** range scan on the covering primary
    key `(dev_eui, hour) INCLUDE (…)`: a year of one sensor is ~1.3 MB of contiguous index
    pages, with no table reads.
  - Estimate < 50 ms per call; checked with `EXPLAIN ANALYZE` after a week of data.
  - All analytics math runs in the API (Vercel), not in Postgres.
  - The API sets `Cache-Control: private, max-age=300`, and the client caches per side.
  - The API's global throttler applies.
- **Trade-off:** data is at most ~1 h 10 min behind (completed hours only). That's fine for a
  retrospective tool, and the device page stays the live view.

## API callers: nothing may break

Known callers of the API (from a search of all local repos):

| Caller                                                        | Endpoints                                                                                              |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| CropWatch web app                                             | many v1 routes                                                                                         |
| CropWatch-Android                                             | `/v1/auth/login`, `/v1/dashboard/locations`, `/v1/dashboard/devices/:eui/latest`, `/v1/devices/groups` |
| cw-AndroidWidget                                              | `/v1/auth/login`, `/v1/dashboard/devices`, `/v1/gateway`                                               |
| cw-ac-bridge-esp32 (firmware in the field, hardest to update) | `/v1/token`, `/v1/rules`, `/v1/rules/catalog`, `/v1/rules/state`                                       |
| cw-ac-bridge                                                  | `/v1/token`, `/v1/rules/state`                                                                         |
| ONLYOFFICE plugin                                             | `/v1/auth/login`, `/v1/devices`                                                                        |
| Inbound webhooks (TTI, Stripe, LINE)                          | their `/v1/…` routes                                                                                   |
| MCP clients                                                   | `/v1/mcp`                                                                                              |

How this is guaranteed:

1. **2a changes no route, DTO, guard or global registration.** It is file moves plus
   import-path edits only.
2. **Before/after proof on the 2a branch:**
   - Diff the full v1 route table: Nest's `Mapped {…}` startup log, plus every
     method + path + parameters + request/response schema in the Swagger document.
     Both must be **identical** (the commit string excepted).
   - The v1 route-input contract snapshots must be unchanged, and the whole jest suite must
     pass.
3. **2b only adds** `/v2/...` routes. URI versioning keeps them apart, and `defaultVersion: '1'`
   stays, so every unversioned v1 controller answers exactly as before. The same route-table
   diff runs again: v1 identical, v2 additions only.
4. **After each develop deploy:** re-fetch `/docs-json-v1` from the preview and diff it against
   master's. Kevin smoke-tests login in the app and the Android widget, since that needs real
   credentials.

## Step 0: design mockup first (approval gate)

A design canvas comes before any code.

- **Look:** exact CWUI tokens and component styles from `CWUI/src/lib/styles/*.css` and the
  `Cw*.svelte` files.
- **Frames:** phone (390), tablet (834), desktop (1280), dark mode, and the A4 print page.
- **Data:** real numbers from 343634316633780C, plus a TME sensor that has a full year
  (0025CA00000026C8 has data since 2025-10).
- **Harvest:** the mockup shows where results will go, using fictional numbers labelled as an
  example.

The implementation then matches the approved mockup.

### Page layout (to be confirmed in the mockup)

1. **Back button:** shown only when `backTo` is present (opened from a device page). Title
   "Compare" with a print button.
2. **Controls card:**
   - Row A: blue key, sensor dropdown, date range.
   - Row B: orange key, sensor dropdown, date range.
   - Two columns on desktop, stacked on phones.
   - `CwSegmentedControl` sets the mode. **Two periods** locks sensor B to A. **Two sensors**
     ties B's range to A's.
   - Presets: "Previous period", "Same period last year".
   - Opened with no params: empty state with picker A focused.
3. **Findings:** the 3–5 largest meaningful differences, as plain sentences with the A and B
   values (rules below).
4. **Scorecard** (`CwCompareScorecard`):
   - Groups: Climate, Light, Root zone.
   - Columns: A | B | signed difference, plus a mini dumbbell on a shared scale with the crop's
     optimal band.
   - Becomes per-metric cards on phones.
   - Reserved **Outcome** group at the top for yield. It stays hidden until harvest data
     exists.
5. **Charts** (small multiples: 1 column on phones, 2 on tablet and desktop):
   - One `CwCompareChart` per metric both sides measure. Metrics only one side measures are
     listed as "not measured by B".
   - Then cumulative light (DLI), heat (GDD, base 10 °C, air only), day/night temperature and
     DIF per day, and the 24-hour profile.
6. **Daily data table:** collapsible plain `<table>` (it prints; CwDataTable pages). Plus a
   coverage note.

### Dataviz rules applied

- Colours: A = `--cw-chart-cat-1` (blue), B = `--cw-chart-cat-2` (orange). The palette
  validator passes in light (#2a78d6/#eb652f) and dark (#3987e5/#da5e2d).
- One y-axis per chart, so A and B always share a scale. No dual axes.
- Text uses text tokens; colour only marks identity, with A/B legends plus end labels.
- Status colours appear only for crop-target judgements.
- Every chart has a crosshair tooltip listing both sides, each with its own real date.
- While refetching, the previous frame stays on screen, dimmed.

## Step 1: database (API repo, `supabase/updates/046_soil_hourly.sql`; Kevin runs it)

Pattern: copy 033's structure (header, `BEGIN…COMMIT`, `lock_timeout`, RLS, REVOKE/GRANT block,
verification and rollback at the bottom). Confirm the number is still free on master first.

**Table `cw_soil_hourly`**

- Columns: `dev_eui` (FK `cw_devices` ON DELETE/UPDATE CASCADE), `hour`, `n`, then avg/min/max
  as `real` for each of the 8 fields, plus per-row VPD avg/min/max (same Tetens formula as the
  app's `vaporPressureDeficit`).
- Covering primary key `(dev_eui, hour) INCLUDE (…all value columns…)`, so page reads are
  index-only.
- 028's purge needs no change (the cascade covers it).
- The table header notes that it is not audited (045 is opt-in).

**Functions** (all `SECURITY DEFINER`, service_role only)

- `cw_soil_hourly_recompute(p_from, p_to)`:
  - Recomputes **completed** hours only.
  - Guarded upsert: it writes only rows that changed, and deletes hours in the window that no
    longer have raw rows.
  - Skips dev_euis missing from `cw_devices`.
  - Window capped at 7 days.
- `cw_soil_hourly_range(p_dev_eui, p_from date, p_to date, p_tz)`:
  - Computes DST-safe bounds and caps the span at 370 days.
  - Returns **jsonb** column arrays (avoids max_rows) plus `dataFrom`.
- There is **no backfill function and no backfill step**.

**Seed:** at the end of the script, one recompute from today's Asia/Tokyo midnight to the last
completed hour. That's at most 24 h of raw rows (~0.3 s).

**pg_cron** (each run takes `pg_try_advisory_xact_lock`; separate from `cw_overview_tick`)

- Hourly at :07: recompute the last 3 completed hours.
- Nightly at 03:47: recompute the previous 2 days, for late uplinks. This avoids the existing
  03:17, 03:23 and 03:37 jobs.

**Verification block in the script:**

- The rollup for the last completed hour equals an aggregate of the raw rows.
- `EXPLAIN ANALYZE` of the range RPC.
- `cron.job` lists both jobs.

**Also:** a README row; patch `database.types.ts` in the API and the app.

## Step 2: start API v2 (Kevin's decision, 2026-12-05)

v1 stays as it is and stays live. From now on, new endpoints go to **v2**. The exception is a
v1 change small enough that it doesn't alter the interface much. This comparison endpoint is
the first v2 endpoint.

**What already exists on master:**

- `main.ts` has `enableVersioning({ type: URI, defaultVersion: '1' })`.
- Swagger already serves a filtered `/docs-json-v2` and a "v2" entry in the docs dropdown. Both
  are empty today.
- Every controller declares `version: '1'`.

### 2a. PR 1: move version-neutral code to `src/core` (no behaviour change)

- **Pre-flight:** this PR should land while no other API branch is open: it rewrites about 258
  import lines in about 102 files. Kevin's uncommitted work from `feat/sensor-device-fk` is in
  `stash@{0}` of the local API checkout.
- **Move** (`git mv`, so history follows):

  | From                                                                                                                                                                              | To            |
  | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
  | `v1/common/authz/`                                                                                                                                                                | `core/authz/` |
  | `v1/common/{filters,guards,dto,mail}/`                                                                                                                                            | `core/…`      |
  | `v1/common/*.helper.ts`, `natural-sort.ts`, `permission-levels.ts`, `timezone-formatter.service.ts` (+ `common.module.ts` → `core/core.module.ts`), `test-helpers.ts`, with specs | `core/`       |
  | `v1/helpers/getTimeZoneName.ts`, `v1/types/supabase.ts`                                                                                                                           | `core/`       |
  | `v1/auth/{guards,strategies,authenticated-user.ts,current-user.decorator.ts}`                                                                                                     | `core/auth/`  |
  - `src/supabase/` and `src/utils/` are already outside v1 and stay where they are.

- **Stays in v1** because these are v1 API surface:
  - `auth.controller` and `auth.service` (`/v1/auth/login`…)
  - `base-data.service.ts` (v1 telemetry base)
  - `v1-route-input-contract.spec.ts` and its snapshots
- **Auth module split:**
  - A new `core/auth/core-auth.module.ts` provides and exports `JwtAuthGuard` and
    `SupabaseStrategy`.
  - v1 `AuthModule` imports it and keeps its controller and `AuthService`.
  - Check during the move whether the guard depends on `AuthService`.
- **How:**
  - A one-off script rewrites every relative import that resolves into or out of a moved file.
  - Then `tsc --noEmit`, lint, and the full jest run.
  - `no-raw-scope-filters.spec.ts` gets its `ALLOWED_DIR` updated to `core/authz`, and it
    scans `v2` as well.
  - The diff must be renames plus import changes only.
- Update the README's code-layout section: `core` (shared), `v1` (frozen surface), `v2` (new
  work).

### 2b. PR 2: v2 skeleton plus the soil analytics endpoint

- **Skeleton:**
  - `src/v2/v2.module.ts`, imported by `app.module.ts`.
  - Feature modules live in `src/v2/<feature>/`. Controllers use
    `@Controller({ path: '…', version: '2' })`.
  - v2 may import `core` and `supabase`, and **never** v1 feature modules.
  - `src/v2/v2-route-input-contract.spec.ts` follows the v1 contract spec.
  - `main.ts`: the description lists v2. The docs stay on v1 by default until v2 has more
    endpoints.
- **v2 conventions** (written in the README):
  - camelCase JSON, as the newest v1 DTOs (overview) already use. No raw DB rows in responses.
  - Dates are `from`/`to` (inclusive local dates) plus an IANA `timezone`.
  - List responses are `{ data, total }`.
  - Errors use the same `ErrorResponseDto` as v1.
  - DTOs use class-validator and Swagger decorators.

**Endpoint and files** (`src/v2/soil-analytics/`, a module importing `CoreModule`, `AuthzModule`
and `SupabaseModule`)

- `soil-analytics.controller.ts`: `GET /v2/soil/:dev_eui/analytics?from=YYYY-MM-DD&to=YYYY-MM-DD&timezone=Area/City&resolution=hour|day`.
  - `from`/`to` are inclusive local dates.
  - The timezone is checked with `TimezoneFormatterService.assertValidTimeZone`.
  - Span ≤ 366 days; `hour` only for spans ≤ 31 days.
- `soil-analytics.service.ts`:
  - `assertDeviceAccess(user, devEui, Action.DataRead)`, then a soil-type check (400 for other
    types).
  - Reads the location's lat/long and the device's crop targets, then calls the RPC.
- `analytics/`, pure modules with jest specs:
  - `local-time.ts`
  - `solar.ts`: twin of the app's `solar.ts`, with the same test vectors.
  - `crop-bands.ts`: port of the rules in `soil-crop-targets.ts` (day/night/all fallback, EC
    `soil_ec_1to5` fallback, CO₂/VPD judged in daytime only), with parity tests.
  - `compute.ts`.
- `dto/soil-analytics.dto.ts`.
- Rows in `v2-route-input-contract.spec.ts`.

**Response** (metric units; the client converts)

- Dense `series` with nulls for gaps: `t[]` plus avg/min/max per field. At day resolution the
  series is the daily table.
- Daily rows, each with:
  - hours covered; `partial` below 20 h, left out of averages
  - avg/min/max
  - day and night averages: sun at the location, else 06:00–16:00
  - DLI = Σ hourly ppfd × 0.0036
  - GDD
  - humid hours (RH ≥ 90 %)
  - VPD
- 24-hour profile by local hour.
- Summary for the whole period:
  - avg/min/max and the SD of hourly means (labelled as such)
  - day/night averages and DIF
  - DLI average and total
  - GDD total
  - coverage %
- Crop band: hours below/in/above the optimal band per metric, plus the **bands actually used**.

## Step 3: CWUI 0.1.125 (committed after Kevin's OK; Kevin publishes)

**`CwCompareChart`** (new; extending `CwResponsiveLineChart` would not work):

- That chart is canvas, so printing copies it blank. It also gives every series its own y-axis
  and supports only time on the x-axis.
- Data: points `{x, t, v}`.
- `xMode`: `time` (two sensors), `elapsed` (day N of each period), `hourOfDay` (profile).
- Props: `timeZone`, `band` (neutral shading), `stale` (dimmed frame).
- Fluid and print-safe: an SVG `viewBox` with non-scaling strokes, plus HTML ticks, legend and
  end labels. Tick density thins by container width.
- Crosshair tooltip shows both sides with their own dates. Missing data shows as gaps.

**`CwCompareScorecard`** (new):

- Rows grouped, with an optional highlighted outcome group.
- Dumbbell on a shared scale including the band, with CwTooltip on its parts.
- Signed difference as text. Stacks via container query.

**Shared work:**

- Built-in EN/JA text through `cwTextFor` (the `dliCardText.ts` pattern).
- Types and exports in `index.ts`.
- Demo routes plus `demoNav` and `demoPageDocs` entries, and vitest for the pure logic.
- Version 0.1.125.

## Step 4: app (`/compare`)

**Prerequisite:** the day/night DIF work is still uncommitted on `develop`. It gets committed
first, then the comparison branch starts from `develop`.

1. **v2 client plumbing:**
   - `PUBLIC_API_BASE_URL` ends in `/v1` today, for example `http://…/v1` in `.env.local`.
   - `#lib/config/public.ts` gains `apiV2BaseUrl`, derived by swapping the trailing `/v1` for
     `/v2`. No env change on Vercel. A spec covers trailing slashes, and a base URL without
     `/v1` gets `/v2` appended.
   - The composition roots (`#lib/services/client.ts`, `#lib/server/services.ts`) build a second
     `FetchHttpClient` for v2, with the same token handling.
   - v2 repositories and DTOs live in `#lib/api/v2/`: `dtos.ts` and
     `repositories/soil-analytics.repository.ts` (interface + Http).
   - `AppServices` stays flat (`soilAnalytics`): the API version is a detail of the repository.
   - Add the `repository-contract.ts` row, update `testing/mock-services.ts`, and serve
     `/v2/soil/:eui/analytics` with fictional data in `scripts/e2e-stack.mjs`.
   - Add a short "API v2" note to the app's CLAUDE.md architecture section: new endpoints are
     v2, and the v2 repositories live in `#lib/api/v2`.
   - Pin cwui 0.1.125.
2. **`src/routes/compare/`:**
   - `+page.server.ts` (`PageServerLoad`): the soil device list from
     `locals.services.devices.getAllDevices()`, filtered on `data_table_v2 === 'cw_soil_data'`,
     with names, location, crop, lat/long. It also returns the parsed params. No telemetry is
     fetched here: the server doesn't know the browser's time zone.
   - `compare-params.ts`:
     - Parses and validates `dev_eui_a`, `dev_eui_b`, `from_a`, `to_a`, `from_b`, `to_b` and
       `backTo`.
     - Fills defaults: only A given → same sensor, last 30 days vs the 30 days before. A and B
       given → both last 30 days.
     - Every default is clamped to `dataFrom`. Until enough data exists, period B is the most
       recent equal-length window that fits, or the B side shows the "data starts on …"
       notice.
     - Writes them back with `goto(…, { replaceState: true, noScroll: true, keepFocus: true })`,
       so every URL is complete and shareable.
     - The mode comes from the URL; there is no `mode` param.
   - `compare-controller.svelte.ts`:
     - Follows the `OverviewRanges` pattern.
     - Fetches each side with timezone = `preferences.timezone ?? browser zone`.
     - Caches per (eui, from, to, tz, resolution) and aborts superseded requests.
     - Keeps `shown` while `pending` is in flight.
   - `compare-view.ts`: unit conversion with `convertSensorValue` / `resolveDisplayUnit`,
     common versus one-sided metrics, chart and scorecard rows. Crop bands are shaded only when
     both sides have the same crop.
   - `compare-findings.ts`: the rule engine (below).
   - Components: `+page.svelte`, `CompareControls.svelte`, `CompareReport.svelte`,
     `CompareDailyTable.svelte`.
3. **Print:**
   - The print button calls `printElement(reportEl, { title, prepare })`.
   - `prepare` drops the controls and opens the collapsed table.
   - An `@media print` header shows sensors, ranges, crops, coverage and the generation date.
   - Chart cards get `break-inside: avoid`.
   - The daily table prints in full for ≤ 31 days, as weekly rows beyond that.
4. **Entry points:**
   - Side nav: `Sidebar.svelte` `navItems` gets "Compare" / 比較, after Overview.
   - Device page: `DeviceDashboardHeader.svelte` gets a `compareHref: string | null` prop. The
     device `+page.svelte` sets it only when `data.dataTable === 'cw_soil_data'`, to
     `/compare?dev_eui_a=…&backTo=…`. The button sits in `.device-header__actions` before
     Settings.
5. **Strings:** `messages/{en,ja}.json`, regenerated with `pnpm run paraglide`.

### Findings rules (deterministic; thresholds to sign off)

- **Ranking:** findings are ranked by size relative to each threshold. At most 5 are shown.
- **Coverage:** a side below 70 % coverage gets a caveat finding, and no finding cites that
  side's affected metric.
- **Unequal periods:** when the periods differ in length, findings use per-day values (DLI per
  day, GDD per day). Totals appear only when the lengths match.

| Topic             | Fires when                                                                                            | Example wording                                        |
| ----------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Light             | Average DLI differs ≥ 10 %                                                                            | "B received 18 % more light (14.2 vs 12.0 mol/m²/day)" |
| Heat              | GDD per day differs ≥ 10 %                                                                            | (sentence in the same style)                           |
| Day temperature   | Average differs ≥ 1 °C                                                                                | (sentence in the same style)                           |
| Night temperature | Average differs ≥ 1 °C                                                                                | (sentence in the same style)                           |
| DIF               | Differs ≥ 1.5 °C                                                                                      | (sentence in the same style)                           |
| Soil moisture     | Average differs ≥ 3 points, or the SD of hourly means differs ≥ 30 % ("irrigation was steadier on A") | (in the row)                                           |
| Root zone         | Soil temperature differs ≥ 1 °C, or the EC average differs ≥ 15 %                                     | (sentence in the same style)                           |
| Crop targets      | Time in the optimal band differs ≥ 10 percentage points                                               | "A spent 32 h below its moisture target, B 4 h"        |
| Disease risk      | Humid hours differ ≥ 24 h                                                                             | (sentence in the same style)                           |
| VPD               | Time in band differs ≥ 10 points                                                                      | (sentence in the same style)                           |

## Harvest preparation (designed now, built when the tables exist)

- **Proposed future schema:**
  - `cw_crop_cycles` (id, location_id, crop_type_id, name, planted_on, ended_on, area_m2,
    notes).
  - `cw_harvests` (id, cycle_id, harvested_on, quantity_kg, grade, notes).
- **Now:** the scorecard's Outcome group and the mockup slot exist.
- **When the tables arrive:**
  - Each side shows the cycles its period overlaps, with yield and yield per m².
  - Two-period mode gains "days after planting" alignment.
  - Findings can relate yield to the drivers.
- No speculative API fields or empty notices ship before then.

## Rollout order

1. Mockup approved. In parallel, the API core-move PR (2a) goes to develop.
2. Kevin merges 2a while no other API branch is open, after the route-table proof.
3. Kevin runs 046 (no backfill; it seeds from that day's midnight), then it is verified
   read-only.
4. API v2 PR (2b) → develop, then Kevin's master release. v1 is untouched apart from the
   import paths changed in 2a.
5. CWUI commit (on Kevin's OK) → Kevin publishes 0.1.125.
6. App PR → develop.

Nothing is committed or pushed without Kevin's go-ahead.

## Verification

- **SQL** (read-only checks after 046 is run):
  - The rollup starts at that day's Asia/Tokyo midnight, with about 16–24 rows per completed
    hour.
  - The last full hour matches an aggregate of the raw rows.
  - Both cron jobs appear in `cron.job`, and the next day their runs succeed in about 10 ms
    (hourly) and under 0.5 s (nightly).
  - After a week, `EXPLAIN ANALYZE` of `cw_soil_hourly_range` shows an index-only scan in
    < 50 ms.
  - Re-check the daily cron total against the 115 s/day baseline.
- **API core move (2a):**
  - `git diff -M --stat` shows only renames plus import-line changes.
  - `tsc --noEmit`, lint and the full jest suite pass, and the v1 route contract snapshots are
    unchanged.
  - After the develop deploy, compare the `/docs-json-v1` paths from before and after the
    change: they must be identical.
- **API v2 (2b):**
  - `/v2/soil/:eui/analytics` appears in `/docs-json-v2`.
  - `/v1/soil/:eui` still answers as before.
  - jest for compute (Asia/Tokyo, a DST zone, partial days, DLI, GDD, bands, EC fallback,
    empty input), solar parity and the service. The service tests cover denied access before
    the RPC, a non-soil device → 400 and an RPC error → 500.
  - Contract rows for a bad timezone, a bad date, span > 366 days and hour resolution > 31
    days.
  - After deploy: call the preview endpoint for the bench soil board and for a TME sensor.
- **CWUI:**
  - vitest and `svelte-check`.
  - Demo pages looked at in Chrome at 390, 834 and 1280 px, light and dark, EN and JA.
  - Print preview of the demo pages.
- **App:**
  - Full coverage suite (≥ 90 %), `pnpm run check`, `pnpm build`.
  - Specs for params, controller, findings (every rule both ways, plus suppression), view,
    `page.server`, `page.svelte` (print stubbed through printElement's `print` option),
    Sidebar and DeviceDashboardHeader.
  - A soil-analytics route in the mock API (`scripts/e2e-stack.mjs`) with fictional data, so
    the page can be screenshotted at three widths and print-previewed.
  - Compare those screenshots against the approved mockup.
