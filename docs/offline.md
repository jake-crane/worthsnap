# Offline mode and slow starts

How WorthSnap behaves when the server is slow to wake up or there's no
connection. WorthSnap is installed on phones as a Home Screen web app (PWA),
and the backend runs on Cloud Run, which can take several seconds to start
after being idle. Both cases need to feel fast and honest.

The code lives in:

- [`frontend/public/sw.js`](../frontend/public/sw.js): the service worker
  (saves the app and your data on the device)
- [`frontend/src/lib/offline.ts`](../frontend/src/lib/offline.ts):
  connection state, reading saved copies, sign-out cleanup
- [`frontend/src/lib/data.ts`](../frontend/src/lib/data.ts): page data
  loading (show what's kept on the device, then refresh), retries while the
  server wakes up
- [`frontend/src/lib/auth.ts`](../frontend/src/lib/auth.ts): the signed-in
  account, kept on the device for the next launch
- [`frontend/src/App.tsx`](../frontend/src/App.tsx): startup, offline banner,
  "Updating…" note

## Requirements

### Opening the app

1. The app opens straight into your data. Once you've used it online on a
   device, launching it shows your account and the data kept from last time
   on the very first frame. It doesn't wait for the network, the server, or
   the service worker. The app itself also opens from the saved copy without
   waiting for the network.
2. A slow server is not "offline". While fresh data is on its way, the
   header shows a small "Updating…" note next to the logo. It fades in
   only after a second, so fast refreshes don't flash it.
3. Fresh data replaces saved data as soon as the server answers, and the
   note goes away.
4. "Loading…" appears only when nothing is kept on the device yet (for
   example, the first visit). Even then it fades in after half a second, so
   it doesn't flash.
5. While the server is waking up it may answer with an error (5xx). The app
   retries after 1, 2, 4, 8, 15 and 30 seconds, about a minute in all,
   keeping the saved data and "Updating…" on screen meanwhile.
6. If there's nothing saved and the server still isn't answering after those
   retries, the app shows "Can't reach WorthSnap" with a Try again button.
   It never shows the sign-in page just because the server is slow.
7. If the server says the session has ended (401), the app shows the sign-in
   page and removes the saved data.

### Being offline

8. The offline banner appears only when the network actually fails, never
   because the server is slow. It fades in after 3 seconds, so a failure
   that clears quickly (iPhones often fail the first request right after an
   app opens) never shows it. It says when the data on screen was saved (the
   oldest time, if pages differ), and that changes need a connection.
9. Every page you've opened online can be opened offline, showing its saved
   copy. A page that was never opened online shows "You're offline, and
   this hasn't been saved on this device yet."
10. If the app has been opened online but you were never signed in on this
    device, offline launch shows a "You're offline" screen with a Try again
    button, and tries again by itself when the connection comes back. If the
    app has never been opened online at all, the service worker shows a
    plain offline page with the same message.
11. While offline, the app checks whether the server is back 2 seconds after
    going offline, then every 15 seconds, and also when the device reports
    it's back online. When it is, the banner goes away and each page on
    screen reloads its data on its own.

### Making changes

12. Saving, editing and deleting always need a connection. They are never
    queued for later. While offline, Save snapshot, Delete and Sign out are
    disabled, with a note saying why.
13. The New snapshot form is kept on the device as you type (amounts, date,
    notes), so nothing is lost if the app closes or you're offline. Coming
    back to the page restores it. It's cleared when the snapshot is saved,
    when you choose Start over, and on sign-out.
14. The New snapshot rows are filled in from the saved copy of your latest
    snapshot right away. When the server answers, the autocomplete
    options update, but rows that are already on screen are never replaced,
    so a slow server can't overwrite what you've typed.

### Privacy

15. Signing out removes all saved data from the device: the saved API
    responses, the data kept for instant launch, and the New snapshot draft.
16. A 401 from the server (signed out elsewhere, or session expired) deletes
    the saved API responses and the data kept for instant launch. The New
    snapshot draft stays, so signing back in doesn't lose what was being
    typed.
17. Sign-in, sign-out and OAuth requests are never saved or answered from
    the device.

### Updates

18. The app opens from its saved copy and fetches the latest version in the
    background, so a deploy shows up on the launch after the one that first
    fetches it. The new service worker takes over at once (it doesn't wait
    for all tabs to close).

## How it works

### Service worker (`sw.js`)

| Request | Strategy |
| --- | --- |
| Page loads (`index.html`) | Saved copy first, so the app opens without waiting for the network. A fresh copy is fetched at the same time and saved for next launch, with the `/assets/` files it uses. With nothing saved: network, then the offline page. |
| `/assets/*` (hashed JS/CSS) | Saved copy first; these never change for a given URL. Only the newest 150 are kept. |
| `GET /api/*` | Network, waiting as long as it takes. Each good response is saved with an `X-WorthSnap-Saved-At` time. Only if the network fails is the saved copy returned, marked `X-WorthSnap-Offline: saved`. With nothing saved, a 503 marked `X-WorthSnap-Offline: unavailable`. |
| Anything else (non-GET, `/oauth2`, `/login`, `/logout`, other origins) | Not touched. |

There's no API timeout. Showing saved data quickly is the page's job
(below), so the service worker never gives up on a slow server. Earlier
4-second and 30-second timeouts both turned a cold start into a false
"offline" message.

The service worker only runs in production builds. In development, the app
removes any service worker left over from a preview on the same port.

### Connection state (`offline.ts`)

The app decides it's offline from the `X-WorthSnap-Offline` header, or from
a failed fetch, not from `navigator.onLine`, which stays true on Wi-Fi with
no internet. The connection store holds:

- `offline` and `savedAt`: drive the offline banner
- `refreshing`: saved data is on screen and a fresh copy is on its way
  (drives "Updating…")
- `reconnects`: goes up each time the server is reachable again, so pages
  know to reload

`readSaved(path)` reads a saved API response straight from the Cache API,
without going through the network. It's the fallback for data that isn't
kept in `localStorage` yet (see below).

### Page data (`data.ts`)

The latest copy of each GET (and the signed-in account, `/me`) is kept in
`localStorage` under `worthsnap:data:<path>`. `localStorage` is read
synchronously, so pages and startup render with data on their first frame.
That doesn't depend on the service worker having started, or on a `401`
having left the Cache API copies in place.

`useApiData(path)` and `loadThenRefresh(path, show)`:

1. Show the data on hand: from this session, else from `localStorage`, else
   the service worker's saved copy.
2. Fetch from the server at the same time (`getFresh`), retrying on 5xx
   while it wakes up (`retryWhileWaking`), and show the result when it
   arrives. Keep it for next time.
3. If the fetch fails but something is already on screen, keep showing it
   (the banner explains). Only show an error when there's nothing to show.
4. Reload when the connection comes back.

Startup in `App.tsx` does the same for the signed-in account (`/api/me`):
it starts from the account kept on the device, and retries the check while
the server wakes up.

## Testing

- Offline mode needs a production build:
  `npm run build && npm run preview -- --port 5173` in `frontend/` (port
  5173 so sign-in redirects still match).
- To mimic a cold start, point the preview's `/api` proxy at a stand-in
  server that answers 502 for the first few seconds, then holds responses
  back for several seconds. (A mock API with fixed data works fine for the
  frontend: none of this depends on the real backend.) Then check:
  - Saved data shows on the first frame, with no "Loading…", "Updating…"
    after a second, and no offline banner.
  - The 502s are retried, and fresh data replaces the saved copy when the
    server answers. Change the stand-in's data between runs to see the
    swap.
  - With the server stopped, saved data still shows at once, and the offline
    banner fades in after about 3 seconds.
  - With nothing saved and the server failing, "Loading…" turns into "Can't
    reach WorthSnap" after about a minute, not the sign-in page.
- A real network failure (airplane mode) is best tested on a phone. The
  browser pane in the Claude app can't cut its own connection.
- iOS reads some settings when the app is added to the Home Screen. After
  changing `index.html` meta tags or `manifest.webmanifest`, remove and
  re-add the app.
