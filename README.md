## Development workflow

The app is built with [Vite](https://vite.dev/) and tested with
[Vitest](https://vitest.dev/). It needs Node.js 22.12 or newer (or 24, or 26
and later).

### One-time setup

1. Install the dependencies:

   ```sh
   npm ci
   ```

2. Create `.env.local` with your Google OAuth client ID (see `.env.example`).
   It must match the backend's `GOOGLE_CLIENT_ID`:

   ```sh
   VITE_GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
   ```

   The ID is built into the app, and both `npm start` and `npm run build` fail
   without it. Google sign-in also needs the address you load the app from,
   such as `http://localhost:3000`, to be an authorised JavaScript origin of
   that client.

3. Create `.env.development.local` with the full API base URL of the backend to
   develop against:

   ```sh
   BOILERIO_DEV_API_URL=http://127.0.0.1:5000
   ```

Git ignores both `.local` files.

> [!WARNING]
> If this points at the backend that controls your heating, everything you do
> in your local copy of the app, such as setting an override or editing the
> schedule, changes your real heating. To avoid that, point it at a separate
> backend with its own database; the
> [BoilerIO setup guide](https://github.com/adpeace/boilerio/blob/master/docs/SETUP.md)
> describes how to run one.

### Day to day

```sh
npm start
```

Open <http://localhost:3000>. Changes to the source appear in the browser as
you save.

The app requests the backend with relative `api/` addresses. In a deployment,
your web server passes those to the backend. In development, `npm start` does
the same: it removes `/api` and forwards the request to
`BOILERIO_DEV_API_URL`, so with the value above `api/summary` goes to
`http://127.0.0.1:5000/summary`. The browser only talks to the development
server, so the backend needs no cross-origin setup. The variable isn't built
into the app; keep its name free of the `VITE_` prefix, which would expose it
to browser code. Restart `npm start` after changing either file.

Leave the tests running in another terminal, where they rerun as you edit:

```sh
npm test
```

### Before committing

```sh
npm run typecheck
npm test -- --run
npm run build
```

Tests use controlled API responses and never need a live backend.

### Trying a production build

`npm run preview` serves the contents of `build/` at <http://localhost:4173>,
so run `npm run build` first. It doesn't read `.env.development.local`, so give
it the backend address on the command line (the warning above applies):

```sh
BOILERIO_DEV_API_URL=http://127.0.0.1:5000 npm run preview
```

## Deployment

Run `npm run build` on a machine that has `.env.local`, and copy the contents of
`build/` to your chosen directory on the web server. Asset paths and `api/`
requests are relative, so the app works from any directory, as long as the
`api/` path below it is forwarded to the backend. The server should redirect
the app directory URL to its trailing-slash form so relative URLs resolve
correctly.

Files in `build/assets/` have a fingerprint of their contents in their names,
so browsers can cache them safely. `index.html` names the current files: have
the server send it with `Cache-Control: no-cache`, so that browsers check for a
new version after each deployment.

## Features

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

The tests cover the API payload contract, save/delete failures and timing, stale responses, zone changes, refreshes, and keyboard focus.

