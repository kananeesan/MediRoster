# MediRoster

## Open the app

On Windows, double-click **Start-MediRoster.cmd** in the project folder to start Vite and open your browser. Use Node.js 24 and npm. Alternatively, open **dist/MediRoster.html** directly in Chrome or Edge for the standalone build.

Use the same browser profile, address and port for each session. The standalone file and the local server have separate browser storage. The sample workspace includes fictional doctors and two weekly rosters. Select **Start with my team** to clear the sample records and enter your own team.

## Development

- `npm install` installs dependencies.
- `npm run dev` starts the development server on loopback.
- `npm test` runs the Vitest suite.
- `npm run build` type-checks the app, builds the production site and creates the standalone copy.

## Planning duties

1. Enter doctors and their contact details under **Doctors**. Configure recurring days off and blocked dates under **Availability**.
2. Set shift times, capacity, night duties and the default rest period in **Shift templates**. Mark holiday dates in **Public holidays**.
3. Generate a weekly, monthly or custom draft from **Duty roster**. Select participants and the required rest time. The draft snapshots the shift and holiday configuration at generation.
4. Review open positions, reassign doctors, or swap two positions. Availability edits are checked again before finalization.
5. Finalize the roster to preserve its assignments and doctor names. Use **Roster history** to export CSV and print a full period, including the browser's Save as PDF option.
6. Use **Workload reports** to compare previous finalized shifts, hours and public holiday duties with the selected roster.

## Scheduling

Dates represent local wall-clock times for a single site. An overnight duty checks both calendar dates unless it ends exactly at midnight. Holiday and weekend duties use the shift start date. Overlaps and rest intervals are checked against draft assignments and finalized bookings on either side of the period.

For a holiday position, eligible doctors with fewer historical and current holiday duties rank first. Remaining comparisons use cumulative shift counts, applicable night and weekend duties, hours, then current-roster counts. Ties use doctor ID. This chronological greedy algorithm can leave a position open even when a different arrangement would fill it. Manually adjusted assignments use the same conflict checks. The 12-hour default is configurable.

## Source structure

| Directory | Responsibility |
| --- | --- |
| src/domain | Roster models, repository interface, scheduling, dates, workload and CSV |
| src/data | Local storage adapter, original prototype migration and initial data |
| src/app | Routes, repository injection and serialized state updates |
| src/features | Dashboard, doctors, availability, shifts, holidays, rosters, history and reports |
| src/components | Reusable form fields, dialogs and shadcn/ui components |
| tests | Scheduling, persistence, migration and export regression tests |

Phase 2 can supply an HTTP implementation of the asynchronous repository contract to the provider. The Spring Boot API should enforce authorization, stale-write detection, scheduling rules and finalization, and persist changes atomically in PostgreSQL.

