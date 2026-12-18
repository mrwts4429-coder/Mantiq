"""
خادم FastAPI ثنائي اللغة لمشروع مَنْطِق | Mantiq

- السيناريوهات تُحمَّل من data/scenarios_ar.json و data/scenarios.json (24 موقف: 12 معايرة + 12 تحدٍّ).
- لا يُرسل للمتصفح أي شيء يكشف الإجابة (الإجابة الصحيحة / النوع / الشرح).
- ترتيب المواقف والخيارات يُخلط لكل جلسة لتفادي تحيّز الموضع.
- نموذج التنبؤ المعرفي: models.bayesian_model.BayesianCognitiveModel (نموذج الفريق، نسخة لكل جلسة).
- نموذج Logistic Regression (اختياري): يُحاول تحميله من models.metrics_and_baseline أو logistic_model.
"""

import os
import random
import uuid
from typing import Dict

import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from pydantic import BaseModel, Field

from models.bayesian_model import BayesianCognitiveModel
from data_logger import (
    create_trial_record,
    load_bilingual_scenario_lookups,
    records_to_dataframe,
    save_session_csv,
)
from ddm_model import SimplifiedDDM

LogisticBaseline = None
for _mod_name in ("models.metrics_and_baseline", "logistic_model"):
    try:
        _mod = __import__(_mod_name, fromlist=["LogisticBaseline"])
        LogisticBaseline = getattr(_mod, "LogisticBaseline", None)
        if LogisticBaseline is not None:
            break
    except ModuleNotFoundError:
        continue

