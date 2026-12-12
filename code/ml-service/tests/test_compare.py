import numpy as np
import pandas as pd
import pytest

from ml.forecasting.compare import START, STEP, compare, design, samples, scores


def test_forecast_never_sees_target_or_future():
    frame = samples()
    _, original = compare(frame)
    frame.loc[frame.timestamp >= START, "consumption"] = 19
    _, changed = compare(frame)
    np.testing.assert_allclose(original.iloc[0, 1:], changed.iloc[0, 1:])


def test_missing_intervals_and_meter_boundaries():
    a = samples()
    b = a.assign(meter_id="second", consumption=4.0)
    data = design(pd.concat([a[a.timestamp != START - STEP], b]))
    assert data.loc[START, "meter_id"] == "second"
    assert data.loc[START, "last"] == 4


def test_duplicate_timestamps_rejected():
    data = samples()
    with pytest.raises(ValueError, match="Duplicate"):
        design(pd.concat([data, data.head(1)]))


def test_zero_usage_excluded_only_from_mape():
    assert scores(np.zeros(2), np.ones(2)) == {"mae": 1000, "rmse": 1000, "mape": None}
    assert scores(np.array([0, 1]), np.array([1, 1]))["mape"] == 0


def test_common_horizon_and_sample_is_reproducible():
    report, series = compare(samples())
    assert report["train"] == 28 * 480
    assert report["test"] == 14 * 480 == len(series)
    assert series.index[0] == START
    assert len(report["models"]) == 4
    assert np.isfinite(series).all().all()
    assert report == compare(samples())[0]


def test_preview_includes_only_simulation_summaries():
    from ml.forecasting.compare import preview

    output = preview()
    assert output["meters"] == 1
    assert len(output["daily"]) == len(output["days"]) == 14
    assert set(output["hourly"]) == {"Observed", *output["models"]}
    assert all(len(values) == 336 for values in output["hourly"].values())
    assert all(set(day) == set(output["models"]) for day in output["daily"])
