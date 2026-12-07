# Savent user acceptance and exploratory testing

**Test date:** 5 December 2026 (Australia/Sydney) · **Baseline:** `0d3832e`

## Executive summary

Savent’s main personal-finance workflows worked in agent-led Chrome testing with fictional AUD data. Independently calculated account balances, transfers and monthly totals matched the values shown in the app. Four problems were confirmed before remediation: ambiguous overspending labels, vague email validation, an oversized amount reaching the database and producing a generic error, and an open tab that kept displaying history after sign-out in a second tab.

**Verdict: Ready with minor limitations** for a public demonstration of the tested workflows. This is not a production sign-off. Hosted performance, other browser engines and full accessibility were not verified. No human participants took part.

## Method and data safety

- Used a real Chrome 158.0.8127.108 process with Playwright and disposable browser profiles. Used the visible interface for registration, navigation, form entry, history, editing, archiving, confirmation dialogs and sign-out. Network interception was limited to delaying a synthetic transaction request and aborting one sign-in request on the local app.
- Ran Savent with its existing `npm run dev` command. The usual runtime was configured for Supabase, but this run explicitly overrode it to use a freshly migrated `uat_bzgtasql` schema in the loopback-only Docker `savent_test` PostgreSQL database. It used neither the ordinary development database nor the automated suite’s `public` schema for browser mutations. No credentials are recorded here. The seeded demo clone was inspected without financial edits.
- Registered separate `@example.test` accounts. First-time and impatient behaviour was tested on the registration/sign-in and transaction forms. The student handled rent, groceries, public transport and savings. The professional handled salary, repeat monthly expenses, account transfers and touch entry. The returning persona exercised the populated student workspace. Keyboard and mobile behaviours were evaluated independently.
- Inputs and independently calculated cent totals were specified before asserting browser output. Baseline defects were captured before fixes; the browser cases and supplementary automated suite serve different purposes.
- Default viewport was 1440 × 900, with seven other responsive sizes and separate 390 × 844 touch emulation. The isolated email validation guest used 1280 × 720. Locale and timezone for the main run were `en-AU` and `Australia/Sydney`.
- Cleanup targeted eight exact fictional profile emails from four runs (tags `d0561d`, `dcc44c`, `d7b2bf`, `3b1dda`) in the isolated schema. It removed those profiles and their 37 transactions, 2 budgets, 28 accounts, 68 categories and 16 sessions. The cloned demo still had its original 37 transactions. No database was reset and no personal, hosted or production data was touched.

## Execution record

The baseline ran 36 scenarios: **32 passed, 4 failed, 0 partial, 0 blocked and 0 not applicable**. Baseline pass rate was **88.9%** (32 ÷ 36). Each repeated scenario counts once per run; unexecuted coverage and optional capabilities do not enter the denominator. Responsive sizes count individually because each ran an independent set of navigation and dialog assertions.

All **36 baseline scenarios passed on the clean browser rerun**. An earlier rerun was interrupted by the automated build regenerating files that the development server watches; the affected scenarios were repeated in isolation. The table records the original outcomes, not the rerun outcomes.

