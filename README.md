# construction-management

A management dashboard for a construction company running several projects across Bangladesh: projects, land, investments, expenses, payments, stock, suppliers, workforce, documents and reports.

The web app (Next.js) is in this folder. The API (NestJS, Prisma) and the PostgreSQL database are in [`backend`](backend). Every record, file, password and permission lives there; the browser only remembers the language, the theme and the menu width.

## Run it on your computer

You need Node.js 22 or newer and Docker (or your own PostgreSQL 16; see below).

```bash
# 1. The API and the database
cd backend
npm install
npm run setup      # creates backend/.env with random secrets
npm run db:up      # starts PostgreSQL in Docker on port 5445
npm run db:setup   # creates the tables and adds the sample data
npm run dev        # http://127.0.0.1:4000, documentation at /api/docs

# 2. The web app, in a second terminal
npm install
npm run dev        # http://localhost:3000
```

Sign in as `anwarul@nirmanledger.example` (Super Admin). The password is `SEED_PASSWORD` in `backend/.env`. The other sample users have the same password: `mahbub@` (Project Manager), `shirin@` (Accountant), `razzak@` (Site Supervisor) and `tahmina@` (Viewer).

- **Next time:** `npm run db:up` and `npm run dev` in `backend`, then `npm run dev` here.
- **Your own PostgreSQL:** put its address in `DATABASE_URL` in `backend/.env` and skip `db:up`.
- **API on another address:** set `API_PROXY_URL` (see `.env.example`). It is read when the web app is built or started for development.
- **Running the seed again** (`npm run db:seed`) never duplicates or overwrites anything.

### Starting with real work

Set these in `backend/.env` **before** `db:setup`: your own `ADMIN_NAME` and `ADMIN_EMAIL`, `SEED_SAMPLE_DATA=false`, and `ALLOW_SAMPLE_RESET=false` so nobody can wipe the books from Settings. On a public address also set `NODE_ENV=production`, `COOKIE_SECURE=true` and use https. Back up both the database and `backend/uploads`.

## People and passwords

There is no public registration. A Super Admin creates a user under **User management** and gets a one-time link, valid for 72 hours, to pass on. The person chooses their own password with it. A forgotten password works the same way: **New password link** in the user's menu. No email is sent. A Super Admin can also look at the app as someone else, read-only.

## Check it

| Command | What it does |
| --- | --- |
| `npm run typecheck`, `npm run lint` | Here and in `backend` |
| `npm test` in `backend` | API tests, each file on its own temporary database |
| `npm run build && npm run test:e2e` | Browser tests on temporary databases. Uses the installed Chrome, or `npx playwright install chromium` |
| `npm run check:translations` | Lists text, including the API's messages, without a Bangla translation |

## How it is organised

| Folder | Contents |
| --- | --- |
| `src/app` | Routes. Each page sets its title and renders one feature component. |
| `src/features` | Screens and forms, grouped by module. |
| `src/components` | `ui` (shadcn/ui), `shared`, `forms`, `charts` and `layout`. |
| `src/services` | The only code that talks to the API. |
| `src/lib/books.ts` | Calculations shown on screen: dues, stock, ledger, reports. |
| `src/data` | The list of divisions, districts and upazilas. |
| `src/store` | The records loaded from the API and the open form. |
| `src/i18n` | Bangla dictionary and the `t()` function. |
| `src/types` | Interfaces for every record. |
| `backend/src` | API modules. Business rules and permissions are enforced here. |
| `backend/prisma` | Database schema, migrations and seed. |
| `e2e` | Browser tests. |

## How the money works

- **Investment** is money received into a project, for land or for construction.
- **Expense** is a bill. It counts as spent on its date, whether or not it is paid.
- **Payment** is money paid against a bill. A bill can have several.
- Outstanding = bills − payments. Available funds = investments − payments. Remaining budget = budget − bills.
- Paid, due and status are always calculated, never stored.
- Wages are Labor expenses linked to an employee. Material purchases are expenses that also add stock, so nothing is counted twice.
- The ledger is a cash book: it lists investments and payments. Unpaid bills are not in it.

## Language and theme

The app runs in English or Bangla, with a light, dark or device-matched theme. Both are switched from the top bar, the account menu or **Settings > Language and theme**, and are remembered per browser.

- Wrap interface text in `t("English text {0}", value)` and add the Bangla to `src/i18n/bn`. The English sentence is the key.
- Records are stored in English or as typed. Built-in choices such as units, statuses, categories and places are translated when shown. Names and notes people type are not translated.
- Colours come from the tokens in `src/app/globals.css`, which has one set for each theme. Printed pages and voucher previews always use the light set.

## How the two halves work together

- The browser calls `/api` on the web app's own address, and Next.js passes it on. Sign-in uses http-only cookies, so scripts never see the tokens.
- After signing in, the app loads the records the user may see in one request (`/api/v1/workspace`) and filters them on screen. After each change it reads the affected lists again, and it catches up when you come back to the page.
- Dashboard totals and charts are added up by the database. Reports and the ledger are calculated from the loaded records.
- The API also has searching, sorting and paging for every list.
- Uploaded files are kept in `backend/uploads` and only served to people who may see the record. The sample records have file names but no real files; their previews are drawn from the record.
