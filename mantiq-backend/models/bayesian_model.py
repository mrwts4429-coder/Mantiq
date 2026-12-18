import numpy as np
import pandas as pd


class BayesianCognitiveModel:
    """
    نموذج معرفي احتمالي يحاكي الاستنتاج السببي لدى الإنسان
    ويحدّث معتقداته لحظياً بناءً على خطأ التنبؤ (Prediction Error) ومستوى الثقة.
    """

    def __init__(self, learning_rate: float = 1.0):
        self.learning_rate = learning_rate

        # 1. المعاملات الكامنة (Latent Parameters) بصيغة توزيع Beta(alpha, beta)
        # نبدأ بقيم متعادلة (Prior = 2.0, 2.0 -> احتمال مبدئي 50%)
        self.causal_bias_alpha = 2.0       # الميل العام لتصديق وجود علاقة سببية
        self.causal_bias_beta = 2.0

        self.true_cause_alpha = 2.0        # القدرة على التقاط السبب الحقيقي
        self.true_cause_beta = 2.0

        self.confounder_trap_alpha = 2.0   # القابلية للوقوع في فخ العامل الثالث الخفي
        self.confounder_trap_beta = 2.0

        self.coincidence_trap_alpha = 2.0  # القابلية لتفسير الصدفة كعلاقة سببية
        self.coincidence_trap_beta = 2.0

        # سجل التتبع للمرحلة الثانية (لرسم منحنى تحسن التوقع)
        self.prediction_history = []
        self._last_prediction = None

    def _beta_mean(self, alpha: float, beta: float) -> float:
        """حساب القيمة المتوقعة من توزيع بيتا: E[theta] = alpha / (alpha + beta)"""
        return float(alpha / (alpha + beta))

    def _update_parameters(self, scenario_type: str, claimed_causal: bool, confidence: float, rt: float):
        """تحديث معاملات Beta بناءً على قرار المستخدم، ثقته، وسرعة استجابته"""
        # وزن الثقة (Confidence-Weighted Updating): الخطأ أو القرار بثقة عالية يترك أثراً أكبر
        conf_weight = 0.5 + float(confidence)

        # عامل السرعة (مستوحى من DDM): القرار السريع الواثق يعزز النمط المعرفي أكثر
        if rt < 3.0:
            rt_factor = 1.15
        elif rt > 7.5:
            rt_factor = 0.85
        else:
            rt_factor = 1.0

        step = self.learning_rate * conf_weight * rt_factor

        # تحديث الميل السببي العام
        if claimed_causal:
            self.causal_bias_alpha += 0.5 * step
        else:
            self.causal_bias_beta += 0.5 * step

        # تحديث المعامل الخاص بنوع الموقف
        if scenario_type == "true_cause":
            if claimed_causal:
                self.true_cause_alpha += step
            else:
                self.true_cause_beta += step

        elif scenario_type == "confounder":
            if claimed_causal:
                self.confounder_trap_alpha += step  # وقع في الفخ
            else:
                self.confounder_trap_beta += step   # قاوم الوهم

        elif scenario_type == "coincidence":
            if claimed_causal:
                self.coincidence_trap_alpha += step  # فسّر الصدفة كسبب
            else:
                self.coincidence_trap_beta += step   # أدرك أنها صدفة

    def fit_calibration(self, df_phase1: pd.DataFrame) -> None:
        """
        المرحلة الأولى (Calibration):
        بناء البصمة المعرفية الأولية للمستخدم من أول 12 موقفاً.
        """
        for _, row in df_phase1.iterrows():
            self._update_parameters(
                scenario_type=str(row["scenario_type"]),
                claimed_causal=bool(row["claimed_causal_link"]),
                confidence=float(row["confidence"]),
                rt=float(row["reaction_time_sec"]),
            )

    def predict_next(self, scenario: dict) -> dict:
        """
        المرحلة الثانية (Prediction):
        التنبؤ باختيار المستخدم قبل أن يجيب بناءً على ملفه المعرفي الحالي.
        """
        s_type = scenario["type"]
        cue = float(scenario.get("causal_cue_strength", 0.5))
        claims = scenario["options_causal_claim"]  # مثال: [True, False, False]

        p_bias = self._beta_mean(self.causal_bias_alpha, self.causal_bias_beta)

        if s_type == "true_cause":
            p_specific = self._beta_mean(self.true_cause_alpha, self.true_cause_beta)
            p_claim = 0.4 * p_bias + 0.6 * p_specific * (0.6 + 0.4 * cue)
            reason_text = "بناءً على قدرتك السابقة في التقاط الأسباب المباشرة الواضحة"

        elif s_type == "confounder":
            p_specific = self._beta_mean(self.confounder_trap_alpha, self.confounder_trap_beta)
            p_claim = 0.4 * p_bias + 0.6 * p_specific * (0.5 + 0.5 * cue)
            reason_text = (
                "بناءً على ميلك لتصديق الارتباطات القوية كسبب مباشر"
                if p_claim >= 0.5
                else "بناءً على حذرك السابق من العوامل الخفية المضللة"
            )

        else:  # coincidence
            p_specific = self._beta_mean(self.coincidence_trap_alpha, self.coincidence_trap_beta)
            p_claim = 0.4 * p_bias + 0.6 * p_specific * (0.5 + 0.5 * cue)
            reason_text = (
                "بناءً على ميلك للبحث عن رابط سببي حتى في الأحداث المتزامنة"
                if p_claim >= 0.5
                else "بناءً على تمييزك الجيد بين الصدفة والسببية الحقيقية"
            )

        p_claim = float(np.clip(p_claim, 0.05, 0.95))

        # توزيع الاحتمالات على الاختيارات الثلاثة
        n_true = sum(1 for c in claims if c)
        n_false = len(claims) - n_true

        probabilities = []
        for is_causal_opt in claims:
            if n_true > 0 and n_false > 0:
                prob = (p_claim / n_true) if is_causal_opt else ((1.0 - p_claim) / n_false)
            else:
                prob = 1.0 / len(claims)
            probabilities.append(round(float(prob), 4))

        predicted_choice = int(np.argmax(probabilities))
        pred_confidence = float(probabilities[predicted_choice])

        result = {
            "predicted_choice": predicted_choice,
            "probabilities": probabilities,
            "pred_confidence": pred_confidence,
            "reasoning": reason_text,
        }
        self._last_prediction = result
        return result

    def update_online(self, scenario: dict, actual_choice: int, rt: float, confidence: float) -> dict:
        """
        التحديث اللحظي (Bayesian Belief Updating):
        يقارن توقع الموديل باختيار اليوزر الفعلي، ويحسب خطأ التنبؤ (Surprise) ويحدّث المعاملات.
        """
        if self._last_prediction is None:
            self.predict_next(scenario)

        probs = self._last_prediction["probabilities"]
        pred_choice = self._last_prediction["predicted_choice"]

        # خطأ التنبؤ (Bayesian Surprise): 1 - الاحتمال الذي أعطاه الموديل للاختيار الفعلي
        prob_of_actual = probs[actual_choice]
        prediction_error = round(1.0 - prob_of_actual, 3)
        is_match = (pred_choice == actual_choice)

        # تحديث المعاملات الكامنة فوراً
        actual_claimed = bool(scenario["options_causal_claim"][actual_choice])
        self._update_parameters(
            scenario_type=scenario["type"],
            claimed_causal=actual_claimed,
            confidence=confidence,
            rt=rt,
        )

        # تسجيل النتيجة في السجل
        self.prediction_history.append({
            "trial_id": scenario.get("id", len(self.prediction_history) + 13),
            "is_match": is_match,
            "prediction_error": prediction_error,
            "pred_prob": self._last_prediction["pred_confidence"],
        })

        running_acc = np.mean([h["is_match"] for h in self.prediction_history])
        self._last_prediction = None

        return {
            "is_match": is_match,
            "prediction_error": prediction_error,
            "running_prediction_accuracy": round(float(running_acc), 3),
        }

    def get_cognitive_profile(self) -> dict:
        """
        استخراج درجات البروفايل المعرفي النهائية (من 0 إلى 100) لعرضها في الـ Radar Chart.
        """
        p_true = self._beta_mean(self.true_cause_alpha, self.true_cause_beta)
        p_conf = self._beta_mean(self.confounder_trap_alpha, self.confounder_trap_beta)
        p_coinc = self._beta_mean(self.coincidence_trap_alpha, self.coincidence_trap_beta)

        # 1. القدرة على كشف السبب الحقيقي
        causal_discernment = round(p_true * 100, 1)

        # 2. مقاومة الوهم السببي (عكس القابلية للوقوع في الفخ)
        illusion_resistance = round((1.0 - 0.5 * (p_conf + p_coinc)) * 100, 1)

        # 3. اتساق النمط المعرفي (كلما قل خطأ التنبؤ، زاد اتساق تفكير اليوزر)
        if self.prediction_history:
            avg_error = float(np.mean([h["prediction_error"] for h in self.prediction_history]))
            consistency_score = round((1.0 - avg_error) * 100, 1)
        else:
            consistency_score = 70.0

        # 4. مرونة تحديث المعتقدات (توازن الاستجابة للأدلة الجديدة مقابل الجمود)
        total_evidence = (
            self.confounder_trap_beta + self.coincidence_trap_beta + self.true_cause_alpha - 6.0
        )
        belief_flexibility = round(float(np.clip(50.0 + total_evidence * 3.0, 20.0, 95.0)), 1)

        return {
            "causal_discernment": causal_discernment,
            "illusion_resistance": illusion_resistance,
            "belief_flexibility": belief_flexibility,
            "consistency_score": consistency_score,
        }