| Case     | Persona             | Preconditions and UI actions                                                                                               | Expected and observed baseline result                                                                  |
| -------- | ------------------- | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| AUTH-01  | First-time          | Open protected Transactions as a guest; submit empty and malformed email                                                   | Sign-in shown, native constraints stop invalid submissions. Pass.                                      |
| AUTH-02  | Inexperienced       | Register with a five-character password                                                                                    | Browser requests at least eight characters. Pass.                                                      |
| AUTH-03  | First-time          | Register a student with surrounding whitespace in the display name                                                         | Name trimmed; new workspace opens at $0.00. Pass.                                                      |
| AUTH-04  | First-time          | Register from another profile with existing student email, then a distinct address                                         | Duplicate rejected; separate professional account created. Pass.                                       |
| AUTH-05  | Returning           | Sign out, use Back and Forward, enter a wrong password, then retry                                                         | History navigation stays signed out; bad credentials explained; retry succeeds. Pass.                  |
| ACC-01   | Student             | Add checking, savings and cash with opening balances                                                                       | All three appear; checking $1,000.00 and savings $50.00. Pass.                                         |
| ACC-02   | Student             | Attempt duplicate account name; rename cash account with an ampersand                                                      | Duplicate blocked; new name persists. Pass.                                                            |
| ACC-03   | Student             | Cancel, then confirm archive of a savings account with a transfer                                                          | Existing transfer retained, account unavailable for new entries. Pass.                                 |
| CAT-01   | Student             | Add a custom expense category, try a duplicate, then rename it                                                             | Duplicate blocked; edited category shown. Pass.                                                        |
| CAT-02   | Student             | Record a cinema expense and archive its category                                                                           | Existing label remains, archived option is unavailable in new entries. Pass.                           |
| FIN-01   | Student             | Enter campus pay, rent, groceries and Opal travel from the known opening balance                                           | Checking $2,479.08; portfolio $2,529.08; income $2,450.75; expenses $971.67. Pass.                     |
| FIN-02   | Student             | Transfer $300 to savings, record $0.10 and $0.20 expenses                                                                  | Portfolio reduced only by $0.30; checking $2,178.78, savings $350.00. Pass.                            |
| TX-01    | Student             | View groceries; close with Escape; cancel one edit; save another; cancel and then confirm a delete                         | Correct row changed or removed; cancelled actions preserved data; focus restored. Pass.                |
| TX-02    | Returning           | Sort by amount, change rows per page, paginate, search for Opal, apply a date filter and clear filters                     | Expected rows and empty state shown; clear restores results. Pass.                                     |
| TX-03    | Inexperienced       | Enter zero, negative, excessive decimals and an empty description                                                          | Native form constraints prevent invalid rows. Pass.                                                    |
| TX-04    | Impatient           | Double-click Add transaction during a 550 ms request delay                                                                 | Exactly one POST and one $42.50 row. Pass.                                                             |
| BUD-01   | Student             | Create a $400 grocery budget, edit to exact spend, add a one-cent expense                                                  | $86.78 spent against $86.77, but the row says “−$0.01 left”. Fail; D-03.                               |
| BUD-02   | Student             | Confirm removal of the grocery budget                                                                                      | Budget disappears; grocery transaction remains. Pass.                                                  |
| REP-01   | Returning           | Record a July 31 internet bill; compare July and August in Overview and Reports                                            | July expense $79.99 with no income; August income $2,450.75; month stays selected on navigation. Pass. |
| SEC-01   | Two users           | Compare the professional’s fresh workspace with populated student Accounts, Categories, Transactions, Overview and Reports | No student records shown in professional view; balance $0.00 and no transactions. Pass.                |
| SEC-02   | Returning           | Open student history in two tabs; sign out in the first                                                                    | The second tab should hide history immediately; it needed a reload. Fail; D-01.                        |
| RET-01   | Returning           | Enable dark mode, reload, then open a new transaction tab in the same profile                                              | Session, theme and campus pay persist. Pass.                                                           |
| NET-01   | Inexperienced       | Abort one sign-in request through Chrome and retry normally                                                                | Connectivity error differs from bad credentials; retry signs in. Pass.                                 |
| VAL-01   | Inexperienced       | Submit `person@savent`, which Chromium accepts as syntactically valid                                                      | An email-specific explanation was expected; only a generic validation error appeared. Fail; D-02.      |
| VAL-02   | Inexperienced       | Submit a transaction amount of $1,000,000,000,000.00                                                                       | Clear range message was expected; generic failure appeared and no row was created. Fail; D-04.         |
| A11Y-01  | Keyboard            | Activate Skip to main content from Transactions                                                                            | Main region receives focus without changing workspaces. Pass.                                          |
| A11Y-02  | Keyboard            | Open edit with Enter, repeatedly Tab and Shift+Tab, then Escape                                                            | Focus remains inside and returns to the Edit button. Pass.                                             |
| MOB-01   | Mobile/professional | Use 390 × 844 touch emulation to add a transport expense and open Accounts                                                 | $35.20 transaction appears and Everyday shows −$35.20. Pass.                                           |
| RWD-1920 | Responsive          | At 1920 × 1080, open all five workspaces and open/cancel transaction edit                                                  | No document overflow; dialog fits and can be dismissed. Pass.                                          |
| RWD-1440 | Responsive          | Repeat at 1440 × 900                                                                                                       | Same result. Pass.                                                                                     |
| RWD-1366 | Responsive          | Repeat at 1366 × 768                                                                                                       | Same result. Pass.                                                                                     |
| RWD-1024 | Responsive          | Repeat at 1024 × 768                                                                                                       | Same result. Pass.                                                                                     |
| RWD-768  | Responsive          | Repeat at 768 × 1024                                                                                                       | Same result. Pass.                                                                                     |
| RWD-390  | Responsive          | Repeat at 390 × 844                                                                                                        | Same result. Pass.                                                                                     |
| RWD-375  | Responsive          | Repeat at 375 × 667                                                                                                        | Same result. Pass.                                                                                     |
| RWD-320  | Responsive          | Repeat at 320 × 640                                                                                                        | Same result. Pass.                                                                                     |

