## Local development and deployment

The app is built with [Vite](https://vite.dev/) and tested with
[Vitest](https://vitest.dev/). It needs Node.js 22.12 or newer (or 24, or 26
and later).

```sh
npm ci
```

**Configuration.** Set `VITE_GOOGLE_CLIENT_ID` in `.env.local` to your Google
OAuth client ID; it must match the backend's `GOOGLE_CLIENT_ID`. It is built
into the app, and both `npm start` and `npm run build` fail without it. See
`.env.example`.

**Development server.** Set `BOILERIO_DEV_API_URL` in
`.env.development.local` to the full backend API base URL, then run
`npm start` and open <http://localhost:3000>. `vite.config.mjs` forwards `api/`
requests there. Keep this variable unprefixed by `VITE_` so it is not injected
into browser code. Restart `npm start` after changing it.

**Deployment.** `npm run build` writes the app to `build/`, with relative asset
paths and relative `api/` requests. Serve the contents of `build/` at your
chosen directory, with its `api/` routes forwarded to the backend. The server
should redirect the app directory URL to its trailing-slash form so relative
URLs resolve correctly.

Schedule cards show progress in a reserved header slot, without inserting status text above the table. Background refresh spinners appear after 200ms, so quick focus refreshes stay visually quiet. Initial loading and saving indicators appear immediately.

Temperature and humidity readings older than 30 minutes show a warning triangle.
Warnings update every minute and when returning to the app.
Sensors with a low battery show a battery warning icon beside their name.
Hover over or focus the icon to see the reported voltage and reading age.
The backend supplies the battery status; missing or stale battery data does
not show a low-battery icon.
The sensor card loads all sensors and their latest readings with one
`GET api/sensor/summary` request per refresh. Deploy a backend supporting this
endpoint before deploying this client.

## Heating timezone

The UI obtains the IANA heating timezone from the authenticated `api/system`
endpoint before displaying controls. Missing or invalid configuration blocks
controls with an error; refreshing retries. Override timestamps must include
seconds and an explicit UTC offset; they are displayed and compared by calendar
date in the heating timezone. Schedule values are plain weekday/`HH:mm` pairs in
that same zone, including when editing from another country. Override days mean
24 elapsed hours.

## Schedule data and checks

The app remains on React 17. Schedule editing is incrementally typed with TypeScript; the existing JavaScript components remain supported.

- `src/api/client.ts` configures the deployment-relative API and normalizes request errors. Schedule and summary requests use this client.
- `src/api/boilerio.ts` owns schedule/summary endpoints and form payloads; failed writes reject with an `ApiError`.
- `src/hooks/useZoneSchedule.ts` manages per-zone request state, cancellation, explicit refreshes, and mutations. Its `onChanged` callback runs after a successful write and schedule refresh attempt; changing that callback does not refetch data.
- `src/Schedule.tsx` owns the selected weekday and draft inputs. Mutation results distinguish successful writes from failures, so a failed refresh after saving does not invite a duplicate save.
- `Overview` loads schedules when their tab mounts. The hook's state is local; returning to the tab fetches again. Schedule saves refresh the summary separately from toolbar/focus refreshes.

Run `npm run typecheck`, `npm test -- --run`, and `npm run build` for validation. (`npm test` on its own watches for changes.) Tests use controlled API responses and never require a live heating backend. They cover the API payload contract, save/delete failures and timing, stale responses, zone changes, refreshes, and keyboard focus.

