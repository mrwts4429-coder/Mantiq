"""Simplified, DDM-inspired heuristic model (Mantiq, Task 5).

This is not a classical Drift Diffusion Model: there is no noisy evidence
accumulation and no statistical parameter fitting. The hesitation,
conflict and decision-style cutoffs are design choices.

Input columns: scenario_type, reaction_time_sec,
confidence (0 to 1), is_correct (0 or 1).
Optional column: is_distracted (bool or 0/1).
One participant per fit().
"""

import numpy as np
import pandas as pd


class SimplifiedDDM:
    TYPES = ["true_cause", "confounder", "coincidence"]
    MIN_RT, MAX_RT, MIN_TRIALS, MIN_V = 0.3, 90.0, 1, 0.05

    def __init__(self):
        self.params = None

    @staticmethod
    def _upper_outlier_fence(series: pd.Series) -> float:
        """Compute a robust upper fence using IQR with a safe floor."""
        clean = series.dropna()
        if len(clean) < 4:
            return float("inf")
        q1 = float(np.percentile(clean, 25))
        q3 = float(np.percentile(clean, 75))
        iqr = q3 - q1
        # لو أغلب الأوقات متقاربة جدًا، ندي هامش أمان عشان ما نستبعدش تفكير طبيعي
        fence = q3 + 1.5 * iqr
        return max(fence, q3 * 1.8, 15.0)

    def fit(self, df: pd.DataFrame) -> dict:
        """Estimate t0, a and the drift rate of each scenario type."""
        cols = ["scenario_type", "reaction_time_sec", "confidence", "is_correct"]
        missing = [c for c in cols if c not in df.columns]
        if missing:
            raise ValueError(f"Missing columns: {missing}")

        data = df[cols].copy()
        data["scenario_type"] = (
            data["scenario_type"].astype(str).str.strip().str.lower()
        )
        for c in cols[1:]:
            data[c] = pd.to_numeric(data[c], errors="coerce").astype(float)

        if "is_distracted" in df.columns:
            distracted_flag = (
                pd.to_numeric(df["is_distracted"], errors="coerce")
                .fillna(0)
                .astype(bool)
            )
        else:
            distracted_flag = pd.Series(False, index=df.index)

        data["_distracted"] = distracted_flag

        valid = (
            data["scenario_type"].isin(self.TYPES)
            & np.isfinite(data["reaction_time_sec"])
            & (data["reaction_time_sec"] >= self.MIN_RT)
            & (data["reaction_time_sec"] <= self.MAX_RT)
        )
        data = data[valid].copy()
        data.loc[~data["confidence"].between(0, 1), "confidence"] = np.nan
        data.loc[~data["is_correct"].isin([0, 1]), "is_correct"] = np.nan

        if data["confidence"].count() == 0 or data["is_correct"].count() == 0:
            raise ValueError("No usable data")

        # استبعاد القيم الشاذة زمنيًا أو المحاولات المعلّمة كمشتتة من حسابات الزمن
        upper_fence = self._upper_outlier_fence(
            data.loc[~data["_distracted"], "reaction_time_sec"]
        )
        reliable_rt = data[
            (~data["_distracted"]) & (data["reaction_time_sec"] <= upper_fence)
        ]

        # لو الفلترة كانت شديدة جدًا وما سابتش بيانات زمنية كافية، نرجع لبيانات الزمن الصالحة
        rt_source = reliable_rt if len(reliable_rt) >= 2 else data
        outliers_dropped = max(
            0,
            int(
                len(data)
                - len(rt_source)
                - int(data["_distracted"].sum())
            ),
        )
        distracted_dropped = int(data["_distracted"].sum())

        t0 = 0.75 * float(rt_source["reaction_time_sec"].min())
        rt_source = rt_source.copy()
        rt_source["dt"] = np.maximum(rt_source["reaction_time_sec"] - t0, 0.0)

        mean_acc = float(data["is_correct"].mean())
        a = float(
            np.clip(
                rt_source["dt"].mean() / 3.0 * (0.5 + mean_acc),
                0.5,
                2.5,
            )
        )

        def drift(rows: pd.DataFrame) -> float:
            mean_conf = rows["confidence"].mean()
            mean_dt = rows["dt"].mean()
            if not np.isfinite(mean_conf) or not np.isfinite(mean_dt):
                return self.MIN_V
            return float(mean_conf) / (float(mean_dt) + 0.1)

        v, fallback, floored = {}, {}, {}
        for name in self.TYPES:
            rows = rt_source[rt_source["scenario_type"] == name]
            use_fallback = bool(rows["confidence"].count() < self.MIN_TRIALS)
            fallback[name] = use_fallback
            source_rows = rt_source if use_fallback else rows
            raw = drift(source_rows)
            is_floored = bool((not np.isfinite(raw)) or (raw < self.MIN_V))
            floored[name] = is_floored
            v[name] = float(max(raw if np.isfinite(raw) else self.MIN_V, self.MIN_V))

        self.mean_rt = float(rt_source["reaction_time_sec"].mean())
        self.type_dt = {}
        for name in self.TYPES:
            if fallback[name]:
                self.type_dt[name] = None
            else:
                val = rt_source.loc[rt_source["scenario_type"] == name, "dt"].mean()
                self.type_dt[name] = float(val) if np.isfinite(val) else None

        self.params = {
            "t0": float(t0),
            "a": float(a),
            "v": v,
            "used_fallback": fallback,
            "v_floored": floored,
            "rows_used": int(len(data)),
            "rows_dropped": int(len(df) - len(data)),
            "outliers_dropped": outliers_dropped,
            "distracted_dropped": distracted_dropped,
        }
        return self.params

    def predict_hesitation(self, scenario: dict) -> dict:
        """Predict the response time and hesitation for a scenario type."""
        if self.params is None:
            raise RuntimeError("Call fit() first")
        name = str(scenario.get("scenario_type", "")).strip().lower()
        if name not in self.TYPES:
            raise ValueError(f"Unknown scenario_type: {name!r}")

        p = self.params
        expected_rt = float(p["t0"]) + float(p["a"]) / (2.0 * float(p["v"][name]))

        denom_rt = self.mean_rt if self.mean_rt and self.mean_rt > 0 else 1.0
        ratio = expected_rt / denom_rt
        level = "منخفض" if ratio < 0.9 else "متوسط" if ratio <= 1.2 else "مرتفع"

        base, current = self.type_dt["true_cause"], self.type_dt[name]
        conflict = (
            None
            if base is None or current is None or base == 0
            else bool((current / base) > 1.2)
        )

        return {
            "expected_rt": round(expected_rt, 2),
            "hesitation_level": level,
            "conflict_detected": conflict,
        }

    def get_ddm_profile(self) -> dict:
        """Summarise caution, speed and decision style for the dashboard."""
        if self.params is None:
            raise RuntimeError("Call fit() first")
        p = self.params

        caution = float(np.clip((float(p["a"]) - 0.5) / 2.0 * 100.0, 0.0, 100.0))

        values = [float(p["v"][n]) for n in self.TYPES if not p["used_fallback"][n]]
        values = values or [float(val) for val in p["v"].values()]
        v_mean = sum(values) / len(values)
        speed = float(np.clip(100.0 * v_mean / (v_mean + 0.25), 0.0, 100.0))

        base, conf = self.type_dt["true_cause"], self.type_dt["confounder"]
        if base is not None and conf is not None and base > 0:
            ratio = round(float(conf / base), 2)
        else:
            ratio = 1.0

        if ratio >= 1.5:
            style = "متردد تحت الغموض"
        elif caution >= 60.0 and speed < 50.0:
            style = "متأني وحذر"
        elif caution < 40.0 and speed >= 50.0:
            style = "سريع وحدسي"
        else:
            style = "متوازن"

        return {
            "caution_score": round(caution, 1),
            "processing_speed": round(speed, 1),
            "hesitation_spike_ratio": ratio,
            "decision_style": style,
        }


if __name__ == "__main__":
    demo = pd.DataFrame({
        "scenario_type": [
            "true_cause",
            "true_cause",
            "confounder",
            "confounder",
            "coincidence",
            "coincidence",
        ]
        * 3,
        "reaction_time_sec": [2, 4, 6, 8, 4, 6] * 3,
        "confidence": [0.9, 0.8, 0.5, 0.5, 0.6, 0.8] * 3,
        "is_correct": [1, 1, 0, 1, 1, 0] * 3,
    })
    model = SimplifiedDDM()
    model.fit(demo)
    for scenario_type in model.TYPES:
        print(
            scenario_type,
            model.predict_hesitation({"scenario_type": scenario_type}),
        )
    print(model.get_ddm_profile())
    print("params:", model.params)