### Supplemental browser scenarios

These four additional checks passed at 1024 × 768 using the populated fictional profiles. In total, **40 distinct scenarios passed final verification** (36 repeated and four additional). An incidental notification obstruction was documented separately from the pass rate.

| Case   | Persona               | Expected and observed result                                                                                                                                                                                                                                                                                                            |
| ------ | --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PRO-01 | Salaried professional | Created salary and emergency-savings accounts, entered salary, rent and internet, transferred $300, and checked the balances and August report. Expected and observed balances: $7,970.76 in Salary offset, $1,300.00 in Emergency savings, −$35.20 in Everyday; total $9,235.56. August income $5,200.75 and expenses $1,965.19. Pass. |
| BUD-03 | Salaried professional | Rejected zero, over-limit and duplicate rent budgets. $1,850.00 spent against a $1,700.00 August limit showed $150.00 over budget; July had no budgets. Pass.                                                                                                                                                                           |
| RET-02 | Returning             | Closed Chrome completely, relaunched the same disposable profile, opened Transactions and Accounts, then signed out. The session, dark theme and student records survived the restart. Pass.                                                                                                                                            |
| ACC-04 | Inexperienced         | Tried to create an account with a −$1 trillion opening balance. The form explained the supported range and no account appeared. Pass after clearing a notification (D-05).                                                                                                                                                              |

### Local timing observations

In the clean rerun, the duplicate-submit scenario took 993 ms including the injected 550 ms delay, the two-tab sign-out scenario took 358 ms, and the aborted sign-in and retry scenario took 247 ms. These are elapsed times for automated browser scenarios, not isolated API latencies or hosted performance measurements. The largest workspace viewed was the 37-transaction demo clone, not a load test.

## Feature and journey results

- **Authentication and onboarding:** Registration, duplicate protection and sign-in recovery worked. The new workspace correctly displayed zero without setup effort. It does not walk users directly through account → transaction → budget; a short checklist could help first-time users find those screens sooner. [Empty dashboard](evidence/empty-dashboard.png)
- **Accounts, categories and transactions:** Create, edit, archive and confirm flows worked; archives did not erase referenced history. Transfers did not count as spending. Search, paging and sorting helped locate older entries. The correction journey included a cancelled edit, an actual correction and confirmed deletion of a separate entry.
- **Budgets, dashboard and reports:** Category spend reached $86.77 exactly against a limit of $86.77; a one-cent expense took it to $86.78. July and August totals were distinct, and the selected month carried from Overview to Reports. Report labels and the category list made the graph easier to understand. [Populated report](evidence/reports.png)
- **Privacy, responsiveness and accessibility:** Guest and sign-out navigation stayed protected. Separate accounts did not share visible records. The five workspaces and edit interaction worked down to 320 px in Chrome; actual touch input was simulated at 390 px. The keyboard skip link and modal focus behaviour passed. This is not a screen reader or standards conformance audit.

### Independent financial checks

| Step                                        | Arithmetic, in AUD                                | Expected          |
| ------------------------------------------- | ------------------------------------------------- | ----------------- |
| Student checking after core entries         | $1,000.00 + $2,450.75 − $850.00 − $86.47 − $35.20 | $2,479.08         |
| Portfolio before transfer                   | $2,479.08 + $50.00                                | $2,529.08         |
| Checking after transfer and small expenses  | $2,479.08 − $300.00 − $0.10 − $0.20               | $2,178.78         |
| Savings after transfer                      | $50.00 + $300.00                                  | $350.00           |
| Portfolio after transfer and small expenses | $2,178.78 + $350.00                               | $2,528.78         |
| August expenses after small adjustments     | $850.00 + $86.47 + $35.20 + $0.10 + $0.20         | $971.97           |
| July reporting                              | $79.99 internet bill on July 31, no July income   | $79.99 expenses   |
| Grocery budget threshold                    | $86.47 + $0.10 + $0.20 + $0.01 − $86.77           | $0.01 over budget |

