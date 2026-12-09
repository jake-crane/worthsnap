# WorthSnap

A personal net worth tracker. Periodically record a "snapshot" of your assets
and liabilities and see your net worth trend over time, plus how each item
changed since the last snapshot.

## Stack

- **Frontend**: React + Vite + TypeScript + Tailwind CSS (`frontend/`)
- **Backend**: Spring Boot 4 (Java 21, Maven) (`backend/`)
- **Database**: PostgreSQL, schema managed by Flyway
- **Hosting**: Docker Compose, with nginx serving the built frontend

## Running the app

You need Docker with Docker Compose, and an OAuth app from Google, GitHub or
both, because people sign in with those accounts.

### 1. Choose the address

```
cp .env.example .env
```

Set `APP_BASE_URL` in `.env` to the address you'll open in the browser, such
as `https://worthsnap.example.com`. For trying it on your own machine, leave it
as `http://localhost:5173`.

### 2. Set up sign-in

Create an OAuth app with each provider you want, and give it this redirect
URL, starting with your `APP_BASE_URL`:

| Provider | Where | Redirect URL |
| --- | --- | --- |
| Google | Cloud Console → APIs & Services → Credentials | `<APP_BASE_URL>/login/oauth2/code/google` |
| GitHub | Settings → Developer settings → OAuth Apps | `<APP_BASE_URL>/login/oauth2/code/github` |

Google only accepts `https` addresses with a domain name, apart from
`localhost`.

Then put the client IDs and secrets in `backend/secrets.properties`. If you
only use one provider, delete the other's two lines. (Its button still shows on
the sign-in page, but won't work.)

```
cp backend/secrets.properties.example backend/secrets.properties
```

Git ignores both `.env` and `secrets.properties`.

### 3. Start it

```
docker compose up -d --build
```

This builds and starts Postgres, the backend and the frontend, and sets up the
database. The app is on port 5173. To use your own domain, point a reverse
proxy or tunnel that handles `https` at that port.

The containers start again by themselves after a reboot, unless you stopped
them.

### Everyday commands

| To | Run |
| --- | --- |
| Update to the latest code | `git pull && docker compose up -d --build` |
| Apply a change to `.env` | `docker compose up -d` |
| Apply a change to `secrets.properties` | `docker compose up -d --force-recreate backend` |
| See what's running | `docker compose ps` |
| Follow the backend's logs | `docker compose logs -f backend` |
| Stop the app | `docker compose down` |
| Back up the database | `docker compose exec -T postgres pg_dump -U worthsnap worthsnap > backup.sql` |

Your data is in a Docker volume, which `docker compose down` keeps.
**`docker compose down -v` deletes it.**

## Developing

Run Postgres in Docker and the rest directly, so that code changes show up
without rebuilding images. You need Java 21 and Node 22. If the whole app is
running in Docker, stop it first with `docker compose down`, because the
frontend uses the same port.

```
docker compose up -d postgres
```

Postgres is on `localhost:5432`, with the database, user and password all set
to `worthsnap`.

```
cd backend
./mvnw spring-boot:run
```

The backend is on `http://localhost:8081`. Flyway migrations in
`src/main/resources/db/migration` run when it starts.

```
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Vite passes API and sign-in requests to the
backend (see `vite.config.ts`).

## Data model

- **Category** — user-defined, typed `ASSET` or `LIABILITY` (e.g. "Checking
  accounts", "Credit cards").
- **Item** — a specific asset/liability you track over time (e.g. "Chase
  Checking"), belonging to a category. Can be archived without deleting
  history.
- **Snapshot** — one dated entry session.
- **SnapshotEntry** — an item's value within a given snapshot.

Net worth for a snapshot = sum of asset values − sum of liability values.
Per-item and net-worth change/percent-change are computed against the
previous snapshot by date.

## Installing and offline use

WorthSnap can be added to a phone's home screen. On iPhone, open the site in
Safari, tap Share, then **Add to Home Screen**.

A service worker (`frontend/public/sw.js`) keeps the app usable offline:

- The app itself is saved on the device, so it opens without a connection.
- Data from each page you've opened online is saved, and shown offline with a
  banner saying when it was saved.
- Saving or deleting snapshots needs a connection. The New snapshot form keeps
  what you've typed on the device, so you can save it once you're back online.
- Signing out removes the saved data from the device.

The full requirements and how it works are in
[docs/offline.md](docs/offline.md).

The service worker only registers in production builds. To try it locally,
run `npm run build` and `npm run preview -- --port 5173` in `frontend/`
(port 5173 so sign-in redirects still match). In development, the app removes
any service worker left over from a preview on the same port.
