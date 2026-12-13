"""Offline rolling forecast and anomaly benchmarks. Exports aggregate metrics only."""
import argparse
import json
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest

from ..forecasting.compare import STEP, predict_methods, scores

DAY = pd.Timedelta(days=1)
HORIZONS = (3, 15, 60, 1440)
CUTOFFS = ("2020-01-01", "2020-06-01", "2020-11-01")


def make_rows(records, minutes):
    """Index by target time. Exact joins never bridge a missing lag by row position."""
    if minutes not in HORIZONS:
        raise ValueError("Unsupported forecast horizon")
    lead = pd.Timedelta(minutes=minutes)
    if records[["timestamp", "meter_id"]].isna().any().any():
        raise ValueError("Missing meter or timestamp")
    parts = []
    for meter, group in records.groupby("meter_id", observed=True, sort=True):
        y = group.set_index("timestamp").consumption.sort_index()
        if y.index.has_duplicates:
            raise ValueError("Duplicate timestamp within a meter")
        if not y.index.floor(STEP).equals(y.index):
            raise ValueError("Expected three-minute timestamps")
        origin = y.index - lead
        angle = 2 * np.pi * (y.index.hour * 60 + y.index.minute) / 1440
        rows = pd.DataFrame({
            "actual": y, "meter_id": meter,
            "last": y.reindex(origin).to_numpy(),
            "hour": y.reindex(origin - pd.Timedelta(hours=1)).to_numpy(),
            "day": y.reindex(y.index - DAY).to_numpy(),
            "week": y.reindex(y.index - 7 * DAY).to_numpy(),
            "sin": np.sin(angle), "cos": np.cos(angle),
            "weekend": (y.index.dayofweek >= 5).astype(int),
        })
        parts.append(rows.replace([np.inf, -np.inf], np.nan).dropna())
    if not parts:
        raise ValueError("No meter data")
    return pd.concat(parts).sort_index(kind="stable")


def split(rows, cutoff, minutes):
    # All test forecasts are issued after the last training target.
    train = rows[(rows.index >= cutoff - 28 * DAY) & (rows.index < cutoff)]
    first = cutoff + pd.Timedelta(minutes=minutes)
    test = rows[(rows.index >= first) & (rows.index < first + 7 * DAY)]
    if train.empty or test.empty:
        raise ValueError("Insufficient training or test history")
    return train, test


def forecast(train, test):
    y = test.actual.to_numpy()
    peak = test.index.hour.isin(range(18, 22))
    results = {}
    for name, pred in predict_methods(train, test).items():
        errors = pd.Series(abs(y - pred) * 1000)
        meter_mae = errors.groupby(test.meter_id.to_numpy()).mean()
        results[name] = {
            **scores(y, pred),
            "macro_mae": float(meter_mae.mean()),
            "p90_meter_mae": float(meter_mae.quantile(.9)),
            "evening_mae": float(errors[peak].mean()) if peak.any() else None,
        }
    return {"training_rows": len(train), "test_rows": len(test),
            "test_meters": int(test.meter_id.nunique()), "evening_rows": int(peak.sum()),
            "positive_rows": int((y > 0).sum()), "models": results}


def anomaly_features(rows, values):
    return np.column_stack([values, values - rows["last"].to_numpy(),
                            values - rows["day"].to_numpy(), rows["sin"], rows["cos"]])


def anomaly_counts(fit, calibration, test, rng):
    forest = IsolationForest(n_estimators=64, random_state=42, n_jobs=1)
    forest.fit(anomaly_features(fit, fit.actual.to_numpy()))

    def detectors(rows, values):
        return {"absolute_change": abs(values - rows["last"].to_numpy()),
                "isolation_forest": -forest.score_samples(anomaly_features(rows, values))}

    thresholds = {name: np.quantile(values, .99)
                  for name, values in detectors(calibration, calibration.actual.to_numpy()).items()}
    original = test.actual.to_numpy()
    # Independent counterfactuals: surrounding history is never rewritten.
    baseline = detectors(test, original)
    eligible = np.flatnonzero(original > 0)
    ids = rng.choice(eligible, min(100, len(eligible)), replace=False)
    counts = {}
    for name, values in baseline.items():
        counts[name] = {"alerts": int((values > thresholds[name]).sum())}
    if ids.size:
        for kind, factor in (("spike", 4), ("drop", .1)):
            changed = detectors(test.iloc[ids], original[ids] * factor)
            for name, values in changed.items():
                fresh = (values > thresholds[name]) & (baseline[name][ids] <= thresholds[name])
                counts[name][kind] = int(fresh.sum())
    return counts, len(ids)


def anomalies(train, test, cutoff):
    rng = np.random.default_rng(42)
    totals = {}
    used = probes = meters = 0
    history = train.groupby("meter_id", observed=True)
    for meter, group in test.groupby("meter_id", observed=True, sort=True):
        if meter not in history.groups:
            continue
        earlier = history.get_group(meter)
        boundary = cutoff - 7 * DAY
        fit, cal = earlier[earlier.index < boundary], earlier[earlier.index >= boundary]
        if len(fit) < 480 or len(cal) < 200:
            continue
        counts, n = anomaly_counts(fit, cal, group, rng)
        meters += 1
        used += len(group)
        probes += n
        for name, values in counts.items():
            total = totals.setdefault(name, {"alerts": 0, "spike": 0, "drop": 0})
            for key, count in values.items():
                total[key] += count
    if not used:
        raise ValueError("Insufficient calibration history")
    for total in totals.values():
        total["alert_rate"] = total["alerts"] / used
        for kind in ("spike", "drop"):
            total[kind + "_new_alert_rate"] = total[kind] / probes if probes else None
    return {"meters": meters, "rows": used, "probes_per_type": probes, "detectors": totals}


def benchmark(path):
    report = {}
    for date in CUTOFFS:
        cutoff = pd.Timestamp(date)
        records = pd.read_parquet(path, columns=["timestamp", "meter_id", "consumption"],
                                  filters=[("timestamp", ">=", cutoff - 35 * DAY),
                                           ("timestamp", "<", cutoff + 8 * DAY)])
        fold = {"forecast_minutes": {}}
        for minutes in HORIZONS:
            train, test = split(make_rows(records, minutes), cutoff, minutes)
            fold["forecast_minutes"][str(minutes)] = forecast(train, test)
            if minutes == 3:
                fold["anomaly"] = anomalies(train, test, cutoff)
        report[date] = fold
    return report


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--history", type=Path, required=True)
    print(json.dumps(benchmark(parser.parse_args().history), indent=2, allow_nan=False))