### End-to-end journey disposition

1. **Setting up finances:** Completed registration, opening balances, custom category, income, expenses, the first budget and dashboard review.
2. **Managing a weekly budget:** Completed expense entry, budget review, correction and sign-out across the student scenarios. The first run exposed the over-budget copy problem.
3. **Monthly review:** Completed July/August comparison, verified category reporting and adjusted a monthly budget. Arbitrary custom reporting ranges were not tested as the dashboard and report share a month picker.
4. **Recovering from mistakes:** Completed view/edit, cancellation and deletion. The full balance arithmetic above covers the controlled scenario before the later grocery correction; the correction and deletion were independently verified in history.
5. **Returning to Savent:** Verified reload, new tabs and a real Chrome restart with the same browser profile. The session, theme and history persisted.
6. **Managing multiple accounts:** Completed distinct account setup, transfer, individual balances and aggregate checking. Traffic stayed inside the synthetic schema.

## Defect register and remediation

| ID                                             | Severity | Reproduction and original impact                                                                                                                                                                                                                | Fix and evidence                                                                                                                                                                                                                                         |
| ---------------------------------------------- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D-01: Signed-out history remains visible       | Medium   | Open Transactions in two tabs on one session; sign out in tab A. Tab B keeps showing financial data already rendered until reload. Reload did reject the session; no access to a different user or continued server authorisation was observed. | Broadcast a sign-out marker between same-origin tabs without including credentials or financial data; clear the peer workspace. [Before](evidence/sign-out-before.png).                                                                                  |
| D-02: Generic invalid email response           | Medium   | Sign in with `person@savent` and an otherwise valid-form password. Instead of explaining the address format, the UI displays “The request did not pass validation”.                                                                             | Reuse the shared authentication schemas before submitting; report the specific field issue from validation. [Before](evidence/email-before.png) · [After](evidence/email-after.png).                                                                     |
| D-03: Confusing overspend label                | Medium   | Spend $86.78 against an $86.77 grocery budget. The green aggregate and row show negative “remaining”/“left” copy rather than telling the user they overspent. The amount was mathematically correct.                                            | Use “$0.01 over budget” in the summary and row and give the summary a warning treatment. [Before](evidence/budget-before.png) · [After](evidence/budget-after.png).                                                                                      |
| D-04: Oversized amount returns a generic error | Medium   | Add a $1 trillion transaction. The form accepts it and the backend cannot store it in its decimal column; the only feedback is “An unexpected error occurred”.                                                                                  | Bound submitted transaction amounts, budgets and opening balances to the stored decimal precision in shared input schemas and give browser feedback. No database migration or wider change to amount calculations. [Before](evidence/amount-before.png). |

**Browser retest:** D-01 through D-04 are resolved for the tested Chrome cases. The second tab returned to sign-in without reload; the malformed email produced “Enter a valid email address”; the budget row displayed “$0.01 over budget”; and Chrome prevented the oversized transaction submit and identified the actual maximum.

**D-05: A notification can intercept clicks on a form (Low, now resolved).** At 1024 × 768, after saving a budget, immediately switch to Accounts and submit another form while the success notification remains visible. The notification overlapped the Add account button and intercepted the click. Dismissing the notification or waiting for it to clear allowed normal submission. [Original evidence](evidence/notification-overlap.png) · [7 December retest](evidence/notification-after.png)

## Usability assessment

These are expert observations from this exercise, not satisfaction survey results or performance benchmarks.

