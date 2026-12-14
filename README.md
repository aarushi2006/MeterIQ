# MeterIQ — Smart Meter Analytics Platform

MeterIQ is a smart-meter analytics application built around three services:

- a React + Vite analyst console,
- a Node.js/Express API that owns authentication, MongoDB persistence, and the public API contract,
- a Python/FastAPI service that reads the processed meter data and exposes analytics, anomaly, and forecasting endpoints.

The frontend talks only to the Express API. Express proxies analytics requests to FastAPI and stores users, meter metadata, and investigation cases in MongoDB.

> **Status:** every module is wired to live services: dashboard, meter
> catalogue, consumption analytics, anomaly detection (meter summary **and**
> observation records), load forecasting, investigations, reports/CSV, data
> quality, meter health, settings, and authentication. The anomaly and
> forecasting artifacts described below have been generated from the real
> dataset in this workspace. The UI never substitutes mock rows; a module only
> shows an unavailable state when its artifact is genuinely absent. See
> [Known limitations](#known-limitations).

[Forecast lab](FORECAST_PREVIEW.md) · No-login sample, historical comparison and test instructions.

[Offline ML benchmarks](ML_BENCHMARKS.md) · Four forecast horizons, seasonal backtests and anomaly stress tests.

## Architecture

| Layer | Technology | Default address |
| --- | --- | --- |
| Frontend | React 19 + Vite 6 | `http://localhost:5173` |
| API | Node.js + Express 4 | `http://localhost:5050` |
| Database | MongoDB 7 | `mongodb://localhost:27017/meteriq` |
| ML service | Python 3.9+ + FastAPI | `http://127.0.0.1:8000` |

```
frontend  ──HTTP/JWT──▶  Express API  ──Mongoose──▶  MongoDB
                              │
                              └──HTTP──▶  FastAPI ML service  ──▶  Parquet / CSV artifacts
```

Port `5050` is used instead of `5000` because macOS Control Center already binds `5000` on many machines. The ML service uses `8000`; use `ML_PORT`/`ML_HOST` to change it.

## Repository layout

```
code/                    all deployable source
  backend/               Express API
    server.js            process entry point
    src/app.js           middleware, routes, health check, error handling
    src/controllers/     auth, meters, analytics, anomalies, forecast, reports, investigations
    src/models/          User, Meter, Anomaly, Investigation
    src/services/        ML HTTP client
    src/utils/           CSV helpers
  frontend/              React console (deployed to Vercel)
    src/pages/           one component per screen
    src/services/        API clients, session storage, preferences
    src/components/      layout, toasts, state views, badges
    src/charts/          Recharts wrappers
  ml-service/            FastAPI analytics service + ML pipeline code
    main.py              API entry point
    ml/api_data.py       hourly Parquet cache and artifact loaders
    ml/anomaly/          anomaly detection pipeline
    ml/forecasting/      forecasting pipeline
    data/Data/           raw source CSVs (not committed)
    data/processed/      cleaned 3-minute CSVs (not committed)
    data/output/         generated artifacts
```

## Prerequisites

- Node.js 18+ and npm
- Python 3.9+
- MongoDB 7 running locally (or a connection string to another instance)
- The MeterIQ processed data under `code/ml-service/data/processed/` for live analytics

The processed files are large and are not included in the source ZIP. The API expects files named `processed_*.csv` with at least these columns:

```
timestamp, consumption, meter_id
```

The current dataset uses 3-minute sampling (20 intervals per hour).

## Environment files

Copy the examples and replace the secrets. Never commit a populated `.env`.

### `code/backend/.env`

```env
PORT=5050
MONGODB_URI=mongodb://localhost:27017/meteriq
ML_SERVICE_URL=http://127.0.0.1:8000
ML_SERVICE_TIMEOUT_MS=60000
JWT_SECRET=replace_with_a_long_random_secret
JWT_EXPIRES_IN=24h
FRONTEND_URL=http://localhost:5173,http://127.0.0.1:5173
NODE_ENV=development
```

`JWT_SECRET` is required; the API refuses to start without it.

### `code/frontend/.env`

```env
VITE_API_BASE_URL=http://localhost:5050/api
VITE_USE_LIVE_API=true
```

### ML service (optional)

The ML service works without an env file and resolves paths relative to `code/ml-service/`. Override them only if the data lives elsewhere:

```env
ML_HOST=127.0.0.1
ML_PORT=8000
METERIQ_DATA_DIR=/absolute/path/to/code/ml-service/data
METERIQ_OUTPUT_DIR=/absolute/path/to/code/ml-service/data/output
METERIQ_CACHE_DIR=/absolute/path/to/code/ml-service/data/cache
ML_CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
```

## Running the stack

Start each service in its own terminal from the repository root.

### 1. MongoDB

```bash
brew services start mongodb-community
# or: mongod --dbpath /path/to/db
```

### 2. ML service

```bash
cd code/ml-service
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --host 127.0.0.1 --port 8000
```

Using `python main.py` is equivalent. The first analytics request may build
`data/output/api/hourly_consumption.parquet` from the processed CSVs. This is a
real aggregation of the 3-minute telemetry into hourly sums; it takes a few
minutes and is then reused.

### 3. Express API

```bash
cd code/backend
npm install
cp .env.example .env   # then set a real JWT_SECRET
npm start
```

The API prints `MeterIQ API listening on http://localhost:5050`.

### 4. Frontend

```bash
cd code/frontend
npm install
cp .env.example .env
npm run dev -- --port 5173
```

Open `http://localhost:5173/`. The Vite `base` is `/` so the local dev server
serves from the root, exactly like the Vercel deployment.

### Health checks

```bash
curl http://127.0.0.1:8000/health
curl http://127.0.0.1:5050/health      # platform probe
curl http://127.0.0.1:5050/api/health  # same payload under /api
```

`/health` returns `503` when MongoDB or the ML service is unreachable, and
reports each dependency separately.

## Authentication and roles

- Public signup always creates an **analyst**. The API rejects attempts to
  request another role with `403`.
- **Analyst**: read access to dashboards, meters, analytics, anomalies,
  forecasts, reports, and investigations; can add notes to cases.
- **Supervisor / admin**: everything an analyst can do, plus creating cases,
  assigning priority/status, recording resolutions, and dispatching anomalies
  to investigations.
- Tokens are stateless JWTs. Logout calls the API then clears the client token.
  Expired or invalid tokens cause the frontend to return to the login screen.

There are no seeded demo accounts and no credentials in the UI. Provision a
supervisor directly in MongoDB after creating the account through signup:

```bash
mongosh mongodb://localhost:27017/meteriq --eval \
  'db.users.updateOne({email:"supervisor@example.com"},{$set:{role:"supervisor"}})'
```

The user must log in again for a new token to carry the updated role. Supported
roles are `analyst`, `supervisor`, and `admin`.

## API surface (Express, all protected unless noted)

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/health` | API, MongoDB, ML dependency health (public) |
| `POST` | `/api/auth/signup` | Create analyst account (public) |
| `POST` | `/api/auth/login` | Issue JWT (public) |
| `POST` | `/api/auth/logout` | Explicit logout acknowledgement |
| `GET` | `/api/auth/me` | Current session user |
| `GET` | `/api/meters` | Meter catalogue with filters and pagination |
| `GET` | `/api/meters/health` | Reporting status, health grade, hardware fields |
| `GET` | `/api/meters/pipeline/status` | Anomaly/forecast pipeline state |
| `GET` | `/api/meters/:id` | Meter detail |
| `GET` | `/api/meters/:id/consumption` | Meter consumption series and anomaly context |
| `GET` | `/api/analytics/consumption` | Aggregate consumption by range/region/meter |
| `GET` | `/api/analytics/diurnal` | Hour-of-day weekday/weekend profile |
| `GET` | `/api/analytics/regional` | Regional risk/coverage summary |
| `GET` | `/api/analytics/data-quality` | Completeness, sampling, dropout, flags |
| `GET` | `/api/anomalies/summary` | Global anomaly KPIs |
| `GET` | `/api/anomalies/status` | Availability of observation-level records |
| `GET` | `/api/anomalies` | Observation records (503 while artifact is absent) |
| `GET` | `/api/anomalies/meters/:id` | Per-meter observations (503 while absent) |
| `GET` | `/api/forecast/meta` | Available meters, horizons, model metadata |
| `GET` | `/api/forecast?meterId=...` | Forecast series (503 while artifact is absent) |
| `GET` | `/api/investigations` | Case list with filters |
| `POST` | `/api/investigations` | Create case (supervisor/admin) |
| `PATCH` | `/api/investigations/:id` | Update status/priority/assignment (supervisor/admin) |
| `POST` | `/api/investigations/:id/notes` | Add note (any authenticated role) |
| `GET` | `/api/reports/summary` | Cross-module reporting KPIs |
| `GET` | `/api/reports/meters.csv` | Meter CSV download |
| `GET` | `/api/reports/anomalies.csv` | Anomaly CSV download (503 while artifact is absent) |
| `GET` | `/api/reports/regional.csv` | Regional CSV download |
| `GET` | `/api/reports/investigations.csv` | Investigation CSV download |

CSV responses set `Content-Disposition`; the Express CORS configuration exposes
that header so the browser uses the server-provided filename.

## Data and ML artifacts

The ML service reads generated files from `code/ml-service/data/output/`:

| Artifact | Used by | State in this delivery |
| --- | --- | --- |
| `api/hourly_consumption.parquet` | meters, analytics, reports, data quality, meter health | Present; built from processed telemetry |
| `anomaly/meter_anomaly_summary.parquet` | dashboard, anomaly KPIs, regional risk, meter detail | Present |
| `anomaly/anomaly_observations.parquet` | observation-level anomaly table, anomaly CSV | Present (generated; ~1 GB, excluded from the source ZIP) |
| `anomaly/anomaly_run.json` | pipeline status | Present |
| `forecasting/forecast_predictions.parquet` | forecast chart and metrics | Present |
| `forecasting/forecast_report.json` | model metrics | Present |

When an artifact is absent the API returns `503` with the expected path, and the
UI shows an unavailable state instead of mock rows. This delivery does not
fabricate any of them.

### Regenerating the ML artifacts

All three pipelines run from `code/ml-service/` with the virtualenv active:

```bash
# 1. Phase A: raw CSVs -> cleaned 3-minute data -> feature cache
python -m ml.pipeline --data-dir data/Data

# 2. UC1 anomaly detection -> summary + observation-level records
python -m ml.anomaly.pipeline

# 3. UC2 load forecasting -> predictions + evaluation report
python -m ml.forecasting.pipeline
```

Measured on this dataset (19,648,865 rows, 84 meters): Phase A ≈ 72 s,
anomaly ≈ 120 s, forecasting ≈ 49 s, with peak memory well under the machine's
RAM. `POST /pipeline/run` on the ML service runs phase A and the anomaly
pipeline in the background.

The historical forecasting pipeline reads the Phase A **feature cache** and
uses 3-minute lag and rolling features that are available before each target.
The pooled `HistGradientBoostingRegressor` trains before the first meter's
holdout starts. Each meter keeps its own final 30-day holdout, with earlier
observed readings available for each one-step prediction. The seasonal baseline
uses `lag_1w`. The report records the shared training cutoff, feature list,
row counts, and per-meter MAE/MAPE. These scores describe the historical
one-step backtest. The seven-day forward forecast uses a separate model.

## Delivery package

Open the [MeterIQ dashboard](https://meter-iq.vercel.app/) for the demo.
Use GitHub's **Code → Download ZIP** on the submitted commit for the matching
frontend, backend, ML service and serving artifacts. Older local delivery ZIPs
predate the seven-day forecast and dashboard recovery updates.

## Verification performed

- Frontend production build: `npm run build` completes (758 kB JS; Vite emits
  its >500 kB warning). Verified with both the local base path and the GitHub
  Pages base (`VITE_BASE_PATH=/<repo>/`), with the API URL inlined into the
  bundle.
- Repository state: an unfinished `git merge origin/master` had left 30
  frontend files with conflict markers (the app did not build). The merge was
  resolved in favour of the integrated implementation, the duplicated
  un-routed `RiskMapPage` was dropped, and the merge was committed.
- ML test suite: `python -m pytest -q` from `code/ml-service` (synthetic
  data, no CSVs required).
- ML pipelines executed end-to-end on the real dataset: Phase A feature build
  (19,648,865 rows), anomaly detection (all 84 meters, observation artifact
  written), and load forecasting (878,187 holdout predictions for 84 meters).
- API smoke tests: `/health` **and** `/api/health`, auth
  (`signup`/`login`/`me`/`logout`), role enforcement, meters, meter
  detail/consumption, all analytics endpoints, anomaly
  summary/status/list/per-meter list, forecast meta/series, report summary, and
  all four CSV exports — 19/19 endpoints and 4/4 exports returned `200`; analyst
  case creation returned `403`; an unauthenticated request returned `401`.
- Security checks: `helmet` headers present, `RateLimit` headers on `/api/auth`
  responses, CORS denies an unlisted origin (no `Access-Control-Allow-Origin`)
  and allows the configured one.
- Browser walkthrough: dashboard, meters, meter detail, consumption analytics,
  anomalies (observation table with filters/pagination), forecasting (chart,
  model and baseline metrics), investigations, reports, data quality, meter
  health, settings, and about; no console errors.
- Browser CSV download verified, including the server-provided filename.
- Unavailable-state fallbacks were verified earlier in development by removing
  artifacts; both now report `available: true` with real records.

The MeterIQ CI workflow runs the ML suite, Express tests against an isolated
MongoDB service, and a frontend production build.

## Known limitations

1. **Some raw hardware fields are absent.** Meter health reports what the
   telemetry actually contains; missing voltage/current/frequency metadata is
   shown as unavailable rather than invented.
2. **Large generated artifacts are not shipped in the source ZIP.**
   `anomaly_observations.parquet` (~1 GB) and the Phase A feature/processed
   caches (~900 MB) are excluded from the ZIP for size; regenerate them with
   the commands above. The ZIP includes the small artifacts (anomaly summary,
   forecast predictions/report, hourly cache) so analytics work immediately.
3. **The bundle is larger than Vite's 500 kB warning threshold.** This is a
   build warning, not a production failure.
4. **Express authentication tests require an isolated MongoDB database.**
   Set `MONGODB_TEST_URI` to a disposable test database before running
   `npm test` in `code/backend`. The suite clears test users between cases.
5. **Forecast dates follow the historical dataset.** Select a meter, a day
   from its seven-day window, and an hour to view predicted consumption.
   Each meter has 168 hourly predictions starting after its last recorded
   hour. The original 30-day holdout remains a separate evaluation artifact.

## Security notes

- `JWT_SECRET` must be set in production. The server logs a loud warning when it
  is missing rather than starting with a default secret.
- CORS allows the origins in `FRONTEND_URL` (comma separated) plus
  localhost/127.0.0.1 for development. Other origins get no CORS headers.
- `helmet` sets standard security headers; `express-rate-limit` caps `/api` at
  900 requests / 15 min and credential endpoints at 20 failed attempts / 15 min
  per IP. `TRUST_PROXY` enables correct client-IP handling behind a platform
  proxy.
- Privileged roles are never self-assigned through the public API.
- `.env` files and generated logs are excluded from source control and from the
  delivery ZIP.

## Deployment

[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) covers the full topology: **Vercel**
for the frontend (`code/frontend`, Root Directory), **Render** (or Railway) for
the Express API and FastAPI service, **MongoDB Atlas** for persistence, plus the
environment matrix and post-deploy verification commands. `render.yaml` is a
ready-to-apply Render Blueprint. The frontend is **not** deployed to GitHub
Pages; the Pages site in this repository remains the MkDocs documentation.

## Customer billing

The Controller can create a **Customer** account in User Management. Customers
and staff use the [same sign-in page](https://meter-iq.vercel.app/#login-email).
MeterIQ opens the staff dashboard or **My electricity bills** according to the
verified account role. Customers can also choose **Bill history**, **Monthly
usage** or **Payment receipts** on the homepage before signing in.
The page shows up to 24 recent monthly statements, including the meter, usage
in kWh, amount in INR, and due date.

For a statement based on meter records, open **User Management**, choose
**Manage bills** for the customer, and link a verified meter ID from the Meters
page with its first eligible month. Enter a completed month, the applicable
energy rate, fixed charge, taxes, and due date. **Preview bill** shows the
calculation. **Issue bill** stores the calculation and makes it visible only to
that customer. The readings must cover the whole month at the dataset's
three-minute interval. Incomplete readings block issuance. Tariffs are supplied
by the Controller, and the historical dataset can only generate statements
for months it covers. A meter can only have one linked account in this version.

The manual statement API remains available for unlinked meters. Use a Controller session to send
`POST /api/billing/bills` with this JSON shape:

```json
{
  "customerId": "<customer account ID>",
  "meterId": "HOME-101",
  "month": "2026-11",
  "dueDate": "2026-12-15",
  "usageKwh": 154.5,
  "amountPaise": 118250
}
```

Use fictional statements and set `BILLING_DEMO_PAYMENTS=true` on a demo
backend to show the in-app payment confirmation and receipt. The demo records
a simulated payment and has no payment provider or card collection.

### Billing walkthrough

On the homepage, open **Bill guide** and select **View sample bills**.
The walkthrough uses sample statements and saves simulated receipts
in the browser. The regular frontend build includes it at
`/billing-demo.html` without requiring an account or an API connection.

### Optional automatic monthly statements

The backend accepts one operator-approved schedule in the deployment's
`MONTHLY_BILLING_PLAN` environment variable. Leave it unset to disable the job.
Use a JSON object with these fields, replacing both placeholders before use.

```json
{"meterId":"<linked meter>","templateId":"<itemized statement ID>","from":"2019-12","through":"2020-04"}
```

The template selects the customer and supplies the per-kWh rate, flat fixed
charge and flat tax in paise. Only use a range with the same approved tariff.
The due date is the 15th of the next month, so historical bills can be overdue
immediately. The entire range must be eligible for this active customer's
meter assignment. The inclusive range is limited to 12 months.

On API startup and every six hours while running, the worker checks completed
UTC months. Missing or incomplete readings are retried on later runs. Existing
statements, payments and receipts are never updated. The unique account/month/
meter index protects concurrent runs. A sleeping host catches up on restart.
Removing the variable and restarting stops future runs and retains all issued
bills. No payment is initiated.

To inspect a proposed plan without writing bills, from code/backend with the
target database, ML service and plan explicitly configured, run:

```sh
node -e '
require("dotenv").config()
const db = require("mongoose")
const { generateMonthlyBills } = require("./src/services/monthlyBilling")
db.connect(process.env.MONGODB_URI, { autoCreate: false, autoIndex: false })
  .then(() => generateMonthlyBills(JSON.parse(process.env.MONTHLY_BILLING_PLAN), { preview: true }))
  .then(rows => console.table(rows))
  .catch(() => { console.error("Check plan and billing service configuration"); process.exitCode = 1 })
  .finally(() => db.disconnect())
'
```
