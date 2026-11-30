import json
from datetime import datetime, timedelta, timezone
from pathlib import Path
import joblib
import numpy as np
import pandas as pd
from sklearn.dummy import DummyClassifier, DummyRegressor
from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression, Ridge
from sklearn.metrics import (
    f1_score,
    mean_absolute_error,
    precision_score,
    r2_score,
    recall_score,
    roc_auc_score,
    root_mean_squared_error,
)
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from xgboost import XGBClassifier, XGBRegressor

FEATURE_COLUMNS = [
    "hour_of_day",
    "day_of_week",
    "is_weekend",
    "acuity_encoded",
    "admission_type_encoded",
    "destination_encoded",
    "ward_type_encoded",
    "billing_pending_count",
    "pharmacy_pending_count",
    "nursing_pending_count",
    "transport_pending_count",
    "transport_available_escorts",
    "hist_billing_avg_min",
    "hist_pharmacy_avg_min",
    "hist_nursing_avg_min",
    "hist_transport_avg_min",
]


def generate_synthetic_dataset(n_samples: int = 1800, seed: int = 42) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    start_dt = datetime(2026, 1, 1, 6, 0, tzinfo=timezone.utc)
    timestamps = [start_dt + timedelta(hours=int(i * 2.5 + rng.integers(0, 2))) for i in range(n_samples)]

    rows = []
    for ts in timestamps:
        hour = ts.hour
        dow = ts.weekday()
        is_weekend = 1 if dow >= 5 else 0
        acuity = int(rng.choice([0, 1, 2, 3], p=[0.25, 0.40, 0.25, 0.10]))
        adm_type = int(rng.choice([0, 1, 2, 3], p=[0.35, 0.20, 0.10, 0.35]))
        dest = int(rng.choice([0, 1, 2, 3, 4], p=[0.60, 0.15, 0.12, 0.08, 0.05]))
        ward_type = int(rng.choice([0, 1, 2, 3], p=[0.45, 0.25, 0.15, 0.15]))

        peak_factor = 1.4 if 10 <= hour <= 16 else 0.9
        b_pend = int(rng.poisson(4.5 * peak_factor))
        p_pend = int(rng.poisson(5.0 * peak_factor))
        n_pend = int(rng.poisson(4.0 * peak_factor))
        t_pend = int(rng.poisson(3.5 * peak_factor))
        escorts = int(rng.integers(1, 6)) if not is_weekend else int(rng.integers(1, 4))

        hist_b = float(np.clip(rng.normal(38, 7), 18, 75))
        hist_p = float(np.clip(rng.normal(42, 8), 20, 80))
        hist_n = float(np.clip(rng.normal(34, 6), 15, 65))
        hist_t = float(np.clip(rng.normal(28, 6), 12, 60))

        # Simulated true department clearance durations (parallel + operational friction)
        b_time = hist_b + b_pend * 4.2 + dest * 7.5 + rng.normal(0, 8)
        p_time = hist_p + p_pend * 4.5 + acuity * 6.0 + rng.normal(0, 8)
        n_time = hist_n + n_pend * 3.8 + ward_type * 5.5 + rng.normal(0, 7)
        t_time = hist_t + (t_pend / max(escorts, 1)) * 12.0 + is_weekend * 10.0 + rng.normal(0, 7)

        dept_times = {
            "BILLING": max(10.0, b_time),
            "PHARMACY": max(10.0, p_time),
            "NURSING": max(10.0, n_time),
            "TRANSPORT": max(10.0, t_time),
        }
        bottleneck_dept = max(dept_times, key=dept_times.get)
        total_minutes = round(float(max(dept_times.values()) + rng.uniform(3.0, 10.0)), 1)
        is_delayed = 1 if total_minutes > 90.0 else 0

        rows.append(
            {
                "event_timestamp": ts.isoformat(),
                "hour_of_day": hour,
                "day_of_week": dow,
                "is_weekend": is_weekend,
                "acuity_encoded": acuity,
                "admission_type_encoded": adm_type,
                "destination_encoded": dest,
                "ward_type_encoded": ward_type,
                "billing_pending_count": b_pend,
                "pharmacy_pending_count": p_pend,
                "nursing_pending_count": n_pend,
                "transport_pending_count": t_pend,
                "transport_available_escorts": escorts,
                "hist_billing_avg_min": round(hist_b, 2),
                "hist_pharmacy_avg_min": round(hist_p, 2),
                "hist_nursing_avg_min": round(hist_n, 2),
                "hist_transport_avg_min": round(hist_t, 2),
                "total_clearance_minutes": total_minutes,
                "is_delayed": is_delayed,
                "bottleneck_department": bottleneck_dept,
            }
        )

    df = pd.DataFrame(rows)
    return validate_and_clean_dataset(df)


