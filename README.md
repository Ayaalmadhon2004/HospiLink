# HospiLink

HospiLink is a hospital management system. It covers patients, beds and wards, vital signs, appointments, pharmacy, billing and ambulance dispatch, in English and Arabic.

[Live demo](https://hospi-link-two.vercel.app/) · [Screenshots](#screenshots) · [Run it locally](#run-it-locally) · [How it is built](#how-it-is-built)

[![CI/CD](https://github.com/Ayaalmadhon2004/HospiLink/actions/workflows/ci-cd.yml/badge.svg)](https://github.com/Ayaalmadhon2004/HospiLink/actions/workflows/ci-cd.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

![Overview page](docs/images/overview.png)

## Why I built it

In hospital software a small bug can do real harm. A bed shows as free while someone is lying in it, a medicine gets dispensed twice, or one hospital can see another hospital's patients.

I wanted to build the everyday screens and also get those rules right. Most of the work sits underneath the interface: the important rules are enforced by the database or inside a transaction, and tested against a real PostgreSQL server.

This is a portfolio project. It is not a certified medical product, so please do not put real patient data in it.

## Screenshots

All of these use the demo data from the seed script.

| | |
|---|---|
| ![Patients](docs/images/patients.png) Patients. Admit, search, filter by status, discharge and export. | ![Beds and wards](docs/images/beds-wards.png) Beds and wards. A bed is occupied only when a patient is in it. |
| ![Vitals monitor](docs/images/vitals.png) Vitals. Readings come from staff or bedside devices, and a critical one raises an alert. | ![Appointments](docs/images/appointments.png) Appointments. A doctor cannot be booked twice for the same time. |
| ![Pharmacy](docs/images/pharmacy.png) Pharmacy. Stock levels, low stock warnings and a record of every movement. | ![Billing](docs/images/billing.png) Billing. Draft, issued, paid and void invoices. |
| ![Ambulance dispatch](docs/images/dispatch.png) Dispatch. Ambulance units and their status, updated live. | ![Incidents](docs/images/incidents.png) Incidents, sorted by severity. |
| ![Staff and shifts](docs/images/staff.png) Staff directory and shift timeline. | ![Audit log](docs/images/audit-log.png) Audit log, visible to admins. |

<details>
<summary>Prescriptions and an invoice</summary>

![Prescriptions on a patient record](docs/images/prescriptions.png)

![Invoice with a partial payment](docs/images/invoice.png)

</details>

## What it does

On the clinical side you can admit and discharge patients and assign beds. Vital signs have thresholds per hospital and department, and a critical reading marks the patient and notifies the team straight away. Each patient record holds clinical notes, prescriptions and lab orders. Notes are never overwritten: a correction is saved as a new version.

On the operations side there is a pharmacy with a medicine catalogue and dispensing from active prescriptions, invoices with discounts and partial payments, ambulance dispatch with live location, incident tracking, staff shifts and notifications. Patient, appointment, vitals and billing data can be exported to Excel or PDF.

Accounts need an admin's approval. There is email verification, password reset and optional two-factor login with recovery codes. The interface works right to left in Arabic and can be installed as an app on a phone or desktop.

## The interface

The design is meant to be read quickly during a shift. It uses one ink blue for actions, flat bordered panels and IBM Plex Sans with IBM Plex Sans Arabic. Red, amber and green are kept for the state of a patient, bed or unit, so colour tells you something when it appears. There is also a dark theme and a compact density setting.

## How it is built

```mermaid
flowchart LR
    subgraph Browser
        UI["React 19 + Vite<br/>React Query, Tailwind 4"]
    end
    subgraph API["Express 5 API (Render)"]
        MW["protect, authorize, validate"]
        CT["Controllers"]
        SV["Services<br/>stock, beds, billing, vitals, reminders"]
        IO["Socket.io"]
    end
    DB[("PostgreSQL (Neon)<br/>triggers and constraints")]
    DEV["Bedside devices<br/>HL7, FHIR, JSON"]
    CRON["Scheduler"]

    UI -- "REST + httpOnly cookie" --> MW --> CT --> SV --> DB
    UI <-- "live events" --> IO
    SV --> IO
    DEV -- "device key" --> SV
    CRON --> SV
```

A request goes from the route through the middleware to a controller and then Prisma. Rules that must never be skipped live in small services, and the strictest ones are in the database itself.

### Problems I had to solve

| Problem | What HospiLink does |
|---|---|
| Two nurses claim the same bed | The claim is a single conditional update, so one succeeds and the other gets a clear error. |
| Stock goes below zero | Stock changes in one place, with the amount checked inside the update and again by a database constraint. |
| Invoice numbers skip | The number is taken in the same transaction that issues the invoice. Money is stored as whole cents. |
| One hospital sees another's data | Every query is limited to the signed-in user's hospital. A test tries every route that takes an id. |
| A doctor is double-booked | The code checks for overlaps and a PostgreSQL exclusion constraint catches two requests arriving together. |
| A patient record is deleted by mistake | Patients are only marked as deleted, and a database trigger refuses a real delete. |
| A token is used after logout | Logout puts the token on a revocation list. Changing a password or role ends old sessions. |
| Two servers send the same reminder | Each reminder is claimed in the database before it is sent. |

## Tech stack

| Part | Tools |
|---|---|
| Frontend | React 19, Vite 8, TypeScript, Tailwind CSS 4, TanStack Query 5, React Router 7, Recharts, i18next, Socket.io client |
| Backend | Node.js, Express 5, TypeScript, Prisma 7, Socket.io, zod, JWT, bcrypt, otplib, exceljs, pdfkit, Sentry (optional) |
| Database | PostgreSQL, hosted on Neon |
| Quality | Jest, Vitest, Testing Library, Playwright, k6, ESLint, GitHub Actions, OWASP ZAP, gitleaks |
| Hosting | Vercel, Render and Neon. Docker Compose for running everything locally |

## Roles

| | Admin | Doctor | Nurse | Dispatcher |
|---|---|---|---|---|
| Patients, vitals, appointments | yes | yes | yes | no |
| Beds | yes | yes | yes | without patient details |
| Clinical notes | read | write | nursing notes | no |
| Prescriptions and lab orders | read | write | read and enter results | no |
| Dispense medicine | yes | yes | yes | no |
| Stock, billing, users, audit log | yes | no | no | no |
| Ambulance dispatch | yes | no | no | yes |

Roles are read from the database on each request, not from the login token.

## Run it locally

You need Node 20.19 or newer (or 22.12+) and a PostgreSQL database. A local one, Docker or a free [Neon](https://neon.tech) project all work.

Backend:

```bash
cd backend
npm install
cp .env.example .env     # set DATABASE_URL, JWT_SECRET and CORS_ORIGINS
npx prisma generate
npx prisma migrate deploy
npx prisma db seed       # demo hospital, patients, staff, beds and medicines
npm run dev              # http://localhost:5000
```

Frontend, in a second terminal:

```bash
cd frontend
npm install
cp .env.example .env     # VITE_API_URL=http://localhost:5000/api
npm run dev              # http://localhost:5173
```

Set `CORS_ORIGINS=http://localhost:5173` in the backend `.env`. After seeding you can sign in as `dr.rivera@curesync.com` (an admin, despite the "Dr.") with the password `Password123!`. This account is for local demo data only.

With Docker (frontend on http://localhost:8080). The database starts empty, so apply the migrations once:

```bash
cp .env.docker.example .env.docker      # set POSTGRES_PASSWORD and JWT_SECRET
docker compose --env-file .env.docker up --build -d
docker compose --env-file .env.docker --profile tools run --rm tools npx prisma migrate deploy
docker compose --env-file .env.docker --profile tools run --rm tools npx prisma db seed   # optional demo data
```

Details are in [docs/DOCKER.md](docs/DOCKER.md).

<details>
<summary>Environment variables</summary>

| Variable | Where | Needed | What it is for |
|---|---|---|---|
| `DATABASE_URL` | backend | yes | PostgreSQL connection string |
| `JWT_SECRET` | backend | yes | Long random string. The API does not start without it |
| `CORS_ORIGINS` | backend | yes | Frontend addresses, comma separated |
| `VITE_API_URL` | frontend | yes | API address including `/api` |
| `TWO_FACTOR_ENC_KEY` | backend | for two-factor login | 32 random bytes in base64 |
| `APP_URL`, `SMTP_URL`, `MAIL_FROM` | backend | for email | Password reset and verification links |
| `COOKIE_DOMAIN` | backend | no | Shared parent domain for the login cookie |
| `REMINDERS_CRON_SECRET` | backend | no | Turns on the reminders endpoint |
| `SENTRY_DSN` | backend | no | Error reporting, without personal data |

The rest are described in [`backend/.env.example`](backend/.env.example).

</details>

## Testing

Mocks cannot show what a database enforces, so the tests come in layers.

| Tests | What they cover | Command |
|---|---|---|
| Backend unit | Controllers, validators and middleware | `cd backend && npm test` |
| Backend integration | Constraints, race conditions, separation between hospitals, devices and sockets, on a real PostgreSQL | `cd backend && npm run test:int` |
| Frontend unit | Components, hooks and permissions | `cd frontend && npm test` |
| Browser, mocked API | Sign in, protected pages and the main flows | `cd frontend && npm run test:e2e` |
| Browser, real backend | Full journeys for each role | `cd frontend && npm run test:e2e:real` |
| Load (k6) | Contention, rate limits and exports | [docs/LOAD_TESTS.md](docs/LOAD_TESTS.md) |

GitHub Actions runs lint, build and tests on pushes and pull requests.

## Documentation

[Vitals integration](docs/VITALS_INTEGRATION.md) · [Exports](docs/EXPORTS.md) · [Notifications](docs/NOTIFICATIONS.md) · [Migrations](docs/MIGRATIONS.md) · [Integration tests](docs/INTEGRATION_TESTS.md) · [Real-backend tests](docs/E2E_REAL.md) · [Load tests](docs/LOAD_TESTS.md) · [Backups](docs/BACKUP_AND_RETENTION.md) · [Security scanning](docs/SECURITY_SCANNING.md) · [Translations](docs/I18N.md) · [PWA](docs/PWA.md) · [Roadmap](docs/ROADMAP.md)

## Deployment

The frontend runs on Vercel (root `frontend`, build `npm run build`, output `dist`, with `VITE_API_URL` set). The API runs on Render (root `backend`, build `npm install && npx prisma generate && npm run build`, start `npm start`). Migrations are applied with `npx prisma migrate deploy`. The database is on Neon, and a scheduled GitHub Actions job pings the API. GitHub delays frequent schedules by hours, so this alone does not keep a free Render instance awake; the first request after a quiet period can take about a minute.

## What is missing

There are no allergy or drug interaction checks yet. Billing has no tax, refunds or insurance claims, and there is no separate pharmacist or billing role. PDF exports do not render Arabic. The [roadmap](docs/ROADMAP.md) has the rest.

## Contributing

Issues and pull requests are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) and the [Code of Conduct](CODE_OF_CONDUCT.md), and report security problems privately as described in [SECURITY.md](SECURITY.md).

## Author

Built by Aya Almadhon. [GitHub](https://github.com/Ayaalmadhon2004) · [Portfolio](https://portfolio-of-aya.vercel.app)

## License

[MIT](LICENSE)
