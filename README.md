# MirthOps — Mirth Connect Dashboard

A full replacement UI for the Mirth Connect Administrator: channel monitoring, control, message browsing, and server
status, all from a browser tab. Talks to a local Mirth Connect 4.5.2 REST API (`https://localhost:8443/api`) through
a small Node/Express proxy that handles the self-signed cert and injects Basic Auth.

```
mirth-dashboard/
├── server/     Express proxy (http://localhost:3001 → https://localhost:8443/api)
├── client/     React 18 + Vite + Tailwind dashboard (http://localhost:5173)
└── package.json  root helper script to run both together
```

## 1. Prerequisites

- Node.js 18+ and npm
- A running Mirth Connect 4.5.2 server with the REST API reachable at `https://<host>:8443/api`
  (default admin credentials or your own)

## 2. Install dependencies

From the `mirth-dashboard/` folder:

```bash
npm run install:all
```

This runs `npm install` inside both `server/` and `client/`. (Equivalent to `cd server && npm install`, then
`cd ../client && npm install`, if you'd rather do it manually.)

## 3. Configure the proxy

```bash
cd server
cp .env.example .env
```

Edit `server/.env`:

```env
MIRTH_HOST=localhost
MIRTH_PORT=8443
MIRTH_USERNAME=admin
MIRTH_PASSWORD=your-mirth-admin-password

PROXY_PORT=3001
CLIENT_ORIGIN=http://localhost:5173

JWT_SECRET=some-random-64-char-hex-string
```

`server/.env` is gitignored — never commit real credentials. `server/.env.example` is the safe, placeholder-only
template that's fine to commit. Generate a `JWT_SECRET` with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

The proxy trusts Mirth's self-signed certificate for outbound calls to `MIRTH_HOST:MIRTH_PORT` only (via a scoped
`https.Agent`, not a process-wide TLS bypass), and injects `X-Requested-With: XMLHttpRequest`, `Accept:
application/json`, and `Authorization: Basic <base64>` on every forwarded request.

## 4. Run both servers together

From the root `mirth-dashboard/` folder:

```bash
npm run dev
```

This uses `concurrently` to start the Express proxy (`server/`, port 3001) and the Vite dev server (`client/`, port
5173) in one terminal. Open **http://localhost:5173**.

To run them separately instead (two terminals):

```bash
# terminal 1
cd server
npm run dev      # or: npm start   (npm run dev needs nodemon, already in devDependencies)

# terminal 2
cd client
npm run dev
```

## 5. First run checklist

1. Confirm the proxy is up: `http://localhost:3001/health` should return `{"ok":true,...}`.
2. Open `http://localhost:5173` — you'll land on the **Login page**. Sign in with your `MIRTH_USERNAME` /
   `MIRTH_PASSWORD` from `server/.env`.
3. After login, the sidebar's connection dot should turn green once `/api/server/status` succeeds.
4. If login fails with "Cannot connect to Mirth Connect server," the proxy couldn't reach Mirth — check
   `MIRTH_HOST`/`MIRTH_PORT` in `.env` and that Mirth is actually running.
5. If channels don't load after login, open the Settings page → Test Connection, or check the proxy's terminal
   output for the forwarded request error (it logs `[proxy] <method> <path> failed: ...`).

## Authentication

The dashboard sits behind a login page (`/login`) backed by a proxy-only JWT session — Mirth itself has no concept
of this token:

- `POST /auth/login` (and its alias `POST /api/auth/login`) checks the submitted username/password against
  `MIRTH_USERNAME`/`MIRTH_PASSWORD` in `server/.env`, confirms Mirth is actually reachable (`GET /users/current`,
  the real path — `/users/currentUser` 404s on a live 4.5.2 server), and if both pass, signs an 8-hour JWT with
  `JWT_SECRET`.
- The React app sends that JWT as `Authorization: Bearer <token>` on every subsequent proxy request. `requireAuth`
  middleware in `server.js` validates it before forwarding anything to Mirth; a missing/invalid/expired token gets
  a `401`, which the frontend's axios response interceptor catches globally — it clears `localStorage` and
  redirects to `/login?session=expired`.
- Mirth's own Basic Auth credentials (from `.env`) are still what's actually sent to Mirth on every forwarded
  call — the JWT only gates access to the proxy itself.
- `token` → `localStorage.mirthops_token`, `username` → `localStorage.mirthops_user`. Log out clears both.

## Channels page and channel tags

