## Local development and deployment

The production build uses relative asset paths (`homepage: "."`) and relative `api/` requests. Serve the contents of `build/` at your chosen directory, with its `api/` routes forwarded to the backend. The server should redirect the app directory URL to its trailing-slash form so relative URLs resolve correctly.

For `npm start`, set `BOILERIO_DEV_API_URL` in `.env.development.local` to the full backend API base URL. This local file is already ignored by Git. `src/setupProxy.js` reads the variable in the development server; it is not bundled or needed in production. Keep this variable unprefixed by `REACT_APP_` so it is not injected into browser code. Restart `npm start` after changing it.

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

Run `npm run typecheck`, `CI=true npm test -- --watchAll=false --runInBand`, and `CI=true npm run build` for validation. Tests use controlled API responses and never require a live heating backend. They cover the API payload contract, save/delete failures and timing, stale responses, zone changes, refreshes, and keyboard focus.

---

This project was bootstrapped with [Create React App](https://github.com/facebook/create-react-app).

## Available Scripts

In the project directory, you can run:

### `npm start`

Runs the app in the development mode.<br>
Open [http://localhost:3000](http://localhost:3000) to view it in the browser.

The page will reload if you make edits.<br>
You will also see any lint errors in the console.

### `npm test`

Launches the test runner in the interactive watch mode.<br>
See the section about [running tests](https://facebook.github.io/create-react-app/docs/running-tests) for more information.

### `npm run build`

Builds the app for production to the `build` folder.<br>
It correctly bundles React in production mode and optimizes the build for the best performance.

The build is minified and the filenames include the hashes.<br>
Your app is ready to be deployed!

See the section about [deployment](https://facebook.github.io/create-react-app/docs/deployment) for more information.

### `npm run eject`

**Note: this is a one-way operation. Once you `eject`, you can’t go back!**

If you aren’t satisfied with the build tool and configuration choices, you can `eject` at any time. This command will remove the single build dependency from your project.

Instead, it will copy all the configuration files and the transitive dependencies (Webpack, Babel, ESLint, etc) right into your project so you have full control over them. All of the commands except `eject` will still work, but they will point to the copied scripts so you can tweak them. At this point you’re on your own.

You don’t have to ever use `eject`. The curated feature set is suitable for small and middle deployments, and you shouldn’t feel obligated to use this feature. However we understand that this tool wouldn’t be useful if you couldn’t customize it when you are ready for it.

## Learn More

You can learn more in the [Create React App documentation](https://facebook.github.io/create-react-app/docs/getting-started).

To learn React, check out the [React documentation](https://reactjs.org/).
