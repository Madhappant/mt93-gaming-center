# MT93 Gaming Center, Salem

The public website serves English and Tamil. A saved request holds capacity until it is cancelled. Staff confirm the visit by phone. The mobile number is optional and is only included in the owner's booking record and email. Requests are saved in the hosted D1 database even when email is waiting for setup.

## Interactive equipment tour

Open `#zones` to see the PS5 controller, PC keyboard and steering wheel. Scroll in either direction or use the chapter buttons, arrow keys or Skip tour. The gear is illustrative. The controller and keyboard connect to the existing session planner. Driving stays phone-only.

The models in `public/gear.js` share one WebGL canvas. `public/story.js` handles native scrolling and switches to static illustrations on pause, reduced motion or graphics failure. Short viewports keep the chapter controls without pinning. To regenerate the transparent WebP files, run `node scripts/render-gear.cjs` with the optional `sharp` package available. No renderer dependency is needed for a normal build.

## Website and booking service

GitHub Pages serves the public catalogue on `gh-pages`. The Worker in this branch runs the same bilingual interface and handles requests. The two sites use separate origins. Booking links can include a game, zone, date, start time, duration, PC count, language, motion and lighting preferences. They never include a name, phone number or ticket key. Only the booking site keeps private ticket keys. Favourites are local to each browser and origin. If browser storage is unavailable, tickets stay usable only while the tab remains open. Keep the displayed reference for phone support.

The platform artwork responds to swipes and the arrow keys on the zone controls. Players can swipe through the featured covers, use the previous and next buttons, or use the arrow keys on the carousel. View game opens the chosen title even when the library is filtered to a different platform. The pause control and the device's reduced motion setting disable automatic effects.

Select Slots to find times for one PC, both PCs together or a PlayStation 5. The read-only `GET /api/schedule?id=pc&stations=2&date=YYYY-MM-DD&duration=60` route returns the server time, selected date and available start minutes in India. Use `ps` for the console, which accepts one station. The schedule refreshes while in view. If the chosen time fills before submission, select another time. There is no hold until the server saves the request.

The read-only `/api/openings` endpoint returns the next one-hour opening for each online zone today or tomorrow. The catalogue can enable these hints with a `<meta name="mt93-live" content="enabled">` tag after the endpoint is published. The server rechecks capacity for every request. Phone confirmation is still required.

`POST /api/tickets` reads only tickets whose private keys are supplied in the body. `POST /api/move` changes a future session in a single conditional write. The original time remains held if there is a conflict. Rescheduling retains the original booking reference. The station count stays fixed when moving a request. A moved ticket requires its latest revision to cancel. Saved calendar files use one event ID across moves and increase the sequence number. Each half-hour must have room for the full group. Cancelling a paired request releases both PCs. Migration 0002 gives every earlier booking one station and preserves its reference, revision and cancellation key.

## Managing requests

Look in the Site database's bookings table. Check the reference against the player's ticket. The minute field counts minutes from midnight in India. A nonempty cancelled_at means the guest cancelled. Keep the full cancellation key and request ID private. Visitors can use My Bookings in the same browser to download a calendar file, change the time or cancel before the session starts.

The default request window covers 14 days and 10 AM to 11 PM IST. The form assumes two PCs and one PS5. Driving simulation is handled exclusively by phone. Change public/arena.js for the schedule, catalogue and capacity. The site asks guests to call for directions and hours.

## Optional automatic email

Set RESEND_API_KEY as a secret in the site's environment settings. Set MT93_FROM_EMAIL to a sender address on a domain verified in Resend. Never paste credentials in chat, frontend files or Git. Notifications always go to dhanushmass371@gmail.com. Do not put the Gmail password in these fields.

A new request, time change or cancellation schedules delivery after saving. Every homepage visit also retries up to three due notices. The book_sent and cancel_sent fields record email provider acceptance. These fields remain blank if setup is incomplete. If delivery fails, the next attempt waits 30 seconds to one hour and runs on subsequent traffic. When a request is cancelled before its first notification is delivered, only the cancellation remains queued. Older unsent notices can be delivered after sender setup. Provider acceptance does not guarantee inbox placement.

## Session planner and booking history

The platform switcher uses three original wide images and a separate particle canvas. Only the first scene is preloaded. The canvas stops when the scene leaves the viewport, a dialog opens, motion is paused or the tab is hidden.

Choose a game, select **Plan a session** and pick a compatible setup. The date strip shows one week at a time. The date menu covers all 14 days in India. Changing the game to one that needs a different system clears any incompatible time. Driving-only titles use phone confirmation.

The Worker uses `GET /api/calendar?id=pc&stations=1&duration=60&date=YYYY-MM-DD&days=7` for a single indexed query that returns up to seven days of available start times. The full range must fit inside the booking window. The static site continues to use the existing single-day schedule so the booking service can be deployed independently.

Apply `drizzle/0003_history.sql` after the stations migration before deploying this Worker. The migration snapshots existing bookings without inventing earlier time changes. SQLite triggers enforce opening hours, half-hour starts and simultaneous station limits on active bookings. A cancellation releases the reserved stations. Booking events follow the booking's lifetime and contain the reference, times and revision without duplicating contact details or access tokens.

The booking site can request the latest 32 events through same-origin `POST /api/history` with the private ticket token in the request body. Retrying a save, sending a notification or checking availability adds no history entries. The public catalogue never reads private history.

## Development

Use Node 24. The application and backend tests need no external packages. Run `npm test` to build and validate the Worker before testing. Run `npm run dev` for an isolated development server with a temporary in-memory database. Tests use synthetic requests and a simulated email provider.

For the optional interface tests, install jsdom 26.1.0 locally with `npm install --no-save --package-lock=false jsdom@26.1.0`, then run `npm run test:ui`. With a separate checkout of the public branch, run `npm run test:ui -- --pages ../pages` and supply the path to that checkout. The tests connect the interface to an in-memory Worker, including the two-PC handoff, blocked storage, rapid form changes, language switching, cancellation and calendar updates.

GitHub Pages publishes the static files in `gh-pages`. Updating `main` does not deploy the separate booking service. Publish the Worker separately to apply changes to the booking form, API or database.

The build bundles the site into dist/server/index.js. The hosting manifest binds DB. The platform applies numbered SQL files from drizzle. Add new migrations for future changes. Keep the production database separate from any previous local SQLite file.

## தமிழில்

ஒரு கணினி அல்லது இரண்டு கணினிகளையும் ஒரே நேரத்தில் ஒரே பதிவு எண்ணில் முன்பதிவு செய்யலாம். பிளேஸ்டேஷன் 5 நேரத்தையும் இணையத்தில் தேர்வு செய்யலாம். டிரைவிங் சிமுலேஷனுக்கு அழைக்கவும்.

முன்பதிவுக் கோரிக்கைகள் தளத்தின் bookings அட்டவணையில் சேமிக்கப்படும். வாடிக்கையாளர் அழைக்கும்போது பதிவு எண்ணைச் சரிபார்த்து நேரத்தை உறுதி செய்யவும். மின்னஞ்சல் வசதியை இயக்கும் வரை சேமித்த கோரிக்கைகளை அட்டவணையில் பார்க்கலாம். வாடிக்கையாளர் தனது உலாவியில் ‘என் பதிவுகள்’ மூலம் நேரம் தொடங்கும்முன் ரத்து செய்யலாம்.