`/channels` (separate from the Dashboard's overview table) mirrors the Mirth Administrator's channel list more
closely: enable/disable toggle, status, name, full ID with copy button, inbound data type pill, revision, last
deployed, last modified, and assigned tags — plus a click-to-expand row with source/destination/storage details
and inline tag assignment.

**Channel tags are a bridge, not a 1:1 Mirth API mapping.** A live-server probe during development found that
Mirth 4.5.2 has no `/channelTags` REST resource with per-tag endpoints — the real path is `GET/PUT
/server/channelTags`, which reads and writes the **entire tag set** at once (no create/update/delete-by-id). The
proxy (`server.js`) bridges this into the conventional REST shape the frontend uses
(`GET/POST/PUT/DELETE /api/channelTags[/:id]`) by fetching the whole set, modifying it, and `PUT`-ing it back each
time. Reads (listing tags, filtering channels by tag, viewing assigned tags) were verified against a real server;
the write path (create/edit/delete/assign) is implemented against Mirth's confirmed API shape but was **not**
executed against a live server during development, since that would have meant mutating real tag data without
being asked — spot-check it in your own environment before relying on it.

## Notes on Mirth's API shapes

This app's response parsing (`client/src/api/mirthApi.js`) was verified against a real, running Mirth Connect 4.5.2
instance during development, not just written from documentation. A few things worth knowing:

- Mirth's REST layer serializes Java objects (including single-item XML lists) inconsistently — a list with one item
  can come back as a bare object instead of a one-element array. `asArray()` / `unwrapList()` normalize this.
- `/api/server/about` doesn't return flat fields — it returns an XStream-style `{"map":{"entry":[...]}}` structure
  (each entry a `["key","value"]` pair or a typed `{string:"key", int: 5}` pair, including nested maps for
  `connectors` and `plugins`). `parseMirthEntryMap()` flattens this into a plain object.
- `/api/server/status` returns a bare typed value like `{"int":0}`, not an object with named fields.
  `unwrapPrimitive()` extracts the raw value; the health indicator is based on the request succeeding, not on the
  value being truthy (0 is a valid, healthy response).
- `/api/channels/statistics` wraps its array as `{"list":{"channelStatistics":[...]}}`.
- The message list lives at `/api/channels/{channelId}/messages` — **not** the flat `/api/messages?channelId=`
  path described in the original spec, which 404s on a real 4.5.2 server. `fetchMessages()` already uses the
  correct path.
- Each message's `connectorMessages.entry` is a list of `{"int": metaDataId, "connectorMessage": {...}}` pairs
  (metaDataId `0` = source, `1+` = destinations in order). `normalizeMessage()` shows the source connector's raw
  content in the preview, and picks an errored destination's status over the source's if any destination failed.

If a future Mirth point release changes these shapes, open browser devtools → Network tab, compare the raw response
to what these functions expect, and adjust accordingly — the normalization is intentionally centralized in this one
file.

The "Message Statistics" chart on the Channel Detail page is built from live snapshots taken on each auto-refresh
during your session (stored in `sessionStorage`), since Mirth's REST API doesn't expose historical statistics — it
only reports current cumulative counts.

## Environment variables reference (`server/.env`)

| Variable | Default | Description |
|---|---|---|
| `MIRTH_HOST` | `localhost` | Mirth server hostname |
| `MIRTH_PORT` | `8443` | Mirth HTTPS admin/API port |
| `MIRTH_USERNAME` | `admin` | Mirth REST API username |
| `MIRTH_PASSWORD` | `admin` | Mirth REST API password |
| `PROXY_PORT` | `3001` | Port the Express proxy listens on |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Allowed CORS origin(s), comma-separated |
| `JWT_SECRET` | *(insecure fallback, logs a warning)* | Signs session JWTs issued by `/auth/login` — set a real random value |

## Client-side settings (Settings page, saved to `localStorage`)

- **Proxy URL** — where the React app sends requests (default `http://localhost:3001`)
- **Mirth host/port/username/password** — used only by the Settings page's "Test Connection" button, which calls
  `POST /api/_meta/test-connection` on the proxy; it does not change the credentials the rest of the app uses for
  real data (those come from `server/.env`)
- **Auto-refresh interval** — 15s / 30s / 60s / manual only

## Other features

- **Light/dark theme** — toggle in the Header, Settings page, and Login page top-right corner. Follows system
  preference on first load, then remembers your choice in `localStorage.mirthops_theme`.
- **Command palette** — `Ctrl+K` / `Cmd+K` anywhere in the app opens a channel search-and-jump modal, showing
  recently viewed channels when the query is empty.
- **Sidebar collapse** — the chevron at the bottom of the sidebar toggles between a full 240px sidebar and a 64px
  icon-only rail; the choice persists in `localStorage`.
- **Breadcrumbs** and a brief fade-in transition on every page navigation.

## Tech stack

- **Client:** React 18, React Router 6, TanStack Query 5, Tailwind CSS, Recharts, Lucide React, Axios, Vite
- **Server:** Node.js, Express, Axios, dotenv, cors, jsonwebtoken
#   M i r t h c o n n e c t - - A P I - I m p l e m e n t a t i o n s  
 