app = FastAPI(title="Mantiq Full API", version="3.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
TYPES = ("true_cause", "confounder", "coincidence")
PHASE_TO_API = {"calibration": "calibration", "prediction": "challenge"}

# ---- إعدادات تقليص المواقف المتوازن وضبط الزمن ----
CALIBRATION_PER_TYPE = 3          # 3 مواقف من كل نوع = 9 مواقف في الجولة الأولى (متوازنة تماماً)
CHALLENGE_PER_TYPE = 2            # 2 موقف من كل نوع = 6 مواقف في الجولة الثانية (متوازنة تماماً)
DEFAULT_SECONDS_PER_WORD = 0.25   # تقدير احتياطي لأثر طول النص لو العينة صغيرة
MIN_ADJUSTED_RT = 0.5
TOO_FAST_WORDS_PER_SEC = 8.0      # أسرع من كده = ضغط عشوائي مش قراءة

# ----------------------------------------------------------------------------
# تحميل السيناريوهات من الملفات + التحقق من تطابق النسختين
# ----------------------------------------------------------------------------
LOOKUPS = load_bilingual_scenario_lookups(
    ar_path=os.path.join(BASE_DIR, "data", "scenarios_ar.json"),
    en_path=os.path.join(BASE_DIR, "data", "scenarios.json"),
)
AR, EN = LOOKUPS["ar"], LOOKUPS["en"]


def _validate_scenarios() -> Dict[str, list]:
    if not AR or not EN:
        raise RuntimeError("data/scenarios_ar.json / data/scenarios.json not found or empty")
    if set(AR) != set(EN):
        raise RuntimeError("Arabic and English scenario ids differ")
    by_phase = {"calibration": [], "challenge": []}
    for sid in sorted(AR):
        a, e = AR[sid], EN[sid]
        for key in ("type", "phase", "correct_option_index", "options_causal_claim"):
            if a.get(key) != e.get(key):
                raise RuntimeError(f"Scenario {sid}: '{key}' differs between languages")
        n = len(a["options"])
        if n != len(e["options"]) or not 0 <= a["correct_option_index"] < n:
            raise RuntimeError(f"Scenario {sid}: bad options / correct index")
        if a["type"] not in TYPES or a["phase"] not in PHASE_TO_API:
            raise RuntimeError(f"Scenario {sid}: unknown type or phase")
        by_phase[PHASE_TO_API[a["phase"]]].append(sid)
    return by_phase


IDS_BY_PHASE = _validate_scenarios()
SESSIONS: Dict[str, dict] = {}


def _select_balanced_scenarios(ids: list, per_type: int, rng: random.Random) -> list:
    """اختيار عدد متساوٍ من كل نوع (true_cause / confounder / coincidence) بدلاً من القص العشوائي."""
    chosen = []
    for stype in TYPES:
        type_ids = [sid for sid in ids if AR[sid]["type"] == stype]
        rng.shuffle(type_ids)
        chosen.extend(type_ids[:per_type])
    rng.shuffle(chosen)
    return chosen


def _public_scenario(sid: int, perm: list) -> dict:
    """نسخة آمنة للمتصفح: بدون النوع/الإجابة الصحيحة/الشرح/الأعلام السببية."""
    a, e = AR[sid], EN[sid]
    return {
        "id": sid,
        "title_ar": a["title"], "title_en": e["title"],
        "story_ar": a["story"], "story_en": e["story"],
        "question_ar": a["question"], "question_en": e["question"],
        "options_ar": [a["options"][i] for i in perm],
        "options_en": [e["options"][i] for i in perm],
    }


def _word_count(sid: int, lang: str) -> int:
    s = (AR if lang == "ar" else EN)[sid]
    text = " ".join([s["story"], s["question"], *s["options"]])
    return len(text.split())


def _history(session: dict) -> list:
    return session["calibration_answers"] + session["challenge_answers"]


def _clean_timing(a: dict) -> bool:
    return (
        not a["is_distracted"]
        and not a.get("too_fast")
        and a["reaction_time_sec"] <= SimplifiedDDM.MAX_RT
    )


# ----------------------------------------------------------------------------
# النماذج
# ----------------------------------------------------------------------------
MODEL_RT_NEUTRAL = 5.0  # عتبات النموذج (3 و7.5 ثانية) مضبوطة على زمن ~5 ث


def _reference_rt(session: dict) -> float:
    """وسيط زمن المستخدم في المعايرة (نظيف). عتبات "سريع/بطيء" في النموذج تُقاس نسبةً له
    هو، لأن مواقفنا بتاخد 15-25 ث قراءة فلو استخدمنا العتبات الخام هتطلع كلها "بطيئة"."""
    rts = [a["reaction_time_sec"] for a in session["calibration_answers"] if _clean_timing(a)]
    return float(np.median(rts)) if rts else 15.0


def _model_rt(record_rt: float, clean: bool, ref: float) -> float:
    if not clean:
        return MODEL_RT_NEUTRAL  # محاولة مشتتة/عشوائية: لا تعزّز ولا تضعّف التعلم
    return float(np.clip(record_rt / max(ref, 1e-6) * MODEL_RT_NEUTRAL, 0.3, 30.0))


def _get_model(session: dict) -> BayesianCognitiveModel:
    """ينشئ نموذج المستخدم ويعايره من المرحلة الأولى (مرة واحدة لكل جلسة)."""
    if session.get("model") is None:
        model = BayesianCognitiveModel()
        ref = _reference_rt(session)
        rows = [
            {
                "scenario_type": a["type"],
                "claimed_causal_link": bool(a["claimed_causal_link"]),
                "confidence": a["confidence"],
                "reaction_time_sec": _model_rt(a["reaction_time_sec"], _clean_timing(a), ref),
            }
            for a in session["calibration_answers"]
        ]
        if rows:
            model.fit_calibration(pd.DataFrame(rows))
        session["model"] = model
        session["ref_rt"] = ref
    return session["model"]


def _predict_choice(model: BayesianCognitiveModel, scenario: dict):
    """توقع النموذج مع كسر التعادل: لو الخيارين غير السببيين متساويين (وده بيحصل لما
    النموذج يتوقع إن المستخدم يقاوم الفخ) نختار الأصح منهم بدل أول واحد في الترتيب."""
    pred = model.predict_next(scenario)
    probs = pred["probabilities"]
    top = max(probs)
    tied = [i for i, p in enumerate(probs) if p == top]
    idx = pred["predicted_choice"]
    if len(tied) > 1:
        idx = scenario["correct_option_index"] if scenario["correct_option_index"] in tied else tied[0]
    model._last_prediction["predicted_choice"] = idx  # عشان is_match جوه النموذج يبقى متسق
    return idx, float(probs[idx]), pred["reasoning"]


class StartSessionRequest(BaseModel):
    user_name: str


class AnswerRequest(BaseModel):
    session_id: str
    scenario_id: int
    selected_index: int = Field(ge=0)          # ترتيب الخيار كما ظهر للمستخدم
    confidence: float = Field(ge=0.0, le=1.0)
    response_time_sec: float = Field(ge=0.0)
    left_tab: bool = False
    away_seconds: float = Field(default=0.0, ge=0.0)
    idle_paused: bool = False                   # ظهرت شاشة "هل ما زلت معنا؟"
    lang: str = "ar"


@app.post("/api/start")
def start_session(req: StartSessionRequest):
    rng = random.Random()
    session_id = str(uuid.uuid4())
    perms, payload = {}, {}
    per_type_limits = {
        "calibration": CALIBRATION_PER_TYPE,
        "challenge": CHALLENGE_PER_TYPE,
    }
    for phase, ids in IDS_BY_PHASE.items():
        order = _select_balanced_scenarios(ids, per_type_limits[phase], rng)
        items = []
        for sid in order:
            perm = list(range(len(AR[sid]["options"])))
            rng.shuffle(perm)
            perms[sid] = perm
            items.append(_public_scenario(sid, perm))
        payload[phase] = items

    SESSIONS[session_id] = {
        "user_name": req.user_name.strip(),
        "calibration_answers": [],
        "challenge_answers": [],
        "perms": perms,
        "feedback": {},
        "model": None,
    }
    return {
        "session_id": session_id,
        "calibration_scenarios": payload["calibration"],
        "challenge_scenarios": payload["challenge"],
    }


def _prepare(req: AnswerRequest, phase: str):
    session = SESSIONS.get(req.session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    sid = req.scenario_id
    if sid not in session["perms"] or sid not in IDS_BY_PHASE[phase]:
        raise HTTPException(status_code=404, detail="Scenario not found")
    perm = session["perms"][sid]
    if req.selected_index >= len(perm):
        raise HTTPException(status_code=422, detail="selected_index is out of range")
    lang = req.lang if req.lang in ("ar", "en") else "ar"
    return session, perm[req.selected_index], lang


def _make_record(session, req, scenario, orig_idx, lang, phase, **extra):
    words = _word_count(req.scenario_id, lang)
    too_fast = req.response_time_sec < words / TOO_FAST_WORDS_PER_SEC
    is_distracted = bool(req.left_tab or req.away_seconds >= 5.0 or req.idle_paused)
    record = create_trial_record(
        user_id=session["user_name"] or req.session_id,
        scenario=scenario,
        user_choice=orig_idx,
        rt_sec=req.response_time_sec,
        confidence=req.confidence,
        phase=phase,
        lang=lang,
        left_tab=req.left_tab,
        away_seconds=req.away_seconds,
        is_distracted=is_distracted,
        **extra,
    )
    record["displayed_index"] = req.selected_index
    record["n_words"] = words
    record["idle_paused"] = bool(req.idle_paused)
    record["too_fast"] = bool(too_fast)
    return record


@app.post("/api/calibration/submit")
def submit_calibration(req: AnswerRequest):
    session, orig_idx, lang = _prepare(req, "calibration")
    if any(a["scenario_id"] == req.scenario_id for a in session["calibration_answers"]):
        return {"status": "recorded"}

    scenario = (AR if lang == "ar" else EN)[req.scenario_id]
    record = _make_record(session, req, scenario, orig_idx, lang, "calibration")
    session["calibration_answers"].append(record)
    return {"status": "recorded"}


@app.post("/api/challenge/predict")
def predict_and_evaluate(req: AnswerRequest):
    session, orig_idx, lang = _prepare(req, "challenge")
    if req.scenario_id in session["feedback"]:
        return session["feedback"][req.scenario_id]

    scenario = (AR if lang == "ar" else EN)[req.scenario_id]
    history = _history(session)

    model = _get_model(session)
    pred_idx, pred_prob, reasoning = _predict_choice(model, scenario)
    is_match = orig_idx == pred_idx

    baseline_idx = baseline_match = None
    if LogisticBaseline is not None:
        try:
            baseline_idx, _ = LogisticBaseline().predict(history, scenario)
            baseline_match = bool(baseline_idx == orig_idx)
        except Exception:
            baseline_idx = baseline_match = None

    record = _make_record(
        session, req, scenario, orig_idx, lang, "challenge",
        predicted_index=pred_idx, pred_prob=pred_prob, is_match=is_match,
    )
    record["baseline_index"] = baseline_idx
    record["baseline_match"] = baseline_match

    clean = _clean_timing(record) and not record["is_distracted"]
    update = model.update_online(
        scenario,
        actual_choice=orig_idx,
        rt=_model_rt(record["reaction_time_sec"], clean, session["ref_rt"]),
        confidence=req.confidence,
    )
    record["prediction_error"] = update["prediction_error"]
    session["challenge_answers"].append(record)

    a, e = AR[req.scenario_id], EN[req.scenario_id]
    response = {
        "actual_choice_text_ar": a["options"][orig_idx],
        "actual_choice_text_en": e["options"][orig_idx],
        "predicted_choice_text_ar": a["options"][pred_idx],
        "predicted_choice_text_en": e["options"][pred_idx],
        "pred_prob": pred_prob,
        "prediction_error": update["prediction_error"],
        "reasoning": reasoning,
        "is_match": is_match,
        "is_correct": bool(record["is_correct"]),
        "explanation_ar": a["explanation"],
        "explanation_en": e["explanation"],
    }
    session["feedback"][req.scenario_id] = response
    return response


# ----------------------------------------------------------------------------
# التحليل
# ----------------------------------------------------------------------------
def _adjust_for_length(records: list) -> float:
    clean = [r for r in records if _clean_timing(r)] or records
    words = np.array([r["n_words"] for r in clean], dtype=float)
    rts = np.array([r["reaction_time_sec"] for r in clean], dtype=float)
    beta = DEFAULT_SECONDS_PER_WORD
    if len(clean) >= 8 and words.var() > 0:
        beta = float(np.clip(np.cov(words, rts, ddof=0)[0, 1] / words.var(), 0.0, 0.5))
    mean_w = float(words.mean())
    for r in records:
        r["length_beta"] = round(beta, 3)
        r["rt_adjusted"] = round(
            max(r["reaction_time_sec"] - beta * (r["n_words"] - mean_w), MIN_ADJUSTED_RT), 2
        )
    return beta


def _belief_flexibility(answers: list) -> int:
    after_ok, after_bad = [], []
    for prev, cur in zip(answers, answers[1:]):
        (after_ok if prev["is_correct"] else after_bad).append(cur["confidence"])
    if not after_ok or not after_bad:
        return 50
    diff = float(np.mean(after_ok) - np.mean(after_bad))
    return int(round(float(np.clip(50 + 100 * diff, 0, 100))))


@app.get("/api/summary/{session_id}")
def get_summary(session_id: str):
    session = SESSIONS.get(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    all_answers = _history(session)
    challenge_answers = session["challenge_answers"]
    if not all_answers:
        raise HTTPException(status_code=400, detail="No answers recorded")

    _adjust_for_length(all_answers)

    overall_acc = sum(1 for a in all_answers if a["is_correct"]) / len(all_answers)
    avg_conf = sum(a["confidence"] for a in all_answers) / len(all_answers)

    illusion_trials = [a for a in all_answers if a["type"] in ("confounder", "coincidence")]
    illusions = sum(1 for a in illusion_trials if a.get("claimed_causal_link"))
    causal_illusion_score = illusions / len(illusion_trials) if illusion_trials else 0.0

    clean = [a for a in all_answers if _clean_timing(a)]
    timing_pool = clean if len(clean) >= 3 else all_answers
    avg_rt = float(np.mean([a["reaction_time_sec"] for a in timing_pool]))

    rt_by_type, conf_by_type = {}, {}
    for stype in TYPES:
        rts = [a["rt_adjusted"] for a in timing_pool if a["type"] == stype]
        confs = [a["confidence"] for a in all_answers if a["type"] == stype]
        rt_by_type[stype] = round(float(np.median(rts)), 2) if rts else 0.0
        conf_by_type[stype] = round(float(np.mean(confs)), 2) if confs else 0.0

    hesitation_spike = (
        rt_by_type["confounder"] / rt_by_type["true_cause"]
        if rt_by_type["true_cause"] > 0 else 1.0
    )
    fallback_style = (
        "متأني وحذر" if overall_acc >= 0.75 and avg_rt >= 7
        else "سريع وحدسي" if overall_acc >= 0.75
        else "متردد تحت الغموض" if avg_rt >= 9
        else "متوازن"
    )
    ddm_profile = {
        "caution_score": min(100.0, round(avg_rt * 10, 1)),
        "processing_speed": max(25.0, min(100.0, round(100 - avg_rt * 5, 1))),
        "hesitation_spike_ratio": round(hesitation_spike, 2),
        "decision_style": fallback_style,
    }
    excluded_rt_trials, ddm_status, ddm_error = 0, "ok", None
    try:
        df = pd.DataFrame(all_answers).rename(columns={"type": "scenario_type"})
        df["reaction_time_sec"] = df["rt_adjusted"]
        df["is_distracted"] = df["is_distracted"].astype(bool) | df["too_fast"].astype(bool)
        df["is_correct"] = df["is_correct"].astype(int)
        ddm = SimplifiedDDM()
        params = ddm.fit(df)
        ddm_profile = ddm.get_ddm_profile()
        excluded_rt_trials = (
            int(params.get("outliers_dropped", 0))
            + int(params.get("rows_dropped", 0))
            + int(params.get("distracted_dropped", 0))
        )
    except Exception as exc:
        ddm_status, ddm_error = "fallback", str(exc)

    model = session.get("model")
    if model is not None and model.prediction_history:
        profile = model.get_cognitive_profile()
        bayesian_profile = {
            "causal_discernment": profile["causal_discernment"],
            "illusion_resistance": profile["illusion_resistance"],
            "belief_flexibility": profile["belief_flexibility"],
            "consistency_score": profile["consistency_score"],
        }
    else:
        bayesian_profile = {
            "causal_discernment": round(overall_acc * 100),
            "illusion_resistance": round((1 - causal_illusion_score) * 100),
            "belief_flexibility": _belief_flexibility(all_answers),
        }

    baseline_hits = [a["baseline_match"] for a in challenge_answers]
    has_baseline = bool(baseline_hits) and all(h is not None for h in baseline_hits)

    return {
        "user_name": session["user_name"],
        "bayesian_profile": bayesian_profile,
        "ddm_profile": ddm_profile,
        "behavioral_metrics": {
            "overall_accuracy": round(overall_acc, 2),
            "causal_illusion_score": round(causal_illusion_score, 2),
            "overconfidence_index": round(avg_conf - overall_acc, 2),
            "avg_rt_overall": round(avg_rt, 1),
            "rt_by_type": rt_by_type,
            "conf_by_type": conf_by_type,
            "excluded_rt_trials": excluded_rt_trials,
            "ddm_status": ddm_status,
            "ddm_error": ddm_error,
        },
        "comparison_data": {
            "baseline_accuracy": (sum(baseline_hits) / len(baseline_hits)) if has_baseline else None,
            "prediction_history": [a["is_match"] for a in challenge_answers],
            "baseline_history": baseline_hits if has_baseline else [],
        },
        "session_rows": all_answers,
    }


@app.get("/api/export/{session_id}")
def export_session_csv(session_id: str):
    session = SESSIONS.get(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    all_answers = _history(session)
    if not all_answers:
        raise HTTPException(status_code=400, detail="No answers recorded")

    _adjust_for_length(all_answers)
    df = records_to_dataframe(all_answers)
    safe_name = "".join(
        ch if ch.isalnum() or ch in ("_", "-") else "_"
        for ch in (session["user_name"] or "user")
    ).strip("_") or "user"
    if os.environ.get("SAVE_SERVER_CSV", "0") == "1":
        save_session_csv(
            df, os.path.join(BASE_DIR, "data", f"mantiq_session_{safe_name}_{session_id[:8]}.csv")
        )

    return Response(
        content="\ufeff" + df.to_csv(index=False),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="mantiq_session_{safe_name}.csv"'},
    )

if __name__ == "__main__":
    import uvicorn

    uvicorn.run("api:app", host="127.0.0.1", port=8001, reload=True)
