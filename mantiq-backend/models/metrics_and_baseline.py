"""
models/metrics_and_baseline.py
الأساس الموحّد لمؤشرات السلوك ونموذج Logistic Regression لمشروع مَنْطِق | Mantiq

- يحافظ على واجهة LogisticBaseline.predict(history, scenario) المتوافقة مع api.py.
- يثبّت عقد أعمدة pilot_data.csv (مع تطبيع تلقائي للأسماء البديلة والمقاييس).
- جاهز للتشغيل بعد انتهاء مريم من جمع data/pilot_data.csv.
"""

import os
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import brier_score_loss

TRAP_TYPES = ("confounder", "coincidence")
SCENARIO_TYPES = ("true_cause", "confounder", "coincidence")

# خريطة توحيد الأسماء المحتملة القادمة من تصدير الجلسات أو تجميع مريم
COLUMN_ALIASES = {
    "scenario_type": "type",
    "rt_sec": "reaction_time_sec",
    "response_time_sec": "reaction_time_sec",
    "participant_code": "user_id",
    "causal_claim": "claimed_causal_link",
}

PILOT_SCHEMA_COLUMNS = [
    "session_id",
    "user_id",
    "scenario_id",
    "phase",
    "lang",
    "type",
    "user_choice",
    "is_correct",
    "claimed_causal_link",
    "confidence",
    "reaction_time_sec",
    "causal_cue_strength",
    "difficulty",
    "is_distracted",
    "too_fast",
]


def normalize_pilot_dataframe(df: pd.DataFrame) -> pd.DataFrame:
    """توحيد أسماء الأعمدة والقيم المنطقية/الرقمية قبل أي حساب."""
    data = df.copy()
    rename_map = {src: dst for src, dst in COLUMN_ALIASES.items() if src in data.columns and dst not in data.columns}
    if rename_map:
        data = data.rename(columns=rename_map)

    if "type" in data.columns:
        data["type"] = data["type"].astype(str).str.strip().str.lower()

    for col in ("is_correct", "confidence", "reaction_time_sec", "causal_cue_strength", "difficulty"):
        if col in data.columns:
            data[col] = pd.to_numeric(data[col], errors="coerce")

    if "confidence" in data.columns and data["confidence"].notna().any():
        if data["confidence"].max() > 1.0:
            data["confidence"] = data["confidence"] / 100.0
        data["confidence"] = data["confidence"].clip(0.0, 1.0)

    for bool_col in ("claimed_causal_link", "is_distracted", "too_fast"):
        if bool_col in data.columns:
            s = data[bool_col]
            data[bool_col] = s.where(
                s.isna(),
                s.astype(str).str.strip().str.lower().isin({"true", "1", "yes", "causal", "1.0"}),
                )


    return data


def _extract_features(scenario_type: str, cue_strength: float, difficulty: float) -> List[float]:
    st = str(scenario_type or "").strip().lower()
    return [
        1.0 if st == "true_cause" else 0.0,
        1.0 if st == "confounder" else 0.0,
        1.0 if st == "coincidence" else 0.0,
        float(cue_strength if cue_strength is not None else 0.5),
        float(difficulty if difficulty is not None else 0.5),
    ]


