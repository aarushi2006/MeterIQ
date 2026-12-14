"""Shared city history must only compare observed hours on the same dates."""

import pandas as pd
import pytest

from main import get_consumption_analytics
from ml import api_data


def readings(region, start="2020-01-01", days=7, meter="01", consumption=1.25):
    return pd.DataFrame({
        "hour": pd.date_range(start, periods=24 * days, freq="h"),
        "region": region,
        "meter_id": region[:2] + meter,
        "consumption": consumption,
        "interval_count": 20,
    })


@pytest.mark.parametrize("other_start", [None, "2020-01-08", "2020-01-01 01:00"])
def test_insufficient_shared_coverage(other_start):
    hourly = readings("Bareilly")
    if other_start:
        hourly = pd.concat([hourly, readings("Mathura", start=other_start)])
    assert api_data.shared_city_week(hourly) is None


def test_empty_city_week():
    assert api_data.shared_city_week(pd.DataFrame()) is None


def test_latest_shared_calendar_week_keeps_measured_zeros_and_sums_meters():
    hourly = pd.concat([
        readings("Bareilly", days=15),
        readings("Mathura", days=10, consumption=0),
        readings("Bareilly", days=15, meter="02", consumption=0.75),
    ], ignore_index=True)
    hourly["region"] = hourly["region"].astype("category")
    result = api_data.shared_city_week(hourly)
    for region, value in [("Bareilly", 2.0), ("Mathura", 0.0)]:
        assert result[region] == [
            {"timestamp": hour.isoformat(), "consumption": value}
            for hour in pd.date_range("2020-01-04", periods=168, freq="h")
        ]


def test_gap_skips_partial_days_even_when_only_shared_week_spans_chunks():
    # Latest 35-day search starts on Jan 2. Jan 1–7 is the only complete week.
    other = readings("Mathura", days=36)
    noons = [24 * day + 12 for day in (7, 14, 21, 28, 35)]
    other.loc[noons[0], "consumption"] = float("nan")
    other = other.drop(index=noons[1:])
    hourly = pd.concat([readings("Bareilly", days=36), other])
    result = api_data.shared_city_week(hourly)
    for values in result.values():
        assert len(values) == 168
        assert values[0]["timestamp"] == "2020-01-01T00:00:00"
        assert values[-1]["timestamp"] == "2020-01-07T23:00:00"


def test_weekly_comparison_is_additive_and_unfiltered_only(monkeypatch):
    hourly = pd.concat([readings("Bareilly", days=16), readings("Mathura")], ignore_index=True)
    monkeypatch.setattr(api_data, "get_hourly", lambda: hourly)
    result = get_consumption_analytics("7D")
    assert result["city_week"]["Mathura"][-1]["timestamp"] == "2020-01-07T23:00:00"
    assert result["summary"]["end"] == "2020-01-16T23:00:00"
    assert result["points"] == get_consumption_analytics("7D", region="Bareilly")["points"]
    assert "city_week" not in get_consumption_analytics("7D", region="Bareilly")
    assert "city_week" not in get_consumption_analytics("7D", meter_id="Ba01")
    assert "city_week" not in get_consumption_analytics("30D")
    hourly = hourly.loc[hourly.hour != "2020-01-03 12:00"]
    assert get_consumption_analytics("7D")["city_week"] is None
