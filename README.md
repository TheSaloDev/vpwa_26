# Slaxx – IRC/Slack-style chat (VPWA semester project)

Quasar (Vue 3) Progressive Web App · AdonisJS 7 server · PostgreSQL · Socket.IO

**Documentation:** [docs/documentation.pdf](docs/documentation.pdf) (assignment, data model, architecture,
design decisions, screenshots, tests) · **Architecture map:**
[docs/architecture-map.pdf](docs/architecture-map.pdf)

## Project structure

```
vpwa_26/
├── docs/                      documentation.pdf, architecture-map.pdf
├── vpwa_adonis_backend/       server (REST API + Socket.IO), port 3333
│   ├── start/                   routes.ts, kernel.ts (middleware), socket.ts, scheduler.ts, env.ts
│   ├── app/
│   │   ├── controllers/           auth_controller, channels_controller (validate → call service)
│   │   ├── services/              channel_service (ALL business rules), socket (emitToUsers)
│   │   ├── models/                User, Channel, ChannelUser, KickVote, Message
│   │   ├── validators/            request body rules (VineJS)
│   │   ├── exceptions/            ChannelError → { message } + HTTP status
│   │   └── middleware/            auth (token required), force JSON responses
│   ├── database/                migrations (the data model), seeders (demo data), schema.ts (generated)
│   ├── config/                  framework settings (auth, cors, database, ...)
│   └── scripts/e2e.mjs          end-to-end test of all 11 use cases
└── vpwa_quasar_proj/          client (Progressive Web App), port 9000
    ├── src-pwa/                 manifest.json (installable app), register-sw.ts (service worker)
    └── src/
        ├── data/                  store.js (state + all actions), api.js (REST), socket.js, notifications.js
        ├── pages/                 Login, Register, Profile, Channel
        ├── components/            ChannelList, MessageList, CommandLine, TypingBar, MembersMenu, UserProfile
        ├── layouts/               MainLayout (app shell), AuthLayout (login/register)
        └── router/                routes + login guard
```

## Running

Requirements: Node.js 24+ (required by AdonisJS 7), PostgreSQL (or nothing extra with SQLite).
Step-by-step instructions with demo accounts and troubleshooting:
section 9 of [docs/documentation.pdf](docs/documentation.pdf).

### Server

```bash
cd vpwa_adonis_backend
npm install
cp .env.example .env            # first time only
node ace generate:key           # first time only (fills APP_KEY)
```

Database, in `.env`:

* **PostgreSQL** (default): `createdb slaxx`, then fill `DB_HOST / DB_PORT / DB_USER / DB_PASSWORD /
  DB_DATABASE`. The database must use UTF-8 encoding.
* **SQLite** (no server needed): `DB_CONNECTION=sqlite` – data in `tmp/db.sqlite3`.

```bash
node ace migration:run          # creates the tables
node ace db:seed                # optional demo data
npm run dev                     # http://localhost:3333
# reset to an empty database + demo data: node ace migration:fresh --seed
```

### Client

```bash
cd vpwa_quasar_proj
npm install
npm run dev                     # http://localhost:9000 (PWA mode)
npm run build                   # production build → dist/pwa
# backend elsewhere: API_URL=http://192.168.1.10:3333 npm run dev
```

### Demo accounts (after `db:seed`)

`anna`, `peter`, `maria`, `john`, `eva` – password `password` (email `anna@slaxx.test` works too).
`#general` (admin anna, 120 messages), private `#team-alpha` (admin peter, anna is invited),
`#random`, and `#old-archive` (inactive for 45 days – deleted by the cleanup job when the server
starts). John already has 2 kick votes in `#general`. Use two browsers (or a private window) to see
the real-time features.

### Tests

```bash
cd vpwa_adonis_backend
npm test                        # server must be running; API_URL=... to test another server
```
