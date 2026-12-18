import json
import os
import pandas as pd


# 1. Load scenarios from JSON file
def load_scenarios(filepath="scenarios_ar.json"):
    with open(filepath, "r", encoding="utf-8") as file:
        scenarios = json.load(file)
    return scenarios


def load_bilingual_scenario_lookups(
    ar_path="scenarios_ar.json", en_path="scenarios.json"
):
    lookups = {"ar": {}, "en": {}}
    for lang, path in (("ar", ar_path), ("en", en_path)):
        if os.path.exists(path):
            with open(path, "r", encoding="utf-8") as file:
                items = json.load(file)
            if isinstance(items, list):
                lookups[lang] = {
                    s["id"]: s for s in items if isinstance(s, dict) and "id" in s
                }
    return lookups


def _resolve_options(scenario: dict, lang: str = "ar") -> list:
    if isinstance(scenario.get("options"), list):
        return scenario["options"]
    lang_key = f"options_{lang}"
    if isinstance(scenario.get(lang_key), list):
        return scenario[lang_key]
    if isinstance(scenario.get("options_ar"), list):
        return scenario["options_ar"]
    if isinstance(scenario.get("options_en"), list):
        return scenario["options_en"]
    return []


def _resolve_correct_index(scenario: dict):
    if "correct_option_index" in scenario:
        return scenario["correct_option_index"]
    if "correct_index" in scenario:
        return scenario["correct_index"]
    return None


def _normalize_phase(phase_value):
    if phase_value == "prediction":
        return "challenge"
    return phase_value or "unknown"


# 2. Create one record for a user's answer
def create_trial_record(
    user_id,
    scenario,
    user_choice,
    rt_sec,
    confidence,
    phase=None,
    lang="ar",
    left_tab=False,
    away_seconds=0.0,
    is_distracted=None,
    predicted_index=None,
    pred_prob=None,
    is_match=None,
):
    options = _resolve_options(scenario, lang=lang)
    safe_idx = (
        user_choice
        if isinstance(user_choice, int) and 0 <= user_choice < len(options)
        else None
    )
    choice_text = options[safe_idx] if safe_idx is not None else ""

    correct_idx = _resolve_correct_index(scenario)
    is_correct = (
        bool(user_choice == correct_idx) if correct_idx is not None else None
    )

    causal_claims = scenario.get("options_causal_claim")
    if (
        isinstance(causal_claims, list)
        and safe_idx is not None
        and safe_idx < len(causal_claims)
    ):
        claimed_causal_link = bool(causal_claims[safe_idx])
    else:
        claimed_causal_link = None

    away_val = max(0.0, float(away_seconds or 0.0))
    left_val = bool(left_tab)
    distracted_val = (
        bool(is_distracted)
        if is_distracted is not None
        else bool(left_val or away_val >= 5.0)
    )

    raw_phase = phase if phase is not None else scenario.get("phase")
    normalized_phase = _normalize_phase(raw_phase)

    predicted_text = None
    if isinstance(predicted_index, int) and 0 <= predicted_index < len(options):
        predicted_text = options[predicted_index]

    record = {
        "user_id": user_id,
        "scenario_id": scenario.get("id"),
        "title": scenario.get("title") or scenario.get(f"title_{lang}") or "",
        "phase": normalized_phase,
        "raw_phase": raw_phase,
        "type": scenario.get("type"),
        "lang": lang,
        "user_choice": user_choice,
        "user_choice_text": choice_text,
        "is_correct": is_correct,
        "claimed_causal_link": claimed_causal_link,
        "reaction_time_sec": max(0.0, float(rt_sec)),
        "confidence": float(confidence),
        "left_tab": left_val,
        "away_seconds": away_val,
        "is_distracted": distracted_val,
        "predicted_index": predicted_index,
        "predicted_choice_text": predicted_text,
        "pred_prob": float(pred_prob) if pred_prob is not None else None,
        "is_match": bool(is_match) if is_match is not None else None,
        "causal_cue_strength": scenario.get("causal_cue_strength"),
        "difficulty": scenario.get("difficulty"),
    }

    return record


# 3. Convert records to DataFrame
def records_to_dataframe(records):
    return pd.DataFrame(records)


# 4. Save session data to CSV
def save_session_csv(df, filepath="data/session_export.csv"):
    folder = os.path.dirname(filepath)
    if folder:
        os.makedirs(folder, exist_ok=True)
    df.to_csv(filepath, index=False, encoding="utf-8-sig")