if __name__ == "__main__":
    # بيانات تجريبية لمستخدم يقع في فخ الوهم السببي
    sample_phase1 = pd.DataFrame([
        {"trial_id": 1, "phase": "calibration", "scenario_type": "true_cause", "causal_cue_strength": 0.8, "difficulty": 0.3, "user_choice": 0, "claimed_causal_link": True, "is_correct": True, "reaction_time_sec": 2.5, "confidence": 0.90},
        {"trial_id": 2, "phase": "calibration", "scenario_type": "confounder", "causal_cue_strength": 0.8, "difficulty": 0.5, "user_choice": 0, "claimed_causal_link": True, "is_correct": False, "reaction_time_sec": 2.1, "confidence": 0.85},
        {"trial_id": 3, "phase": "calibration", "scenario_type": "confounder", "causal_cue_strength": 0.7, "difficulty": 0.6, "user_choice": 0, "claimed_causal_link": True, "is_correct": False, "reaction_time_sec": 2.8, "confidence": 0.80},
        {"trial_id": 4, "phase": "calibration", "scenario_type": "coincidence", "causal_cue_strength": 0.6, "difficulty": 0.4, "user_choice": 0, "claimed_causal_link": True, "is_correct": False, "reaction_time_sec": 2.4, "confidence": 0.75},
    ])

    model = BayesianCognitiveModel()
    model.fit_calibration(sample_phase1)

    test_scenario = {
        "id": 13,
        "type": "confounder",
        "causal_cue_strength": 0.85,
        "options_causal_claim": [True, False, False]
    }

    print("--- 1. توقع الموديل قبل الإجابة ---")
    print(model.predict_next(test_scenario))

    print("\n--- 2. التحديث اللحظي بعد ما اليوزر فاجأ الموديل ---")
    print(model.update_online(test_scenario, actual_choice=1, rt=4.2, confidence=0.90))

    print("\n--- 3. البروفايل المعرفي النهائي (لـ Dashboard) ---")
    print(model.get_cognitive_profile())