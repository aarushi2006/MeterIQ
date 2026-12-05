import pandas as pd

from ml.features.calendar_features import add_calendar_features
from ml.features.feature_engineering import build_features
from ml.features.weather_proxy import add_weather_proxy_features
from ml.forecasting.pipeline import FORECAST_FEATURES, run_forecasting_pipeline


def test_current_reading_cannot_change_its_own_forecast_inputs(clean_timeseries_df):
    target_row = clean_timeseries_df.index[-1]
    changed = clean_timeseries_df.copy()
    changed.loc[target_row, "consumption"] += 0.3

    original_features = add_weather_proxy_features(add_calendar_features(build_features(clean_timeseries_df.copy())))
    changed_features = add_weather_proxy_features(add_calendar_features(build_features(changed)))
    assert original_features.loc[target_row, "consumption"] != changed_features.loc[target_row, "consumption"]
    pd.testing.assert_series_equal(
        original_features.loc[target_row, FORECAST_FEATURES],
        changed_features.loc[target_row, FORECAST_FEATURES],
    )


def test_pooled_training_ends_before_the_first_meters_holdout(tmp_path):
    def meter_rows(meter_id, start):
        return pd.DataFrame(
            {
                "meter_id": meter_id,
                "timestamp": pd.date_range(start, periods=10, freq="D"),
                "consumption": [float(day) for day in range(1, 11)],
                "lag_1w": 1.0,
            }
        )

    source = tmp_path / "features.parquet"
    frame = pd.concat(
        [meter_rows("early", "2020-01-01"), meter_rows("late", "2020-01-06")],
        ignore_index=True,
    )
    frame.to_parquet(source, index=False)

    report = run_forecasting_pipeline(features_path=str(source), test_days=2, output_dir=tmp_path)
    predictions = pd.read_parquet(tmp_path / "forecast_predictions.parquet")

    assert report["n_train_rows"] == 11
    assert predictions.groupby("meter_id").size().to_dict() == {"early": 2, "late": 2}
