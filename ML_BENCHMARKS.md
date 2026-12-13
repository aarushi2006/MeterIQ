# MeterIQ offline ML benchmarks

Run from `code/ml-service` with the project dependencies installed.

```sh
python -m ml.evaluation.benchmark --history /path/to/processed.parquet > benchmark.json
python -m pytest -q
```

This run used the local processed CEEW cache (19,648,865 rows, scikit-learn 1.6.1).
Input columns are timestamp, meter_id and consumption in kWh. Only aggregate
statistics leave the command. No model files, customer data or preview assets are updated.

## Forecasting

Predict one three-minute interval of energy at the stated lead, not cumulative
energy over that lead. Fit separately for each horizon and cutoff on 28 days
of targets strictly before midnight. Issue forecasts every three minutes for
seven days starting at the cutoff. Observations through issue time are available
immediately. There is no refitting within a week. Features include consumption
at issue time and one hour earlier, the target slot one day and one week earlier,
cyclic target time and weekend indicator. At 24 hours the day lag equals the
last reading. Both learned models share the existing comparison settings (seed 42).

### Pooled errors in Wh

Each cell shows MAE / RMSE. Pool by eligible interval count, weighting squared
errors before taking the square root. Rows can overlap across horizons.

| Lead (min) | Rows | Last reading | Last week | Ridge | Gradient boosting |
|---:|---:|---:|---:|---:|---:|
| 3 | 319,665 | 2.453 / 7.713 | 11.589 / 24.303 | 2.781 / 7.480 | 2.720 / 7.430 |
| 15 | 316,243 | 5.373 / 14.641 | 11.577 / 24.305 | 5.939 / 13.004 | 5.681 / 12.816 |
| 60 | 310,441 | 7.901 / 19.092 | 11.571 / 24.307 | 7.849 / 15.336 | 7.348 / 15.063 |
| 1440 | 322,203 | 8.962 / 20.150 | 11.513 / 24.168 | 9.005 / 16.772 | 8.545 / 16.559 |

Gradient boosting minimized RMSE in every window. Persistence minimized
three-minute MAE in every window. Decide how much large misses cost before
selecting a model. These backtests do not establish a production winner.

### Individual windows

**2020-01-01**

| Lead (min) | Rows | Last reading | Last week | Ridge | Gradient boosting |
|---:|---:|---:|---:|---:|---:|
| 3 | 85,628 | 2.564 / 7.995 | 12.193 / 26.539 | 2.967 / 7.789 | 2.895 / 7.760 |
| 15 | 84,961 | 5.551 / 15.670 | 12.193 / 26.567 | 6.711 / 14.097 | 6.336 / 13.995 |
| 60 | 83,755 | 8.817 / 21.435 | 12.188 / 26.532 | 9.091 / 17.131 | 8.603 / 16.871 |
| 1440 | 87,263 | 9.545 / 21.765 | 12.244 / 26.605 | 9.725 / 17.541 | 9.287 / 17.364 |

**2020-06-01**

| Lead (min) | Rows | Last reading | Last week | Ridge | Gradient boosting |
|---:|---:|---:|---:|---:|---:|
| 3 | 109,650 | 2.812 / 8.497 | 15.487 / 29.321 | 3.218 / 8.249 | 3.150 / 8.146 |
| 15 | 108,501 | 5.974 / 14.946 | 15.498 / 29.342 | 6.671 / 13.605 | 6.517 / 13.490 |
| 60 | 106,497 | 9.228 / 20.182 | 15.474 / 29.323 | 9.362 / 16.762 | 8.915 / 16.469 |
| 1440 | 112,155 | 11.178 / 22.808 | 14.978 / 28.507 | 11.247 / 19.529 | 10.859 / 19.228 |

**2020-11-01**

| Lead (min) | Rows | Last reading | Last week | Ridge | Gradient boosting |
|---:|---:|---:|---:|---:|---:|
| 3 | 124,387 | 2.059 / 6.727 | 7.738 / 16.588 | 2.269 / 6.483 | 2.220 / 6.476 |
| 15 | 122,781 | 4.718 / 13.593 | 7.685 / 16.501 | 4.759 / 11.597 | 4.489 / 11.256 |
| 60 | 120,189 | 6.086 / 16.137 | 7.683 / 16.541 | 5.643 / 12.412 | 5.084 / 12.139 |
| 1440 | 122,785 | 6.523 / 15.927 | 7.828 / 16.952 | 6.446 / 13.082 | 5.904 / 12.946 |

Only rows with exact timestamps for all required readings are retained.
Coverage ranges from 49 to 62 evaluation meters, so availability can bias
comparisons across horizons and dates. The JSON also reports MAE averaged
equally across meters, the 90th percentile of meter MAE, evening MAE
(18:00–21:59, dataset clock), and MAPE in percent on positive targets only.
Do not compare these scores directly to the earlier November 2019 experiment.

## Anomaly stress test

Use the three-minute task's eligible rows. Per meter, fit a 64-tree Isolation
Forest on the first 21 days using level, change since the previous reading,
change since yesterday and cyclic time. Compare to absolute change alone.
Set each detector's threshold to its own 99th percentile on the next seven
days and alert strictly above it. Require at least 480 fit and 200 calibration
rows. These are offline detectors, not a replay of production risk decisions.

On each test week, sample up to 100 positive readings per eligible meter
without replacement (seed 42). Independently multiply each by 4 or 0.1,
keeping its history unchanged. Report the fraction of all probes that
triggered a **new** alert, excluding already flagged points from the numerator.
The original alert rate is measured on untouched data. There are no confirmed
theft labels, so these are neither false positive rates nor real theft recall.

| Cutoff | Meters | Original rows | Probes per type | Detector | Original alerts | New spike alerts | New drop alerts |
|---|---:|---:|---:|---|---:|---:|---:|
| 2020-01-01 | 41 | 81,368 | 3,889 | absolute change | 1.05% | 41.17% | 14.86% |
| 2020-01-01 | 41 | 81,368 | 3,889 | isolation forest | 1.01% | 40.04% | 6.87% |
| 2020-06-01 | 50 | 108,704 | 4,893 | absolute change | 1.01% | 75.76% | 35.50% |
| 2020-06-01 | 50 | 108,704 | 4,893 | isolation forest | 1.09% | 67.44% | 35.19% |
| 2020-11-01 | 57 | 120,839 | 5,600 | absolute change | 1.02% | 54.55% | 11.29% |
| 2020-11-01 | 57 | 120,839 | 5,600 | isolation forest | 1.23% | 46.57% | 13.29% |

Absolute change triggered more new spike alerts in all three windows.
Both detectors struggled with drops. Review sustained low usage separately
and validate with human-reviewed events before changing operational thresholds.
