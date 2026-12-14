# Forecast lab

Open the [forecast lab](https://meter-iq.vercel.app/ml-preview.html) directly.
The forecast lab only imports a generated JSON fixture. It makes no API
requests and needs no credentials. Do not replace the sample with customer data.
The single simulated household has morning and evening peaks, weekend variation
and random load changes (seed 42). Daily metrics use 480 individual predictions.
The graph shows hourly means so the display stays legible on small screens.

Only signed-in Controllers and Analysts can view network readings in the MeterIQ dashboard. The old public controller preview has been retired.

## Historical comparison

This is a separate experiment using the local processed MeterIQ cache. It does
not change the trained production model, forecast API or serving artifacts.

The target is interval usage three minutes ahead. Training used Oct 4–31, 2019
with seven preceding days available for lag calculation. Evaluation covered
Nov 1–14, 2019, using the same cutoff for every meter. Each forecast uses
observations available before its timestamp, including earlier test observations.
No model was refit during evaluation. This is not a multi-step forecast.

The processed cache contained 84 meters. Requiring an exact reading at each lag
(3 minutes, 1 hour, 1 day, 1 week) left 569,703 training and 363,562 evaluation
rows from 81 evaluation meters. Missing lags can bias the sample toward more
reliable meters. Metrics weight intervals equally. MAPE uses 334,145 positive
targets and can be dominated by small denominators.

| Method | MAE (Wh) | RMSE (Wh) | MAPE (%) |
|---|---:|---:|---:|
| Last reading | 1.829 | 5.691 | 24.27 |
| Same interval last week | 7.653 | 16.276 | 111.36 |
| Ridge | 2.026 | 5.516 | 28.16 |
| Histogram gradient boosting | 2.005 | 5.527 | 27.49 |

The last reading had the lowest MAE. Ridge reduced RMSE, which weights large
misses more heavily. These pooled models use the four lags, cyclical time of
day and a weekend flag. They have a different feature set from the existing
production pipeline. Check additional seasons and meter-level errors on fresh
windows before choosing a replacement. The public simulation has its own scores.

## Reproduction

From code/ml-service with its requirements installed (reference run used
scikit-learn 1.6.1), substitute the path to the processed Parquet cache containing
timestamp, meter_id and consumption in kWh. The historical command prints
aggregates only. The preview command accepts no historical input.

    python -m ml.forecasting.compare --history /path/to/processed.parquet
    python -m ml.forecasting.compare --preview ../frontend/src/sampleForecast.json
    python -m pytest -q

From code/frontend run the following to build, test and serve locally.

    npm ci
    npm run build
    npx playwright install --only-shell chromium
    npm test
    npm run preview

The browser tests simulate guest, verified, expired, unavailable and stalled
session responses. Without a token the public pages skip restoration. A saved
session can take up to 45 seconds to validate while the service wakes up. Users
can go directly to sign-in during that wait. An expired session or timeout leads
to sign-in without showing cached data. A timeout allows a retry on reload.
