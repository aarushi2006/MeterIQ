import json

import numpy as np
import pandas as pd
import pytest

from ml.evaluation import benchmark as bench
from ml.forecasting.compare import START, STEP, samples


@pytest.mark.parametrize("minutes", bench.HORIZONS)
def test_future_readings_cannot_change_features_or_first_prediction(minutes):
    frame = samples()
    target = START + pd.Timedelta(minutes=minutes)
    original = bench.make_rows(frame, minutes)
    frame.loc[frame.timestamp > START, "consumption"] += 100
    changed = bench.make_rows(frame, minutes)
    pd.testing.assert_series_equal(original.loc[target].drop("actual"),
                                   changed.loc[target].drop("actual"))
    train, test = bench.split(original, START, minutes)
    assert train.index.max() < START
    assert test.index.min() == target
    assert len(test) == 7 * 480
    assert test.iloc[0]["last"] == frame.loc[frame.timestamp == START, "consumption"].item()
    a = bench.predict_methods(train, test.iloc[:1])
    b = bench.predict_methods(train, changed.loc[[target]])
    for name in a:
        np.testing.assert_allclose(a[name], b[name])


def test_missing_origin_never_picks_a_neighbor_or_other_meter():
    data = samples()
    second = data.assign(meter_id="second", consumption=2.)
    rows = bench.make_rows(pd.concat([data[data.timestamp != START], second]), 15)
    row = rows.loc[START + 5 * STEP]
    assert row.meter_id == "second" and row["last"] == 2


def test_invalid_input():
    data = samples()
    with pytest.raises(ValueError, match="Duplicate"):
        bench.make_rows(pd.concat([data, data.head(1)]), 3)
    with pytest.raises(ValueError, match="three-minute"):
        bench.make_rows(data.assign(timestamp=data.timestamp + pd.Timedelta(seconds=1)), 3)
    with pytest.raises(ValueError, match="Unsupported"):
        bench.make_rows(data, 0)
    with pytest.raises(ValueError, match="Insufficient"):
        bench.split(bench.make_rows(data, 60), START - 100 * bench.DAY, 60)


def test_anomaly_thresholds_ignore_test_extremes_and_exclude_prior_alerts():
    train, test = bench.split(bench.make_rows(samples(), 3), START, 3)
    # Calibrate with constant usage. One position is already flagged before intervention.
    train = train.assign(actual=1., last=1.)
    test = test.iloc[:10].copy().assign(actual=1., last=1.)
    test.iloc[0, test.columns.get_loc("actual")] = 100.
    original = test.copy()
    result = bench.anomalies(train, test, START)
    pd.testing.assert_frame_equal(test, original)
    assert result == bench.anomalies(train, test, START)
    assert result["probes_per_type"] == 10
    stats = result["detectors"]["absolute_change"]
    assert stats["alerts"] == 1 and stats["alert_rate"] == .1
    assert stats["spike"] == stats["drop"] == 9
    with pytest.raises(ValueError, match="calibration"):
        bench.anomalies(train.tail(100), test, START)


def test_zero_usage_probes_are_undefined():
    train, test = bench.split(bench.make_rows(samples(), 3), START, 3)
    result = bench.anomalies(train, test.assign(actual=0.), START)
    assert result["probes_per_type"] == 0
    assert result["detectors"]["isolation_forest"]["drop_new_alert_rate"] is None
    json.dumps(result, allow_nan=False)


def test_end_to_end_aggregate_output(tmp_path, monkeypatch):
    frame = samples().assign(meter_id="private-meter")
    path = tmp_path / "history.parquet"
    frame.to_parquet(path)
    monkeypatch.setattr(bench, "CUTOFFS", ("2019-11-01",))
    report = bench.benchmark(path)
    assert "private-meter" not in json.dumps(report, allow_nan=False)
    fold = report["2019-11-01"]
    assert len(fold["anomaly"]["detectors"]) == 2
    for horizon in bench.HORIZONS:
        results = fold["forecast_minutes"][str(horizon)]
        assert results["evening_rows"] == 7 * 4 * 20
        assert len(results["models"]) == 4
        for metrics in results["models"].values():
            assert np.isclose(metrics["macro_mae"], metrics["mae"])
