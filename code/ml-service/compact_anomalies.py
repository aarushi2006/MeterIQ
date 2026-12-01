import os
import pyarrow as pa
import pyarrow.compute as pc
import pyarrow.dataset as ds
import pyarrow.parquet as pq

SOURCE = "data/output/anomaly/anomaly_observations.parquet"
OUTPUT = "data/output/anomaly/observations_by_meter"

COLUMNS = [
    "timestamp",
    "meter_id",
    "region",
    "risk_level",
    "combined_severity",
    "consumption",
    "reasons",
    "deviation_z",
    "pct_change_prev",
    "deviation_from_same_hour_last_week",
    "baseline_severity",
    "isolation_forest_severity",
]

EXPECTED_ROWS = 1_991_994
BATCH_SIZE = 25_000

if not os.path.isfile(SOURCE):
    raise FileNotFoundError(SOURCE)

if os.path.exists(OUTPUT):
    raise FileExistsError(
        f"{OUTPUT} already exists. Nothing was overwritten."
    )

parquet = pq.ParquetFile(SOURCE)
available = set(parquet.schema.names)

missing = set(COLUMNS) - available
if missing:
    raise ValueError(f"Missing required columns: {sorted(missing)}")

os.makedirs(OUTPUT)

risk_values = pa.array(["REVIEW", "HIGH_RISK"])
total_written = 0

try:
    for batch_number, batch in enumerate(
        parquet.iter_batches(
            columns=COLUMNS,
            batch_size=BATCH_SIZE,
        )
    ):
        risk_index = batch.schema.get_field_index("risk_level")
        mask = pc.is_in(
            batch.column(risk_index),
            value_set=risk_values,
        )
        flagged = batch.filter(mask)

        if flagged.num_rows == 0:
            continue

        ds.write_dataset(
            flagged,
            base_dir=OUTPUT,
            format="parquet",
            partitioning=["meter_id"],
            partitioning_flavor="hive",
            file_options=ds.ParquetFileFormat().make_write_options(
                compression="zstd"
            ),
            basename_template=f"batch-{batch_number}-{{i}}.parquet",
            existing_data_behavior="overwrite_or_ignore",
            max_rows_per_file=100_000,
            max_rows_per_group=25_000,
            use_threads=False,
        )

        total_written += flagged.num_rows

        print(
            f"Processed batch {batch_number + 1}: "
            f"{total_written:,} flagged observations"
        )

    if total_written != EXPECTED_ROWS:
        raise RuntimeError(
            f"Expected {EXPECTED_ROWS:,} rows, wrote {total_written:,}"
        )

    dataset = ds.dataset(
        OUTPUT,
        format="parquet",
        partitioning="hive",
    )

    verified_rows = dataset.count_rows()

    if verified_rows != EXPECTED_ROWS:
        raise RuntimeError(
            f"Verification failed: found {verified_rows:,} rows"
        )

    print("\nSUCCESS")
    print("Original file: unchanged")
    print(f"Flagged rows written: {total_written:,}")
    print(f"Rows verified: {verified_rows:,}")
    print(f"Output directory: {OUTPUT}")

except Exception:
    print("\nERROR: Dataset creation or verification failed.")
    print("The original source file has not been modified.")
    print(f"Partial output, if any, is at: {OUTPUT}")
    raise