class LogisticBaseline:
    """واجهة المقارنة اللحظية التي يستدعيها api.py."""

    def __init__(self, random_state: int = 42):
        self.random_state = random_state
        self.model: Optional[LogisticRegression] = None
        self.fallback_prob: Optional[float] = None

    def _fit_from_history(self, history: List[dict]) -> None:
        X, y = [], []
        for row in history:
            stype = row.get("type") or row.get("scenario_type") or ""
            cue = row.get("causal_cue_strength", 0.5)
            diff = row.get("difficulty", 0.5)
            claim = row.get("claimed_causal_link")
            if claim is None:
                continue
            X.append(_extract_features(stype, cue, diff))
            y.append(int(bool(claim)))

        if not y:
            self.model = None
            self.fallback_prob = 0.5
            return

        y_arr = np.array(y, dtype=int)
        unique_classes = np.unique(y_arr)
        if len(unique_classes) < 2:
            self.model = None
            self.fallback_prob = 0.9 if unique_classes[0] == 1 else 0.1
            return

        self.model = LogisticRegression(max_iter=1000, random_state=self.random_state)
        self.model.fit(np.array(X, dtype=float), y_arr)
        self.fallback_prob = None

    def predict(self, history: List[dict], scenario: dict) -> Tuple[int, float]:
        self._fit_from_history(history)
        x_cur = np.array(
            [
                _extract_features(
                    scenario.get("type", ""),
                    scenario.get("causal_cue_strength", 0.5),
                    scenario.get("difficulty", 0.5),
                )
            ],
            dtype=float,
        )

        if self.model is not None:
            prob_causal = float(self.model.predict_proba(x_cur)[0, 1])
        else:
            prob_causal = float(self.fallback_prob if self.fallback_prob is not None else 0.5)

        claims = scenario.get("options_causal_claim") or [False, False, False]
        causal_indices = [i for i, c in enumerate(claims) if c]
        non_causal_indices = [i for i, c in enumerate(claims) if not c]

        if prob_causal >= 0.5 and causal_indices:
            return int(causal_indices[0]), round(prob_causal, 4)
        if non_causal_indices:
            correct_idx = scenario.get("correct_option_index")
            pred_idx = correct_idx if correct_idx in non_causal_indices else non_causal_indices[0]
            return int(pred_idx), round(1.0 - prob_causal, 4)
        return 0, round(prob_causal, 4)


def compute_behavioral_metrics(df: pd.DataFrame) -> Dict:
    data = normalize_pilot_dataframe(df)

    overall_accuracy = float(data["is_correct"].mean()) if "is_correct" in data and len(data) else 0.0

    if "type" in data and "claimed_causal_link" in data:
        traps = data[data["type"].isin(TRAP_TYPES)]
        causal_illusion_score = float(traps["claimed_causal_link"].mean()) if len(traps) else 0.0
    else:
        causal_illusion_score = 0.0

    if {"confidence", "is_correct"}.issubset(data.columns):
        valid = data.dropna(subset=["confidence", "is_correct"])
        if len(valid):
            cal_error = float(np.abs(valid["confidence"] - valid["is_correct"]).mean())
            overconf = float((valid["confidence"] - valid["is_correct"]).mean())
            brier = float(brier_score_loss(valid["is_correct"].astype(int), valid["confidence"]))
        else:
            cal_error = overconf = brier = 0.0
    else:
        cal_error = overconf = brier = 0.0

    avg_rt = (
        float(data["reaction_time_sec"].mean())
        if "reaction_time_sec" in data and data["reaction_time_sec"].notna().any()
        else 0.0
    )

    rt_by_type, conf_by_type = {}, {}
    for stype in SCENARIO_TYPES:
        sub = data[data["type"] == stype] if "type" in data else pd.DataFrame()
        rt_by_type[stype] = (
            round(float(sub["reaction_time_sec"].mean()), 2)
            if len(sub) and "reaction_time_sec" in sub and sub["reaction_time_sec"].notna().any()
            else 0.0
        )
        conf_by_type[stype] = (
            round(float(sub["confidence"].mean()), 2)
            if len(sub) and "confidence" in sub and sub["confidence"].notna().any()
            else 0.0
        )

    return {
        "overall_accuracy": round(overall_accuracy, 4),
        "causal_illusion_score": round(causal_illusion_score, 4),
        "calibration_error": round(cal_error, 4),
        "overconfidence_index": round(overconf, 4),
        "brier_score": round(brier, 4),
        "avg_rt_overall": round(avg_rt, 2),
        "rt_by_type": rt_by_type,
        "conf_by_type": conf_by_type,
    }


def run_pilot_analysis(csv_path: str = "data/pilot_data.csv") -> Dict:
    path = Path(csv_path)
    if not path.exists():
        raise FileNotFoundError(f"ملف البيانات غير موجود بعد: {path}")
    raw_df = pd.read_csv(path)
    df = normalize_pilot_dataframe(raw_df)
    return {
        "total_rows": int(len(df)),
        "total_users": int(df["user_id"].nunique()) if "user_id" in df.columns else 0,
        "present_schema_columns": [c for c in PILOT_SCHEMA_COLUMNS if c in df.columns],
        "overall_metrics": compute_behavioral_metrics(df),
    }


if __name__ == "__main__":
    default_pilot = Path(
    os.environ.get(
        "PILOT_DATA_PATH",
        str(Path(__file__).resolve().parent.parent / "data" / "pilot_data.csv"),
    )
)    
    print(run_pilot_analysis(str(default_pilot)))