"""
UC1 evaluation (Part 9). There are no ground-truth theft labels, so this
module deliberately does NOT compute precision/recall/F1/accuracy for
"theft detection" - doing so would require labels that don't exist.
Instead it reports what can be honestly measured: score distribution,
temporal/per-meter distribution, threshold sensitivity, and a qualitative
spot-check structure.
"""

import pandas as pd
import numpy as np

from ..logging_config import get_logger
from ..anomaly.scoring import RISK_NORMAL, RISK_REVIEW, RISK_HIGH

logger = get_logger("anomaly.evaluation")


def evaluate_anomaly_counts(scored_df):
    counts = scored_df['risk_level'].value_counts().to_dict()
    total = len(scored_df)
    return {
        'total_observations': total,
        'normal_count': counts.get(RISK_NORMAL, 0),
        'review_count': counts.get(RISK_REVIEW, 0),
        'high_risk_count': counts.get(RISK_HIGH, 0),
        'review_rate': round(counts.get(RISK_REVIEW, 0) / total, 4) if total else 0.0,
        'high_risk_rate': round(counts.get(RISK_HIGH, 0) / total, 4) if total else 0.0,
    }


def evaluate_score_distribution(scored_df):
    s = scored_df['combined_severity']
    return {
        'mean': round(float(s.mean()), 3),
        'std': round(float(s.std()), 3),
        'p50': round(float(s.quantile(0.50)), 3),
        'p90': round(float(s.quantile(0.90)), 3),
        'p95': round(float(s.quantile(0.95)), 3),
        'p99': round(float(s.quantile(0.99)), 3),
        'max': round(float(s.max()), 3),
    }


def evaluate_temporal_distribution(scored_df):
    """Are flagged observations concentrated in particular hours/days, or spread out?"""
    flagged = scored_df[scored_df['risk_level'] != RISK_NORMAL]
    if len(flagged) == 0:
        return {'by_hour': {}, 'by_day_of_week': {}}
    by_hour = flagged['hour'].value_counts().sort_index().to_dict() if 'hour' in flagged.columns else {}
    by_dow = flagged['day_of_week'].value_counts().sort_index().to_dict() if 'day_of_week' in flagged.columns else {}
    return {'by_hour': by_hour, 'by_day_of_week': by_dow}


def evaluate_per_meter_distribution(meter_summary_df):
    """How concentrated is anomaly-flagging across the fleet, vs. spread evenly?"""
    rates = meter_summary_df['anomaly_rate']
    return {
        'meters_evaluated': len(meter_summary_df),
        'anomaly_rate_mean': round(float(rates.mean()), 4),
        'anomaly_rate_std': round(float(rates.std()), 4),
        'anomaly_rate_min': round(float(rates.min()), 4),
        'anomaly_rate_max': round(float(rates.max()), 4),
        'meters_with_zero_flags': int((meter_summary_df['anomaly_count'] == 0).sum()),
    }


def evaluate_threshold_sensitivity(scored_df, review_thresholds=(30, 35, 40, 45, 50), high_thresholds=(60, 65, 70, 75, 80)):
    """
    How much does the resulting REVIEW/HIGH_RISK rate change if the
    severity cutoffs were set differently? A detector that's wildly
    sensitive to a +-5 point threshold change is less trustworthy as a
    screening tool than one that degrades gracefully.
    """
    total = len(scored_df)
    severity = scored_df['combined_severity']
    rows = []
    for review_t in review_thresholds:
        for high_t in high_thresholds:
            if high_t <= review_t:
                continue
            review_count = int(((severity >= review_t) & (severity < high_t)).sum())
            high_count = int((severity >= high_t).sum())
            rows.append({
                'review_threshold': review_t,
                'high_threshold': high_t,
                'review_rate': round(review_count / total, 4) if total else 0.0,
                'high_risk_rate': round(high_count / total, 4) if total else 0.0,
            })
    return rows


def qualitative_spot_check(scored_df, n=10, random_state=None):
    """
    Returns the top-N highest-severity observations with their reasons,
    for a human to manually eyeball and sanity-check (Part 9's "manual
    sanity check on a small number of meters"). This function does NOT
    judge whether they're "correct" - there's no ground truth to judge
    against - it just surfaces them for a human to read.
    """
    cols = [c for c in ['meter_id', 'region', 'timestamp', 'consumption', 'combined_severity',
                         'risk_level', 'data_quality_flag', 'reasons'] if c in scored_df.columns]
    top = scored_df.nlargest(n, 'combined_severity')[cols]
    return top.to_dict(orient='records')


def run_full_evaluation(scored_df, meter_summary_df):
    return {
        'anomaly_counts': evaluate_anomaly_counts(scored_df),
        'score_distribution': evaluate_score_distribution(scored_df),
        'temporal_distribution': evaluate_temporal_distribution(scored_df),
        'per_meter_distribution': evaluate_per_meter_distribution(meter_summary_df),
        'threshold_sensitivity': evaluate_threshold_sensitivity(scored_df),
        'qualitative_spot_check_top10': qualitative_spot_check(scored_df, n=10),
    }
