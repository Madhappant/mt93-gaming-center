# MT93 Gaming Center, Salem

The public website serves English and Tamil. A saved request holds capacity until it is cancelled. Staff confirm the visit by phone. The mobile number is optional and is only included in the owner's booking record and email. Requests are saved in the hosted D1 database even when email is waiting for setup.

## Managing requests

Look in the Site database's bookings table. Check the reference against the player's ticket. The minute field counts minutes from midnight in India. A nonempty cancelled_at means the guest cancelled. Keep the full cancellation key and request ID private. Visitors can use My Bookings in the same browser to download a calendar file or cancel before the session starts.

The default request window covers 14 days and 10 AM to 11 PM IST. The form assumes two PCs, one PS5 and one VR station. Check these assumptions with the owner. Change public/arena.js for the schedule, catalogue and capacity. The site asks guests to call for directions and hours.

## Optional automatic email

Set RESEND_API_KEY as a secret in the site's environment settings. Set MT93_FROM_EMAIL to a sender address on a domain verified in Resend. Never paste credentials in chat, frontend files or Git. Notifications always go to dhanushmass371@gmail.com. Do not put the Gmail password in these fields.

A new request or cancellation schedules delivery after saving. Every homepage visit also retries up to three due notices. The book_sent and cancel_sent fields record email provider acceptance. These fields remain blank if setup is incomplete. If delivery fails, the next attempt waits 30 seconds to one hour and runs on subsequent traffic. Old unsent notices, including cancellations, can be delivered after setup. Provider acceptance does not guarantee inbox placement.

## Development

Node 24, no external dependencies. Run npm run build, npm test and npm run dev. The development server uses a temporary in-memory database and never sends mail. Test data is isolated from the public Site. Keep preview servers off the public internet.

The build bundles the site into dist/server/index.js. The hosting manifest binds DB. The platform applies numbered SQL files from drizzle. Add new migrations for future changes. Keep the production database separate from any previous local SQLite file.

## தமிழில்

முன்பதிவுக் கோரிக்கைகள் தளத்தின் bookings அட்டவணையில் சேமிக்கப்படும். வாடிக்கையாளர் அழைக்கும்போது பதிவு எண்ணைச் சரிபார்த்து நேரத்தை உறுதி செய்யவும். மின்னஞ்சல் வசதியை இயக்கும் வரை சேமித்த கோரிக்கைகளை அட்டவணையில் பார்க்கலாம். வாடிக்கையாளர் தனது உலாவியில் ‘என் பதிவுகள்’ மூலம் நேரம் தொடங்கும்முன் ரத்து செய்யலாம்.
