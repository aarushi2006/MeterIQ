"""Fixed-origin training, rolling three-minute evaluation. No production writes."""
import argparse
import json
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.linear_model import Ridge
from sklearn.preprocessing import StandardScaler

STEP = pd.Timedelta(minutes=3)
FEATURES = ["last", "hour", "day", "week", "sin", "cos", "weekend"]
START = pd.Timestamp("2019-11-01")
END = START + pd.Timedelta(days=14)
TRAIN = START - pd.Timedelta(days=28)


def samples():
    """One fictional household with a repeating pattern and random load changes."""
    rng = np.random.default_rng(42)
    t = pd.date_range(TRAIN - pd.Timedelta(days=7), END - STEP, freq=STEP)
    h = t.hour.to_numpy() + t.minute.to_numpy() / 60
    base = 7 + 14*np.exp(-((h-8)/1.6)**2) + 28*np.exp(-((h-19)/2.2)**2)
    noise = np.repeat(rng.normal(0, 4, len(t)//20), 20)
    wh = base + 5*(t.dayofweek >= 5) + noise + rng.normal(0, 2, len(t))
    return pd.DataFrame({"timestamp": t, "meter_id": "sample", "consumption": np.maximum(0, wh)/1000})


def design(frame):
    parts = []
    for _, meter in frame.groupby("meter_id", observed=True):
        y = meter.set_index("timestamp").consumption.sort_index()
        if y.index.has_duplicates:
            raise ValueError("Duplicate timestamp within a meter")
        if y.index.to_series().diff().dropna().mod(STEP).ne(pd.Timedelta(0)).any():
            raise ValueError("Expected a three-minute time grid")
        angle = 2*np.pi*(y.index.hour*60 + y.index.minute)/1440
        data = pd.DataFrame({"actual": y, "sin": np.sin(angle), "cos": np.cos(angle),
                             "weekend": (y.index.dayofweek >= 5).astype(int)})
        for name, intervals in zip(FEATURES[:4], [1, 20, 480, 3360]):
            data[name] = y.reindex(y.index - intervals*STEP).to_numpy()
        data["meter_id"] = meter.meter_id.iloc[0]
        parts.append(data.replace([np.inf, -np.inf], np.nan).dropna())
    if not parts:
        raise ValueError("No meters")
    return pd.concat(parts).sort_index(kind="stable")


def scores(y, pred):
    errors = np.abs(y - pred)
    nz = y > 0
    return {"mae": float(errors.mean()*1000),
            "rmse": float(np.sqrt(np.mean(errors**2))*1000),
            "mape": float(100*np.mean(errors[nz]/y[nz])) if nz.any() else None}


def predict_methods(train, test):
    """Fit the four comparison methods on the supplied training rows only."""
    predictions = {"Last reading": test["last"].to_numpy(),
                   "Last week": test["week"].to_numpy()}
    # A row-wise dot avoids spurious matmul warnings on Apple Accelerate.
    scaler = StandardScaler()
    ridge = Ridge(alpha=1).fit(scaler.fit_transform(train[FEATURES]), train.actual)
    linear = np.einsum("ij,j->i", scaler.transform(test[FEATURES]), ridge.coef_)
    predictions["Ridge"] = np.clip(linear + ridge.intercept_, 0, None)
    models = {
        "Gradient boosting": HistGradientBoostingRegressor(
            random_state=42, max_iter=100, l2_regularization=1, early_stopping=False),
    }
    for name, model in models.items():
        model.fit(train[FEATURES], train.actual)
        predictions[name] = model.predict(test[FEATURES]).clip(min=0)
    if not all(np.isfinite(values).all() for values in predictions.values()):
        raise ValueError("Non-finite forecast")
    return predictions


def compare(frame):
    data = design(frame)
    train = data[(data.index >= TRAIN) & (data.index < START)]
    test = data[(data.index >= START) & (data.index < END)]
    if train.empty or test.empty:
        raise ValueError("Need complete training and evaluation rows")
    predictions = predict_methods(train, test)
    report = {"meters": int(test.meter_id.nunique()), "train": len(train), "test": len(test), "positive": int((test.actual > 0).sum()),
              "models": {k: scores(test.actual.to_numpy(), v) for k, v in predictions.items()}}
    return report, pd.DataFrame({"Observed": test.actual, **predictions}, index=test.index)


def preview():
    report, series = compare(samples())
    # Only the generated fixture reaches this export. Each point is a mean, not an hourly forecast.
    hourly = series.resample("h").mean()*1000
    report["hourly"] = {k: v.round(3).tolist() for k, v in hourly.items()}
    report["days"] = [d.strftime("%b %d") for d in hourly.index[::24]]
    report["daily"] = [
        {name: scores(day.Observed.to_numpy(), day[name].to_numpy()) for name in report["models"]}
        for _, day in series.groupby(series.index.normalize())
    ]
    return report


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--history", type=Path)
    mode.add_argument("--preview", type=Path)
    args = parser.parse_args()
    if args.preview:
        args.preview.write_text(json.dumps(preview(), allow_nan=False) + "\n", encoding="utf8")
    else:
        records = pd.read_parquet(args.history, columns=["timestamp", "meter_id", "consumption"],
                                  filters=[("timestamp", ">=", TRAIN - pd.Timedelta(days=7)),
                                           ("timestamp", "<", END)])
        result, _ = compare(records)
        print(json.dumps(result, indent=2, allow_nan=False))