| Dimension             | Score | Rationale                                                                                                                            |
| --------------------- | ----: | ------------------------------------------------------------------------------------------------------------------------------------ |
| First-time experience |  8/10 | Registration opens a usable empty workspace; a prompt to create an account and transaction would help.                               |
| Navigation            |  9/10 | Five clearly labelled destinations and a shared reporting month made switching predictable.                                          |
| Financial management  |  8/10 | Straightforward account, transfer and budget flows; adjustments sometimes require moving between pages.                              |
| Visual consistency    |  8/10 | Cards, buttons and dialogs look coherent in the observed pages; clearer overspend treatment helped.                                  |
| Mobile usability      |  8/10 | A touch expense and account review worked; the smallest sizes were emulated, not physical devices.                                   |
| Accessibility         |  7/10 | Name-based controls, the skip link and keyboard modal behaviour passed; full AT, contrast and native browser zoom were not verified. |
| Perceived performance |  8/10 | Local navigation felt quick and the delayed submit did not duplicate the record; hosted speed is unknown.                            |
| Error handling        |  8/10 | Incorrect credentials and connectivity failures are distinguishable; input-specific errors improved after fixing two reproductions.  |
| Financial accuracy    |  9/10 | Controlled sums, cent precision, transfers, budget threshold and monthly cutover matched; not a full accounting audit.               |
| Overall satisfaction  |  8/10 | Practical for everyday manual tracking; onboarding guidance and wider device testing would improve confidence.                       |

## Original release follow-up: 5 December 2026

- **Critical release blockers:** None observed in this scope; this does not rule out untested defects.
- **Important:** Test real iOS Safari and Firefox; verify native 125%, 150% and 200% zoom, screen reader and contrast; repeat on a dedicated non-production hosted environment; evaluate explicit concurrent-edit behaviour, real session timeout and performance with thousands of records.
- **Minor polish:** Address the notification overlap, add contextual links to the first account and transaction in the empty workspace, and consider showing a true zero expense as `$0.00` rather than `-$0.00`.
- **Future features, not counted as bugs:** Bank/CSV import, recurring transaction automation and richer reporting ranges. Password-visibility and recovery controls were outside the flows verified here. Other unusual entry cases (very long fields, refunds, future dates and switching away from a draft) were not comprehensively checked.

## Release follow-up: 7 December 2026

This targeted follow-up did not repeat the original 40 scenarios. It used Chrome 158.0.8127.108, Playwright Firefox 159.0, and Playwright WebKit 27.2 against the normal development UI with fictional AUD data. WebKit is not the Safari application. The 390 × 844 touch layout was emulated and no physical phone, keyboard-only Safari session, or human screen-reader session was used.

### Improvements and browser verification

| Item                           | Result                                                                                                                                                                                                                                                                                                                                    |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D-05 notifications             | Notifications now occupy a separate viewport row with their own scroll space when needed, so the workspace and its forms remain clickable. Verified saving another account while a notification remained visible at 1440 × 900, 1024 × 768 and 390 × 844. The latest notice appears first; its timeout pauses on hover or keyboard focus. |
| D-06 zero totals               | Empty monthly and filtered totals now show `$0.00`, not `-$0.00` or `+$0.00`. Real income and expense totals keep their signs.                                                                                                                                                                                                            |
| Empty-month guidance           | Overview now links directly to transaction entry and account management, and can focus the category budget selector. [First-time Overview](evidence/empty-guidance.png)                                                                                                                                                                   |
| D-07 WebKit focus              | Tab could escape the edit dialog in WebKit. Tab and Shift+Tab now cycle through the dialog’s enabled controls consistently. Closing with Escape restores focus to Edit.                                                                                                                                                                   |
| D-08 concurrent edits          | A stale second tab silently overwrote a $16.00 update with $18.00. The app now sends the version it opened, and the API rejects stale updates atomically. The first edit survived the browser retest.                                                                                                                                     |
| D-09 lost response after save  | A browser retry after the database committed previously added a second identical expense. Same-form retries now reuse a per-user submission ID. The replay returned the same record, without another expense. This does not match or deduplicate an intentional new entry after a full reload.                                            |
| D-10 concurrent session expiry | Expiry could return a generic error when requests raced to remove the same session. Cleanup is now safe when repeated; two open tabs returned to sign-in and re-authenticated without a generic error.                                                                                                                                    |