def validate_and_clean_dataset(df: pd.DataFrame) -> pd.DataFrame:
    required = FEATURE_COLUMNS + ["event_timestamp", "total_clearance_minutes", "is_delayed"]
    missing = [c for c in required if c not in df.columns]
    if missing:
        raise ValueError(f"Dataset missing required columns: {missing}")

    cleaned = df.dropna(subset=required).copy()
    cleaned["event_timestamp"] = pd.to_datetime(cleaned["event_timestamp"], utc=True)
    cleaned = cleaned.sort_values("event_timestamp").reset_index(drop=True)
    cleaned = cleaned[cleaned["total_clearance_minutes"] > 0]
    for col in FEATURE_COLUMNS:
        cleaned[col] = pd.to_numeric(cleaned[col], errors="coerce")
    cleaned = cleaned.dropna(subset=FEATURE_COLUMNS).reset_index(drop=True)
    return cleaned


def train_and_evaluate(ml_root: Path | None = None) -> dict:
    if ml_root is None:
        ml_root = Path(__file__).resolve().parent.parent

    datasets_dir = ml_root / "datasets"
    models_dir = ml_root / "models"
    eval_dir = ml_root / "evaluation"
    datasets_dir.mkdir(parents=True, exist_ok=True)
    models_dir.mkdir(parents=True, exist_ok=True)
    eval_dir.mkdir(parents=True, exist_ok=True)

    dataset_path = datasets_dir / "discharge_events_synthetic.csv"
    df = generate_synthetic_dataset()
    df.to_csv(dataset_path, index=False)

    # Time-aware chronological split (80% train, 20% test) to prevent leakage
    split_idx = int(len(df) * 0.8)
    train_df = df.iloc[:split_idx]
    test_df = df.iloc[split_idx:]

    X_train = train_df[FEATURE_COLUMNS]
    X_test = test_df[FEATURE_COLUMNS]
    y_train_cls = train_df["is_delayed"]
    y_test_cls = test_df["is_delayed"]
    y_train_reg = train_df["total_clearance_minutes"]
    y_test_reg = test_df["total_clearance_minutes"]

    # 1. Classification comparison (Delay Risk) with preprocessing pipelines
    clf_candidates = {
        "dummy_majority_baseline": Pipeline([
            ("imputer", SimpleImputer(strategy="median")),
            ("clf", DummyClassifier(strategy="most_frequent")),
        ]),
        "logistic_baseline": Pipeline([
            ("imputer", SimpleImputer(strategy="median")),
            ("scaler", StandardScaler()),
            ("clf", LogisticRegression(max_iter=1000)),
        ]),
        "random_forest_clf": Pipeline([
            ("imputer", SimpleImputer(strategy="median")),
            ("clf", RandomForestClassifier(n_estimators=150, max_depth=8, random_state=42)),
        ]),
        "xgboost_clf": Pipeline([
            ("imputer", SimpleImputer(strategy="median")),
            ("clf", XGBClassifier(
                n_estimators=160, max_depth=4, learning_rate=0.06, subsample=0.85, random_state=42, eval_metric="logloss"
            )),
        ]),
    }

    cls_results = {}
    best_cls_name = None
    best_cls_auc = -1.0
    best_cls_model = None

    for name, model in clf_candidates.items():
        model.fit(X_train, y_train_cls)
        probs = model.predict_proba(X_test)[:, 1]
        preds = (probs >= 0.5).astype(int)
        metrics = {
            "roc_auc": round(float(roc_auc_score(y_test_cls, probs)), 4),
            "f1": round(float(f1_score(y_test_cls, preds, zero_division=0)), 4),
            "precision": round(float(precision_score(y_test_cls, preds, zero_division=0)), 4),
            "recall": round(float(recall_score(y_test_cls, preds, zero_division=0)), 4),
        }
        cls_results[name] = metrics
        if metrics["roc_auc"] > best_cls_auc:
            best_cls_auc = metrics["roc_auc"]
            best_cls_name = name
            best_cls_model = model

    # 2. Regression comparison (Clearance Completion Time in Minutes)
    reg_candidates = {
        "dummy_mean_baseline": Pipeline([
            ("imputer", SimpleImputer(strategy="median")),
            ("reg", DummyRegressor(strategy="mean")),
        ]),
        "ridge_baseline": Pipeline([
            ("imputer", SimpleImputer(strategy="median")),
            ("scaler", StandardScaler()),
            ("reg", Ridge(alpha=1.0)),
        ]),
        "random_forest_reg": Pipeline([
            ("imputer", SimpleImputer(strategy="median")),
            ("reg", RandomForestRegressor(n_estimators=150, max_depth=10, random_state=42)),
        ]),
        "xgboost_reg": Pipeline([
            ("imputer", SimpleImputer(strategy="median")),
            ("reg", XGBRegressor(
                n_estimators=160, max_depth=4, learning_rate=0.06, subsample=0.85, random_state=42
            )),
        ]),
    }

    reg_results = {}
    best_reg_name = None
    best_reg_mae = float("inf")
    best_reg_model = None

    for name, model in reg_candidates.items():
        model.fit(X_train, y_train_reg)
        preds = model.predict(X_test)
        metrics = {
            "mae": round(float(mean_absolute_error(y_test_reg, preds)), 3),
            "rmse": round(float(root_mean_squared_error(y_test_reg, preds)), 3),
            "r2": round(float(r2_score(y_test_reg, preds)), 4),
        }
        reg_results[name] = metrics
        if metrics["mae"] < best_reg_mae:
            best_reg_mae = metrics["mae"]
            best_reg_name = name
            best_reg_model = model

    version = datetime.now(timezone.utc).strftime("v1.%Y%m%d.%H%M")
    cls_path = models_dir / "delay_risk_classifier.joblib"
    reg_path = models_dir / "clearance_time_regressor.joblib"
    joblib.dump(best_cls_model, cls_path)
    joblib.dump(best_reg_model, reg_path)

    summary = {
        "version": version,
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "dataset_rows": len(df),
        "train_rows": len(train_df),
        "test_rows": len(test_df),
        "split_strategy": "chronological_80_20",
        "feature_names": FEATURE_COLUMNS,
        "classification": {
            "selected_model": best_cls_name,
            "artifact_path": str(cls_path),
            "candidates": cls_results,
        },
        "regression": {
            "selected_model": best_reg_name,
            "artifact_path": str(reg_path),
            "candidates": reg_results,
        },
    }

    with open(eval_dir / "metrics.json", "w", encoding="utf-8") as fh:
        json.dump(summary, fh, indent=2)

    report_lines = [
        "# DischargeFlow AI — Model Evaluation Report",
        "",
        f"- **Model Version:** `{version}`",
        f"- **Trained At (UTC):** `{summary['trained_at']}`",
        f"- **Dataset Rows:** `{summary['dataset_rows']}` (`{summary['train_rows']}` train / `{summary['test_rows']}` test)",
        f"- **Split Strategy:** `{summary['split_strategy']}` (chronological split prevents data leakage)",
        "",
        "## Classification Models (Delay Risk > 90 min SLA)",
        "| Model | ROC-AUC | F1 | Precision | Recall |",
        "|---|---:|---:|---:|---:|",
    ]
    for m_name, m_vals in cls_results.items():
        tag = " **(Selected)**" if m_name == best_cls_name else ""
        report_lines.append(
            f"| {m_name}{tag} | {m_vals['roc_auc']} | {m_vals['f1']} | {m_vals['precision']} | {m_vals['recall']} |"
        )
    report_lines.extend([
        "",
        "## Regression Models (Estimated Clearance Minutes)",
        "| Model | MAE (min) | RMSE (min) | R2 |",
        "|---|---:|---:|---:|",
    ])
    for m_name, m_vals in reg_results.items():
        tag = " **(Selected)**" if m_name == best_reg_name else ""
        report_lines.append(f"| {m_name}{tag} | {m_vals['mae']} | {m_vals['rmse']} | {m_vals['r2']} |")
    report_lines.append("")
    report_lines.append("> Note: All predictions are operational estimates only and never authorize medical discharge.")

    with open(eval_dir / "evaluation_report.md", "w", encoding="utf-8") as fh:
        fh.write("\n".join(report_lines))

    return summary


if __name__ == "__main__":
    result = train_and_evaluate()
    print(json.dumps(result, indent=2))