Six representative groups passed in **each** engine: registration and empty-month actions; adding an account; expense, transfer and keyboard edit dialog; budget and report totals; notifications and touch-width navigation; and reload, cross-tab sign-out and sign-in. Local reliability also passed seven focused checks: stale edit, draft/long input, historical and future dates, two retryable disconnects, refresh after commit, lost response after commit, and two-tab session expiry. Navigating away still discards an unsaved draft without a prompt; it never writes the draft. Description and notes were limited to 120 and 500 characters. A manual income credit can represent money returned, but there is no linked refund or spending-offset workflow.

### Accessibility

- Verified visible focus, keyboard activation, forward/reverse focus order and Escape in edit dialogs. The invalid-email field receives focus and is marked invalid and associated with its error text. Verified named navigation in the browser accessibility tree, notification status semantics, and non-colour-only budget information.
- Chromium’s **native tab zoom** was set and read back at 125%, 150% and 200% using a temporary Chrome for Testing extension, not CSS transforms. The effective widths of a 1440 px view were 1152, 960 and 720 CSS pixels. Overview, Accounts, Transactions, Reports and the edit dialog remained usable without whole-workspace horizontal overflow. [200% evidence](evidence/native-200-percent.png)
- Adjusted muted text and dark-mode button foregrounds; checked representative contrast numerically: light muted text on background **5.19:1**; light primary text **5.27:1**; dark primary text **8.73:1**; dark danger text **8.98:1**. At 390 px, observed controls included Transactions navigation ~86 × 29 CSS px, theme toggle 38 × 38, and notification dismissal 40 × 40. This does not establish target size for every control.
- Five final Chrome axe scans (sign-in with validation error, light Overview, dark Transactions, dark edit dialog and dark mobile Accounts) returned **zero detected violations** for the selected WCAG 2.0/2.1 A/AA rules. Some contrast and semantic checks were marked incomplete and still need manual assistive-technology review. This is not a conformance claim.

### Local scale and performance

Chrome, local Node/Vite/Express, Docker PostgreSQL on loopback, no throttling. One disposable profile was populated progressively with six months of fictional income, expenses and transfers. Each cell is the median of five browser interactions in milliseconds, from starting the action until an expected UI result appeared. The Overview sample includes a fresh page load and session restoration; other columns start from the running app. One workstation and browser session were measured, not a concurrency or load test.

| Records | Overview | Open history | Next page | Exact search | Monthly reports |
| ------: | -------: | -----------: | --------: | -----------: | --------------: |
|     100 |    64 ms |        82 ms |     60 ms |        69 ms |           76 ms |
|   1,000 |   119 ms |        80 ms |     63 ms |        84 ms |           92 ms |
|   5,000 |   221 ms |        73 ms |     65 ms |       116 ms |          225 ms |
|  10,000 |   213 ms |        70 ms |     65 ms |       129 ms |          238 ms |

At 10,000 records the app showed 1,000 pages of ten, and the expected aggregate balance was **$133,010.00**. Exact December income was **$41,040.25**, expenses **$18,827.58** and grocery budget spending **$15,489.25**. Verified individual balances, matching dashboard/report expenses and grocery category results at each size. Reports were the slowest measured actions; the local results did not justify a query redesign. This dataset was never sent to Supabase. The release schema cleanup removed nine verified fictional profiles and 10,027 transactions without deleting the schema or touching another user.

### Hosted-development smoke test

Started the normal `npm run dev` against the existing Supabase development settings; `docker compose ps` showed no Savent services running and the readiness endpoint returned 200. Chrome registered one fictional account, edited its opening balance, recorded and retrieved one expense, created and edited one budget, and verified Overview and Reports. Incorrect credentials returned an understandable error, the successful sign-in restored access, and reload kept the session. No demo or personal data was used. The TLS-verified migration role then removed exactly the fictional profile and its expense, with its other records removed by cascade.

| Browser measurement (one hosted observation)       |  Elapsed |
| -------------------------------------------------- | -------: |
| Registration to signed-in workspace                | 1,649 ms |
| Successful sign-in including navigation and typing |   368 ms |
| Overview with verified totals                      |   839 ms |
| Fresh Reports page including session restoration   | 1,909 ms |
| Account edit and balance confirmation              | 2,721 ms |
| Transaction create and reload confirmation         | 3,397 ms |
| Budget create and edit with two confirmations      | 3,483 ms |

These are end-to-end elapsed times on the developer’s connection to Supabase. The write rows include several form operations and refreshes; they are not single API latencies. Unlike the local dataset exercise, the hosted smoke deliberately used one record per feature and does not measure throughput or peak load.

### Security and release gates

- A fresh `npm audit --omit=dev` on 7 December reported zero known vulnerabilities. No dependencies were changed. This is a registry snapshot, not a comprehensive security audit.
- Reviewed HTTP-only session cookies, hashed tokens, no-store API responses, per-user queries, generic errors and structured logs. The production sample enables secure cookies, expects an HTTPS reverse proxy, and requires a metrics bearer token. Production demo seeding is already refused; now the built client also omits the seeded demo hint. No real demo workspace was changed.
- Verified hosted PostgreSQL over certificate- and hostname-checked TLS using the existing development CA. Read-only privilege checks confirmed the runtime role cannot create schema objects, read migrations or delete users. The `anon`, `authenticated` and `service_role` Data API roles had no access to the private schema. The separate migrator could perform the scoped cleanup. An auxiliary connection without the development CA failed as expected and was not retried without certificate verification.
- **Public demonstration:** Ready with the tested paths. **Production deployment:** Not signed off. Still verify the production deployment’s HTTPS/proxy and cookie behaviour, least-privilege runtime vs migration credentials, backup/restore and migration rehearsal, and real Safari/assistive technology before onboarding real financial data. No production systems were accessed or deployed.

## Automated checks and changed files

The original `npm run test:setup && npm run check` passed. Formatting, lint, TypeScript checks and production builds succeeded. All **77 automated tests** passed across 23 suites: 24 contracts, 26 frontend and 27 backend tests. These are separate from the 40 original browser scenarios.

The 7 December full rerun of `npm run test:setup && npm run check` passed preparation, formatting, lint, TypeScript checks and production builds. All **81 automated tests** passed across 23 suites: 24 contracts, 28 frontend and 29 backend tests.

The Supabase configuration, checked-in database schema and dependencies were not changed. Nothing was committed, pushed, merged or deployed. The following commands name the complete set of pending files from both passes and split the implementation from the evidence. Run them from the repository root when ready:

```sh
git switch -c fix/uat-findings

git add -- \
  README.md \
  apps/client/src/App.css \
  apps/client/src/App.tsx \
  apps/client/src/App.test.tsx \
  apps/client/src/Workspace.tsx \
  apps/client/src/components/Accounts.tsx \
  apps/client/src/components/AuthPage.tsx \
  apps/client/src/components/AuthPage.test.tsx \
  apps/client/src/components/Dashboard.tsx \
  apps/client/src/components/Dashboard.test.tsx \
  apps/client/src/components/Notifications.tsx \
  apps/client/src/components/Notifications.test.tsx \
  apps/client/src/features/transactions/TransactionForm.tsx \
  apps/client/src/features/transactions/format-currency.ts \
  apps/client/src/hooks/useDialogFocus.ts \
  apps/client/src/index.css \
  apps/server/src/modules/auth/auth.service.ts \
  apps/server/src/modules/transactions/transaction.service.ts \
  apps/server/tests/auth.test.ts \
  apps/server/tests/transactions.test.ts \
  packages/contracts/src/account.ts \
  packages/contracts/src/dashboard.ts \
  packages/contracts/src/index.ts \
  packages/contracts/src/money.ts \
  packages/contracts/src/transaction.ts \
  packages/contracts/tests/account.test.ts \
  packages/contracts/tests/dashboard.test.ts \
  packages/contracts/tests/transaction.test.ts
git diff --cached --stat
git commit -m "fix: polish Savent workflows and prevent duplicate or stale saves"

git add -- \
  docs/qa/uat-report.md \
  docs/qa/evidence/amount-before.png \
  docs/qa/evidence/budget-after.png \
  docs/qa/evidence/budget-before.png \
  docs/qa/evidence/email-after.png \
  docs/qa/evidence/email-before.png \
  docs/qa/evidence/empty-dashboard.png \
  docs/qa/evidence/empty-guidance.png \
  docs/qa/evidence/native-200-percent.png \
  docs/qa/evidence/notification-after.png \
  docs/qa/evidence/notification-overlap.png \
  docs/qa/evidence/reports.png \
  docs/qa/evidence/sign-out-before.png
git diff --cached --stat
git commit -m "docs: record Savent UAT and release validation"
```
