import React, { useState, useEffect, useRef } from "react";
import Dashboard from "./Dashboard";

const API_BASE =
  import.meta.env.VITE_API_BASE || "http://127.0.0.1:8001/api";
const START_REQUEST_TIMEOUT_MS = 15000;
const IDLE_LIMIT_MS = 60000; // بعد دقيقة بدون أي نشاط يتوقف العدّاد ونسأل المستخدم
const MIN_AWAY_FLAG_SEC = 2; // أي خروج أقصر من كده (مثلاً الضغط على شريط العنوان) لا يُحسب
const RUSH_THRESHOLD_SEC = 2.5; // الحد الأدنى المقترح لقراءة القصة قبل التأكيد

// أيقونة معبّرة لكل موقف (مربوطة بـ id الموقف) لكسر جمود النص
const SCENARIO_ICONS = {
  1: "🧭", 2: "🏖️", 3: "📓", 4: "⏰", 5: "📺", 6: "🔊",
  7: "🚒", 8: "💻", 9: "🍵", 10: "🌱", 11: "📚", 12: "🛗",
  13: "📖", 14: "📩", 15: "💬", 16: "📱", 17: "🗂️", 18: "🎷",
  19: "💧", 20: "👟", 21: "🖱️", 22: "🚪", 23: "☕", 24: "🪙",
};

// إبراز الأرقام والنسب تلقائياً داخل القصة لتسهيل القراءة البصرية
function highlightNumbers(text) {
  if (!text) return text;
  const parts = String(text).split(/(\d+(?:[.,]\d+)?%?|\d+:\d+)/g);
  return parts.map((part, i) =>
    /^(\d+(?:[.,]\d+)?%?|\d+:\d+)$/.test(part) ? (
      <strong key={i} className="story-num">
        {part}
      </strong>
    ) : (
      part
    )
  );
}

// تقسيم القصة بصرياً إلى مقدمة وجملة ختامية (جوهر اللغز) لكسر ملل القراءة
function renderSegmentedStory(text) {
  if (!text) return null;
  const clean = String(text).trim();
  const sentences = clean.split(/(?<=[.؟!])\s+/).filter(Boolean);
  if (sentences.length <= 1) {
    return <p className="story-text">{highlightNumbers(clean)}</p>;
  }
  const lead = sentences.slice(0, -1).join(" ");
  const climax = sentences[sentences.length - 1];
  return (
    <div className="story-segmented">
      <p className="story-text">{highlightNumbers(lead)}</p>
      <div className="story-climax-box">
        <span className="climax-icon">🔍</span>
        <span>{highlightNumbers(climax)}</span>
      </div>
    </div>
  );
}

const TEXT = {
  ar: {
    switchBtn: "English",
    logoAlt: "شعار مَنْطِق",
    logoFallback: "م",
    kicker: "اكتشف طريقة تفكيرك",
    brandTitle: "مَنْطِق | Mantiq",
    heroSubtitle:
      "تجربة تفاعلية تستكشف كيف تكتشف الأسباب، وتقيّم الأدلة، وتتخذ قراراتك في المواقف اليومية.",
    journeyTitle: "رحلتك في التجربة",
    step1Chip: "01 · استكشف",
    step1Title: "حل مواقف قصيرة",
    step1Desc: "ميّز بين السبب الحقيقي والارتباط المضلل والصدفة.",
    step2Chip: "02 · قرّر",
    step2Title: "عبّر عن ثقتك",
    step2Desc: "اختر التفسير الأقرب، وحدد مدى ثقتك في قرارك.",
    step3Chip: "03 · اكتشف",
    step3Title: "اقرأ بصمتك",
    step3Desc: "شاهد تقريراً يلخص أنماط إجاباتك وسرعة قراراتك.",
    nameLabel: "تحب/ي نناديك بإيه؟",
    namePlaceholder: "اكتب/ي اسمك هنا",
    nameRequired: "اكتب/ي اسمك الأول علشان نبدأ.",
    startBtn: "ابدأ التجربة",
    preparing: "جاري التحضير...",
    apiError: "تعذّر الاتصال بسيرفر FastAPI. تأكدي من تشغيل ملف api.py أولاً.",
    apiTimeoutError:
      "استغرق الاتصال بالسيرفر وقتاً طويلاً. تحققي من تشغيل api.py ثم حاولي مجدداً.",
    apiHttpError: (status) => `رفض السيرفر بدء التجربة (HTTP ${status}). حاولي مجدداً.`,
    apiInvalidResponse: "أعاد السيرفر بيانات غير مكتملة لبدء التجربة. حاولي مجدداً.",
    phase1Label: "الجولة 1: بناء بصمتك المعرفية",
    phase2Label: "الجولة 2: تحدي الذكاء — إنت vs مَنْطِق",
    scenarioCounter: (curr, total) => `${curr} / ${total}`,
    remainingShort: (rem) => (rem > 0 ? `باقي ${rem}` : "الموقف الأخير!"),
    scenarioBadge: (num) => `موقف ${num}`,
    livePredictionBanner:
      "🤖 مَنْطِق قام بقفل توقعه لإجابتك في هذا الموقف... اقرأ بتركيز وتحدّاه!",
    calPulseToast: (sec, conf) =>
      `✓ تم التقاط بصمتك (${sec}ث · ثقة ${conf}%) — جاري تحديث ملفك المعرفي...`,
    rushWarning:
      "⚡ سريع جداً! هل قرأت القصة بالكامل؟ اضغط «تأكيد القرار» مرة أخرى للمتابعة.",
    milestone4: "🔥 بداية ممتازة! أنهيت ثلث الجولة الأولى.",
    milestone8: "⚡ رائع! آخر 4 مواقف وتدخل تحدي التوقع الحي.",
    milestone11: "🏁 الموقف القادم يفتح مرحلة تحدي مَنْطِق!",
    scoreModelHit: "مَنْطِق صاب",
    scoreUserSurprise: "فاجأته",
    streakBadge: (n) => `سلسلة مفاجآت ×${n}`,
    confidenceLabel: "مدى ثقتك في قرارك",
    confLow: "تخمين / غير متأكد",
    confMid: "مرجّح نسبياً",
    confHigh: "واثق تماماً",
    confAnchorMin: "تخمين عشوائي (0%)",
    confAnchorMax: "يقين تام (100%)",
    keyboardHint: "اختصارات سريعة: اضغط 1 أو 2 أو 3 للاختيار، و Enter للتأكيد",
    selectOptionError: "اختار/ي إجابة قبل تأكيد القرار.",
    submitBtn: "تأكيد القرار",
    analyzing: "جاري تحليل قرارك...",
    submitError: "حدث خطأ أثناء إرسال الإجابة للسيرفر.",
    phase1DoneKicker: "اكتملت الجولة الأولى",
    wellDone: (name) => `أحسنت يا ${name}!`,
    transitionDesc:
      "انتهينا من بناء بصمتك المعرفية المبدئية. الآن تبدأ اللعبة الحقيقية: هل يستطيع مَنْطِق توقّع اختيارك، أم ستنجح في مفاجأته؟",
    transitionNote:
      "خذ وقتك في قراءة كل موقف — هنا ستشاهد مقارنة فورية بين اختيارك وتوقع النظام بعد كل سؤال.",
    startChallengeBtn: "ابدأ التحدي الآن",
    howDidWePredict: "نتيجة هذه الجولة",
    yourChoiceChip: "اختيارك الفعلي",
    mantiqPredictionChip: "توقع مَنْطِق",
    predictedProbText: (prob) => `توقع النظام اختيارك بنسبة ${prob}%`,
    matchSuccessTitle: "🎯 مَنْطِق قرأ تفكيرك!",
    matchSuccess: "تطابق توقع النظام مع اختيارك الفعلي.",
    matchDiffTitle: "✨ قدرت تفاجئ مَنْطِق!",
    matchDiff:
      "اختلف توقع النظام عن اختيارك — وهذا يساعد النموذج على تحديث فهمه لك فوراً.",
    correctNote: "اختيارك يطابق التفسير السببي الصحيح لهذا الموقف.",
    incorrectWarn: "اختيارك لم يكن هو التفسير السببي الصحيح في هذا الموقف.",
    scientificExpTitle: "التفسير العلمي",
    nextScenarioBtn: "الموقف التالي",
    showFingerprintBtn: "عرض بصمتك المعرفية",
    summaryError: "تعذّر تحميل التقرير النهائي.",
    finalReportKicker: "التقرير النهائي",
    fingerprintTitle: (name) => `بصمتك المعرفية يا ${name}`,
    statCausalAccuracy: "دقة التفسير السببي",
    statModelMatch: "دقة توقع النظام لك",
    statAvgConfidence: "متوسط ثقتك",
    statAvgTime: "متوسط سرعة القرار",
    secUnit: (val) => `${val}ث`,
    restartBtn: "إعادة التجربة من البداية",
    awayNotice:
      "تم رصد مغادرة الصفحة أو توقف طويل أثناء هذا الموقف؛ يراعي النظام الانقطاعات حتى لا تُحسب كتردد معرفي.",
    idleTitle: "هل ما زلت معنا؟",
    idleDesc:
      "توقف العدّاد مؤقتاً لأننا لم نرصد أي نشاط لمدة دقيقة. اضغط للمتابعة، ولن يُحتسب وقت التوقف في تحليل زمن قرارك.",
    idleResume: "أنا هنا، أكمل",
  },
  en: {
    switchBtn: "عربي",
    logoAlt: "Mantiq Logo",
    logoFallback: "M",
    kicker: "Discover How You Think",
    brandTitle: "Mantiq | مَنْطِق",
    heroSubtitle:
      "An interactive experience exploring how you uncover causes, weigh evidence, and make decisions in everyday scenarios.",
    journeyTitle: "Your Journey",
    step1Chip: "01 · Explore",
    step1Title: "Solve Short Scenarios",
    step1Desc:
      "Distinguish between true causation, misleading correlation, and coincidence.",
    step2Chip: "02 · Decide",
    step2Title: "Rate Your Confidence",
    step2Desc:
      "Pick the most logical explanation and set how confident you feel.",
    step3Chip: "03 · Discover",
    step3Title: "Read Your Fingerprint",
    step3Desc:
      "View a summary of your reasoning patterns and decision speed.",
    nameLabel: "What should we call you?",
    namePlaceholder: "Enter your name here",
    nameRequired: "Please enter your name first to begin.",
    startBtn: "Start Experience",
    preparing: "Preparing...",
    apiError:
      "Could not connect to the FastAPI server. Make sure api.py is running first.",
    apiTimeoutError:
      "The server took too long to respond. Check that api.py is running, then try again.",
    apiHttpError: (status) =>
      `The server could not start the experience (HTTP ${status}). Please try again.`,
    apiInvalidResponse:
      "The server returned incomplete data to start the experience. Please try again.",
    phase1Label: "Round 1: Cognitive Calibration",
    phase2Label: "Round 2: You vs Mantiq",
    scenarioCounter: (curr, total) => `${curr} / ${total}`,
    remainingShort: (rem) => (rem > 0 ? `${rem} left` : "Final item!"),
    scenarioBadge: (num) => `Scenario ${num}`,
    livePredictionBanner:
      "🤖 Mantiq has locked in its prediction for this scenario... Read carefully and challenge it!",
    calPulseToast: (sec, conf) =>
      `✓ Signal captured (${sec}s · ${conf}% confidence) — updating your cognitive profile...`,
    rushWarning:
      "⚡ Very fast! Did you read the full story? Click Confirm again to proceed.",
    milestone4: "🔥 Great start! One-third of Round 1 is done.",
    milestone8: "⚡ Awesome! 4 scenarios left until the live challenge.",
    milestone11: "🏁 Next scenario unlocks the Mantiq Challenge!",
    scoreModelHit: "Mantiq matched",
    scoreUserSurprise: "Outsmarted",
    streakBadge: (n) => `Surprise streak ×${n}`,
    confidenceLabel: "Your Confidence Level",
    confLow: "Guessing / Uncertain",
    confMid: "Moderately Likely",
    confHigh: "Completely Certain",
    confAnchorMin: "Pure Guess (0%)",
    confAnchorMax: "Total Certainty (100%)",
    keyboardHint: "Quick shortcuts: Press 1, 2, or 3 to select, and Enter to confirm",
    selectOptionError: "Please select an answer before confirming.",
    submitBtn: "Confirm Decision",
    analyzing: "Analyzing...",
    submitError: "An error occurred while sending your response.",
    phase1DoneKicker: "Round 1 Complete",
    wellDone: (name) => `Well done, ${name}!`,
    transitionDesc:
      "Your initial cognitive fingerprint is ready. Now the real game begins: can Mantiq predict your choices, or will you outsmart it?",
    transitionNote:
      "Take your time reading—now you'll see an instant comparison between your choice and Mantiq's prediction after every scenario.",
    startChallengeBtn: "Start the Challenge",
    howDidWePredict: "Round Result",
    yourChoiceChip: "Your Actual Choice",
    mantiqPredictionChip: "Mantiq's Prediction",
    predictedProbText: (prob) => `System predicted your choice with ${prob}% probability`,
    matchSuccessTitle: "🎯 Mantiq read your mind!",
    matchSuccess: "The system's prediction matched your actual choice.",
    matchDiffTitle: "✨ You surprised Mantiq!",
    matchDiff:
      "The system's prediction differed from your choice—helping the model adapt in real time.",
    correctNote:
      "Your choice matches the true causal explanation for this scenario.",
    incorrectWarn:
      "Your choice was not the true causal explanation in this scenario.",
    scientificExpTitle: "Scientific Explanation",
    nextScenarioBtn: "Next Scenario",
    showFingerprintBtn: "View Your Cognitive Fingerprint",
    summaryError: "Could not load the final summary.",
    finalReportKicker: "Final Report",
    fingerprintTitle: (name) => `${name}'s Cognitive Fingerprint`,
    statCausalAccuracy: "Causal Accuracy",
    statModelMatch: "Model Match Rate",
    statAvgConfidence: "Average Confidence",
    statAvgTime: "Avg Decision Speed",
    secUnit: (val) => `${val}s`,
    restartBtn: "Restart Experience",
    awayNotice:
      "A tab switch or long pause was detected during this item; interruptions are accounted for so they are not treated as hesitation.",
    idleTitle: "Are you still there?",
    idleDesc:
      "The timer is paused because no activity was detected for a minute. Press continue; the paused time will not count toward your decision time.",
    idleResume: "I'm here, continue",
  },
};

const STYLES = `
@import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700;800;900&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');

:root {
  --bg: #FAF6F0;
  --burgundy: #5C1A1B;
  --rust: #C85A32;
  --gold: #C59B27;
  --ink: #332B29;
  --muted: #766B65;
  --white: #FFFFFF;
  --border: #E9DED2;
  --soft-cream: #F4E9DE;
}

* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

body {
  background-color: var(--bg);
  color: var(--ink);
  line-height: 1.7;
  -webkit-font-smoothing: antialiased;
}

.app-wrapper {
  min-height: 100vh;
}

.app-wrapper.lang-ar {
  font-family: 'Cairo', sans-serif;
  direction: rtl;
  text-align: right;
}

.app-wrapper.lang-en {
  font-family: 'Plus Jakarta Sans', 'Cairo', sans-serif;
  direction: ltr;
  text-align: left;
}

.mantiq-container {
  max-width: 1120px;
  width: 92%;
  margin: 0 auto;
  padding: 1.25rem 1rem 4rem;
}

.top-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: rgba(255, 253, 249, 0.85);
  backdrop-filter: blur(8px);
  border: 1px solid var(--border);
  border-radius: 18px;
  padding: 0.55rem 1.2rem;
  margin-bottom: 1.8rem;
  box-shadow: 0 4px 14px rgba(66, 42, 32, 0.03);
}

.brand-pill {
  display: flex;
  align-items: center;
  gap: 0.7rem;
}

.brand-pill-img {
  height: 44px;
  width: auto;
  max-width: 130px;
  object-fit: contain;
  mix-blend-mode: multiply;
}

.brand-pill-text {
  font-weight: 800;
  font-size: 1.05rem;
  color: var(--burgundy);
}

.lang-toggle {
  background: var(--white);
  color: var(--burgundy);
  border: 1.5px solid var(--border);
  border-radius: 999px;
  padding: 0.4rem 1.15rem;
  font-family: inherit;
  font-weight: 700;
  font-size: 0.88rem;
  cursor: pointer;
  transition: all 0.2s ease;
}

.lang-toggle:hover {
  border-color: var(--rust);
  color: var(--rust);
}

.fade-in {
  animation: fadeSlideUp 0.35s ease-out forwards;
}

@keyframes fadeSlideUp {
  from {
    opacity: 0;
    transform: translateY(12px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.hero-box {
  background: linear-gradient(135deg, #FFFDF9 0%, var(--soft-cream) 100%);
  border: 1px solid var(--border);
  border-radius: 26px;
  padding: 2.6rem 2rem;
  text-align: center;
  box-shadow: 0 10px 28px rgba(92, 26, 27, 0.05);
  margin-bottom: 2.2rem;
}

.kicker {
  display: inline-block;
  color: var(--rust);
  background: rgba(200, 90, 50, 0.1);
  padding: 0.25rem 1rem;
  border-radius: 999px;
  font-size: 0.9rem;
  font-weight: 700;
  margin-bottom: 0.7rem;
}

.hero-title {
  color: var(--burgundy);
  font-size: 2.6rem;
  font-weight: 900;
  margin-bottom: 0.6rem;
}

.hero-subtitle {
  color: var(--muted);
  font-size: 1.08rem;
  max-width: 640px;
  margin: 0 auto;
  line-height: 1.85;
}

.section-heading {
  color: var(--burgundy);
  font-size: 1.32rem;
  font-weight: 800;
  margin-bottom: 1rem;
}

.steps-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 1.15rem;
  margin-bottom: 2.2rem;
}

.card {
  background: var(--white);
  border: 1px solid var(--border);
  border-radius: 20px;
  padding: 1.5rem 1.6rem;
  box-shadow: 0 5px 18px rgba(66, 42, 32, 0.03);
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.steps-grid .card:hover {
  transform: translateY(-3px);
  box-shadow: 0 10px 24px rgba(92, 26, 27, 0.07);
}

.chip {
  display: inline-block;
  color: var(--burgundy);
  background: #F5E9E3;
  border: 1px solid #EAD5CA;
  border-radius: 999px;
  padding: 0.2rem 0.85rem;
  font-size: 0.82rem;
  font-weight: 700;
  margin-bottom: 0.7rem;
}

.card h3 {
  color: var(--burgundy);
  font-size: 1.15rem;
  font-weight: 800;
  margin-bottom: 0.4rem;
}

.card p {
  color: var(--muted);
  font-size: 0.96rem;
}

.input-group {
  background: var(--white);
  border: 1px solid var(--border);
  border-radius: 20px;
  padding: 1.6rem;
  box-shadow: 0 5px 18px rgba(66, 42, 32, 0.03);
}

.input-label {
  display: block;
  color: var(--burgundy);
  font-weight: 700;
  font-size: 1.05rem;
  margin-bottom: 0.6rem;
}

.text-input {
  width: 100%;
  padding: 0.85rem 1.1rem;
  border: 2px solid var(--border);
  border-radius: 14px;
  font-family: inherit;
  font-size: 1.05rem;
  color: var(--ink);
  background: #FFFCF8;
  transition: border-color 0.2s ease;
  margin-bottom: 1.1rem;
}

.text-input:focus {
  outline: none;
  border-color: var(--rust);
  background: var(--white);
}

.btn-primary {
  width: 100%;
  background: var(--burgundy);
  color: var(--white);
  border: none;
  border-radius: 14px;
  padding: 0.92rem 1.5rem;
  font-family: inherit;
  font-size: 1.06rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.2s ease;
  box-shadow: 0 6px 16px rgba(92, 26, 27, 0.16);
}

.btn-primary:hover:not(:disabled) {
  background: var(--rust);
  transform: translateY(-2px);
}

.btn-primary:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.progress-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-bottom: 0.6rem;
  font-weight: 700;
  color: var(--burgundy);
  font-size: 0.95rem;
}

.progress-meta {
  display: flex;
  align-items: center;
  gap: 0.6rem;
}

.rem-pill {
  background: var(--soft-cream);
  color: var(--rust);
  padding: 0.15rem 0.7rem;
  border-radius: 999px;
  font-size: 0.82rem;
  font-weight: 800;
}

.progress-dots {
  display: flex;
  gap: 0.35rem;
  margin-bottom: 1.2rem;
  align-items: center;
}

.p-dot {
  flex: 1;
  height: 8px;
  border-radius: 999px;
  background: #EADFD3;
  transition: all 0.3s ease;
}

.p-dot.done {
  background: var(--burgundy);
}

.p-dot.active {
  background: var(--rust);
  box-shadow: 0 0 0 3px rgba(200, 90, 50, 0.22);
}

.live-lock-banner {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.55rem;
  background: linear-gradient(90deg, #FDF5F2 0%, #F9EAE4 100%);
  border: 1.5px solid #E5BFB2;
  color: var(--burgundy);
  padding: 0.68rem 1.1rem;
  border-radius: 14px;
  margin-bottom: 1rem;
  font-size: 0.94rem;
  font-weight: 800;
  animation: pulseSoft 2.4s infinite ease-in-out;
}

@keyframes pulseSoft {
  0%, 100% {
    box-shadow: 0 2px 10px rgba(92, 26, 27, 0.05);
  }
  50% {
    box-shadow: 0 4px 16px rgba(200, 90, 50, 0.16);
  }
}

.cal-pulse-toast {
  background: #EDF7ED;
  border: 1px solid #B7DFB9;
  color: #1E4620;
  padding: 0.55rem 1rem;
  border-radius: 12px;
  margin-bottom: 1rem;
  font-size: 0.89rem;
  font-weight: 700;
  text-align: center;
  animation: fadeSlideUp 0.25s ease-out forwards;
}

.scoreboard-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
  margin-bottom: 1rem;
  align-items: center;
}

.score-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  background: var(--white);
  border: 1px solid var(--border);
  border-radius: 999px;
  padding: 0.3rem 0.9rem;
  font-size: 0.88rem;
  font-weight: 700;
  color: var(--ink);
}

.score-pill.hit strong {
  color: var(--burgundy);
}

.score-pill.surprise strong {
  color: var(--rust);
}

.score-pill.streak {
  background: #FFF4E5;
  border-color: #F5C27A;
  color: #8A4B00;
}

.milestone-banner {
  background: linear-gradient(90deg, #FFF8E8 0%, #FDF1E6 100%);
  border: 1px solid #EBD399;
  color: #5C3A00;
  padding: 0.65rem 1.05rem;
  border-radius: 12px;
  margin-bottom: 1rem;
  font-size: 0.94rem;
  font-weight: 700;
  text-align: center;
}

.away-notice {
  background: #FFF8E8;
  border: 1px solid #EBD399;
  color: #6B4E00;
  padding: 0.7rem 1rem;
  border-radius: 12px;
  margin-bottom: 1rem;
  font-size: 0.92rem;
  font-weight: 600;
}

.story-header {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  margin-bottom: 0.75rem;
}

.story-icon {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: var(--soft-cream);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.45rem;
  flex-shrink: 0;
}

.story-title {
  color: var(--burgundy);
  font-size: 1.44rem;
  font-weight: 800;
}

.story-segmented {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.story-text {
  color: var(--ink);
  font-size: 1.08rem;
  line-height: 1.9;
}

.story-climax-box {
  display: flex;
  align-items: flex-start;
  gap: 0.55rem;
  background: #FAF5EE;
  border: 1px dashed #DFCBB8;
  border-radius: 12px;
  padding: 0.7rem 0.95rem;
  font-size: 1.04rem;
  font-weight: 700;
  color: var(--burgundy);
  line-height: 1.8;
}

.climax-icon {
  flex-shrink: 0;
  font-size: 1.05rem;
}

.story-num {
  color: var(--burgundy);
  background: #F6ECE6;
  padding: 0 0.3rem;
  border-radius: 6px;
  font-weight: 800;
}

.options-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin: 1.2rem 0 1.6rem;
}

.option-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.9rem;
  background: var(--white);
  border: 2px solid var(--border);
  border-radius: 16px;
  padding: 1rem 1.2rem;
  cursor: pointer;
  transition: all 0.18s ease;
  font-size: 1.04rem;
  font-weight: 600;
}

.option-main {
  display: flex;
  align-items: center;
  gap: 0.9rem;
}

.key-badge {
  font-size: 0.78rem;
  font-weight: 800;
  color: var(--muted);
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 0.15rem 0.55rem;
  flex-shrink: 0;
}

.option-card.selected .key-badge {
  color: var(--burgundy);
  border-color: var(--burgundy);
  background: var(--white);
}

.option-card:hover {
  border-color: var(--rust);
  background: #FFFBF6;
}

.option-card.selected {
  border-color: var(--burgundy);
  background: #FDF5F2;
  box-shadow: 0 4px 14px rgba(92, 26, 27, 0.08);
}

.radio-circle {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: 2px solid var(--muted);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.option-card.selected .radio-circle {
  border-color: var(--burgundy);
}

.radio-dot {
  width: 11px;
  height: 11px;
  border-radius: 50%;
  background: var(--burgundy);
}

.slider-box {
  background: var(--white);
  border: 1px solid var(--border);
  border-radius: 18px;
  padding: 1.2rem 1.4rem;
  margin-bottom: 1.5rem;
}

.slider-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-bottom: 0.7rem;
  font-weight: 700;
  color: var(--burgundy);
}

.confidence-meta {
  display: flex;
  align-items: center;
  gap: 0.55rem;
}

.confidence-desc {
  font-size: 0.88rem;
  font-weight: 700;
  color: var(--muted);
}

.confidence-badge {
  background: var(--soft-cream);
  color: var(--rust);
  padding: 0.2rem 0.75rem;
  border-radius: 999px;
  font-weight: 800;
}

.slider-anchors {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 0.45rem;
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--muted);
}

.keyboard-hint {
  text-align: center;
  color: var(--muted);
  font-size: 0.84rem;
  font-weight: 600;
  margin-top: 0.75rem;
}

input[type="range"].mantiq-slider {
  width: 100%;
  accent-color: var(--rust);
  cursor: pointer;
  height: 7px;
}

.note-box {
  background: #FFF8E8;
  border-radius: 14px;
  padding: 1.1rem 1.3rem;
  margin-bottom: 1.5rem;
  font-size: 1.02rem;
  color: var(--ink);
}

.lang-ar .note-box {
  border-right: 5px solid var(--gold);
}

.lang-en .note-box {
  border-left: 5px solid var(--gold);
}

.alert-warning {
  background: #FFF4E5;
  border: 1px solid #F5C27A;
  color: #8A4B00;
  padding: 0.85rem 1.1rem;
  border-radius: 12px;
  margin-bottom: 1rem;
  font-weight: 600;
}

.alert-success {
  background: #EDF7ED;
  border: 1px solid #A5D6A7;
  color: #1E4620;
  padding: 1rem 1.2rem;
  border-radius: 14px;
  margin-bottom: 1rem;
  font-weight: 700;
}

.alert-info {
  background: #F4EFEA;
  border: 1px solid var(--border);
  color: var(--burgundy);
  padding: 1rem 1.2rem;
  border-radius: 14px;
  margin-bottom: 1rem;
  font-weight: 700;
}

.compare-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 1.1rem;
  margin-bottom: 1.3rem;
}

.prob-tag {
  margin-top: 0.8rem;
  color: var(--rust);
  font-weight: 800;
  font-size: 1rem;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 1rem;
  margin: 1.5rem 0;
}

.stat-card {
  background: var(--white);
  border: 1px solid var(--border);
  border-radius: 20px;
  padding: 1.3rem 1rem;
  text-align: center;
}

.stat-value {
  font-size: 2rem;
  font-weight: 900;
  color: var(--rust);
  line-height: 1.2;
}

.idle-overlay {
  position: fixed;
  inset: 0;
  background: rgba(51, 43, 41, 0.55);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 50;
  padding: 1rem;
}

.idle-card {
  background: var(--white);
  border-radius: 20px;
  padding: 1.8rem;
  max-width: 440px;
  width: 100%;
  text-align: center;
  box-shadow: 0 16px 40px rgba(92, 26, 27, 0.25);
}

.idle-card h3 {
  color: var(--burgundy);
  font-size: 1.3rem;
  margin-bottom: 0.5rem;
}

.idle-card p {
  color: var(--muted);
  margin-bottom: 1.2rem;
}

.stat-label {
  color: var(--muted);
  font-size: 0.92rem;
  font-weight: 700;
  margin-top: 0.3rem;
}
`;

export default function App() {
  const [lang, setLang] = useState("ar");
  const t = TEXT[lang];

  const [step, setStep] = useState("welcome");
  const [userName, setUserName] = useState("");
  const [sessionId, setSessionId] = useState(null);

  const [calibrationList, setCalibrationList] = useState([]);
  const [challengeList, setChallengeList] = useState([]);
  const [currentIdx, setCurrentIdx] = useState(0);

  const [selectedOption, setSelectedOption] = useState(null);
  const [confidence, setConfidence] = useState(50);
  const [feedbackData, setFeedbackData] = useState(null);
  const [summaryData, setSummaryData] = useState(null);

  // لوحة نقاط التحدي (المرحلة الثانية فقط)
  const [challengeScore, setChallengeScore] = useState({
    modelHits: 0,
    userSurprises: 0,
    streak: 0,
  });

  // نبضة تفاعل فورية في الجولة الأولى + تنبيه التسرع
  const [calPulseMsg, setCalPulseMsg] = useState("");
  const [rushWarned, setRushWarned] = useState(false);

  const [errorMsg, setErrorMsg] = useState("");
  const [loading, setLoading] = useState(false);

  const startTimeRef = useRef(Date.now());
  const leftTabRef = useRef(false);
  const idleFlagRef = useRef(false);
  const idlePausedRef = useRef(false);
  const awaySecondsRef = useRef(0);
  const awayStartRef = useRef(null);
  const lastActivityRef = useRef(Date.now());
  const lockedRef = useRef(null);
  const submittingRef = useRef(false);
  const submitRef = useRef(null);
  const pulseTimerRef = useRef(null);
  const [awayNotice, setAwayNotice] = useState(false);
  const [idlePaused, setIdlePaused] = useState(false);

  useEffect(() => {
    if (step === "calibration" || step === "challenge") {
      startTimeRef.current = Date.now();
      lastActivityRef.current = Date.now();
      setSelectedOption(null);
      setConfidence(50);
      setErrorMsg("");
      setRushWarned(false);
      leftTabRef.current = false;
      idleFlagRef.current = false;
      idlePausedRef.current = false;
      awaySecondsRef.current = 0;
      awayStartRef.current = null;
      lockedRef.current = null;
      submittingRef.current = false;
      setAwayNotice(false);
      setIdlePaused(false);
    }
  }, [step, currentIdx]);

  useEffect(() => {
    return () => {
      if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
    };
  }, []);

  const openAwaySegment = (startedAt = Date.now()) => {
    if (awayStartRef.current === null) awayStartRef.current = startedAt;
  };

  const closeAwaySegment = () => {
    if (awayStartRef.current === null) return 0;
    const elapsed = Math.max(0, (Date.now() - awayStartRef.current) / 1000);
    awaySecondsRef.current += elapsed;
    awayStartRef.current = null;
    lastActivityRef.current = Date.now();
    if (elapsed >= MIN_AWAY_FLAG_SEC) {
      leftTabRef.current = true;
      setAwayNotice(true);
    }
    return elapsed;
  };

  const resumeFromIdle = () => {
    idlePausedRef.current = false;
    setIdlePaused(false);
    closeAwaySegment();
  };

  useEffect(() => {
    if (step !== "calibration" && step !== "challenge") return;

    const goAway = () => openAwaySegment();
    const comeBack = () => {
      if (!idlePausedRef.current) closeAwaySegment();
    };
    const onVisibility = () => (document.hidden ? goAway() : comeBack());
    const onActivity = () => {
      if (awayStartRef.current === null) lastActivityRef.current = Date.now();
    };

    const tick = setInterval(() => {
      if (awayStartRef.current !== null || document.hidden) return;
      if (Date.now() - lastActivityRef.current >= IDLE_LIMIT_MS) {
        idleFlagRef.current = true;
        idlePausedRef.current = true;
        openAwaySegment(lastActivityRef.current + IDLE_LIMIT_MS);
        setIdlePaused(true);
      }
    }, 1000);

    const activityEvents = [
      "pointermove", "pointerdown", "keydown", "wheel", "touchstart", "scroll",
    ];
    activityEvents.forEach((ev) =>
      window.addEventListener(ev, onActivity, { passive: true })
    );
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", goAway);
    window.addEventListener("focus", comeBack);

    return () => {
      clearInterval(tick);
      activityEvents.forEach((ev) =>
        window.removeEventListener(ev, onActivity)
      );
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", goAway);
      window.removeEventListener("focus", comeBack);
    };
  }, [step, currentIdx]);

  const getAwayPayload = () => {
    closeAwaySegment();
    return {
      left_tab: leftTabRef.current,
      away_seconds: Number(awaySecondsRef.current.toFixed(1)),
      idle_paused: idleFlagRef.current,
    };
  };

  const toggleLanguage = () => {
    setLang((prev) => (prev === "ar" ? "en" : "ar"));
    setErrorMsg("");
  };

  const handleStart = async () => {
    if (loading) return;
    if (!userName.trim()) {
      setErrorMsg(t.nameRequired);
      return;
    }
    setLoading(true);
    setErrorMsg("");
    const controller = new AbortController();
    const timeoutId = setTimeout(
      () => controller.abort(),
      START_REQUEST_TIMEOUT_MS
    );
    try {
      const res = await fetch(`${API_BASE}/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_name: userName.trim() }),
        signal: controller.signal,
      });
      if (!res.ok) {
        setErrorMsg(t.apiHttpError(res.status));
        return;
      }
      let data;
      try {
        data = await res.json();
      } catch {
        setErrorMsg(t.apiInvalidResponse);
        return;
      }
      if (
        !data ||
        typeof data.session_id !== "string" ||
        !Array.isArray(data.calibration_scenarios) ||
        !Array.isArray(data.challenge_scenarios)
      ) {
        setErrorMsg(t.apiInvalidResponse);
        return;
      }
      setSessionId(data.session_id);
      setCalibrationList(data.calibration_scenarios);
      setChallengeList(data.challenge_scenarios);
      setChallengeScore({ modelHits: 0, userSurprises: 0, streak: 0 });
      setCalPulseMsg("");
      setCurrentIdx(0);
      setStep("calibration");
    } catch (error) {
      setErrorMsg(
        error instanceof Error && error.name === "AbortError"
          ? t.apiTimeoutError
          : t.apiError
      );
    } finally {
      clearTimeout(timeoutId);
      setLoading(false);
    }
  };

  const handleSubmitScenario = async () => {
    if (submittingRef.current) return;
    if (selectedOption === null) {
      setErrorMsg(t.selectOptionError);
      return;
    }

    // فحص التسرع قبل قفل الوقت لمنع النقر العشوائي السريع
    const previewElapsed = Math.max(
      0,
      (Date.now() - startTimeRef.current) / 1000 - awaySecondsRef.current
    );
    if (!rushWarned && previewElapsed < RUSH_THRESHOLD_SEC) {
      setRushWarned(true);
      setErrorMsg(t.rushWarning);
      return;
    }

    submittingRef.current = true;

    if (lockedRef.current === null) {
      const awayPayload = getAwayPayload();
      lockedRef.current = {
        awayPayload,
        elapsedSec: Math.max(
          0,
          (Date.now() - startTimeRef.current) / 1000 - awayPayload.away_seconds
        ),
      };
    }
    const { awayPayload, elapsedSec } = lockedRef.current;

    const isCalibration = step === "calibration";
    const activeList = isCalibration ? calibrationList : challengeList;
    const scenario = activeList[currentIdx];

    setLoading(true);
    setErrorMsg("");

    const payload = {
      session_id: sessionId,
      scenario_id: scenario.id,
      selected_index: selectedOption,
      confidence: confidence / 100,
      response_time_sec: Number(elapsedSec.toFixed(2)),
      lang,
      ...awayPayload,
    };

    try {
      const res = await fetch(
        `${API_BASE}/${isCalibration ? "calibration/submit" : "challenge/predict"}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      if (isCalibration) {
        if (currentIdx + 1 < calibrationList.length) {
          setCalPulseMsg(
            t.calPulseToast(elapsedSec.toFixed(1), confidence)
          );
          if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
          pulseTimerRef.current = setTimeout(() => {
            setCalPulseMsg("");
          }, 2600);
          setCurrentIdx(currentIdx + 1);
        } else {
          setCalPulseMsg("");
          setStep("transition");
        }
      } else {
        const fb = await res.json();
        setChallengeScore((prev) => ({
          modelHits: prev.modelHits + (fb.is_match ? 1 : 0),
          userSurprises: prev.userSurprises + (fb.is_match ? 0 : 1),
          streak: fb.is_match ? 0 : prev.streak + 1,
        }));
        setFeedbackData(fb);
        setStep("feedback");
      }
    } catch {
      setErrorMsg(t.submitError);
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };
  submitRef.current = handleSubmitScenario;

  const handleNextAfterFeedback = async () => {
    if (currentIdx + 1 < challengeList.length) {
      setCurrentIdx(currentIdx + 1);
      setStep("challenge");
    } else {
      setLoading(true);
      try {
        const res = await fetch(`${API_BASE}/summary/${sessionId}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const summary = await res.json();
        setSummaryData(summary);
        setStep("results");
      } catch {
        setErrorMsg(t.summaryError);
      } finally {
        setLoading(false);
      }
    }
  };

  const handleRestart = () => {
    setStep("welcome");
    setCurrentIdx(0);
    setFeedbackData(null);
    setSummaryData(null);
    setChallengeScore({ modelHits: 0, userSurprises: 0, streak: 0 });
    setCalPulseMsg("");
    setErrorMsg("");
  };

  const activeScenario =
    step === "calibration"
      ? calibrationList[currentIdx]
      : step === "challenge"
      ? challengeList[currentIdx]
      : null;

  const totalInPhase =
    step === "calibration" ? calibrationList.length : challengeList.length;

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (loading) return;
      if (step === "calibration" || step === "challenge") {
        const optionsCount = activeScenario?.[`options_${lang}`]?.length || 0;
        if (["1", "2", "3"].includes(e.key)) {
          const idx = Number(e.key) - 1;
          if (idx < optionsCount) {
            setSelectedOption(idx);
            setErrorMsg("");
          }
        } else if (e.key === "Enter" && selectedOption !== null) {
          e.preventDefault();
          submitRef.current?.();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [step, activeScenario, lang, selectedOption, loading]);

  const getConfidenceDescription = (val) => {
    if (val <= 30) return t.confLow;
    if (val <= 70) return t.confMid;
    return t.confHigh;
  };

  const getMilestoneMessage = () => {
    if (step !== "calibration") return null;
    if (currentIdx === 4) return t.milestone4;
    if (currentIdx === 8) return t.milestone8;
    if (currentIdx === totalInPhase - 2) return t.milestone11;
    return null;
  };

  const milestoneMsg = getMilestoneMessage();
  const remainingInPhase = Math.max(0, totalInPhase - (currentIdx + 1));

  return (
    <>
      <style>{STYLES}</style>
      <div className={`app-wrapper lang-${lang}`}>
        <div className="mantiq-container">
          <div className="top-bar">
            <div className="brand-pill">
              <img
                src="/logo.png"
                alt={t.logoAlt}
                className="brand-pill-img"
                onError={(e) => {
                  e.currentTarget.style.display = "none";
                }}
              />
              <span className="brand-pill-text">{t.brandTitle}</span>
            </div>
            <button className="lang-toggle" onClick={toggleLanguage}>
              {t.switchBtn}
            </button>
          </div>

          {/* 1. Welcome Screen */}
          {step === "welcome" && (
            <div className="fade-in">
              <div className="hero-box">
                <div className="kicker">{t.kicker}</div>
                <h1 className="hero-title">{t.brandTitle}</h1>
                <p className="hero-subtitle">{t.heroSubtitle}</p>
              </div>

              <h2 className="section-heading">{t.journeyTitle}</h2>
              <div className="steps-grid">
                <div className="card">
                  <span className="chip">{t.step1Chip}</span>
                  <h3>{t.step1Title}</h3>
                  <p>{t.step1Desc}</p>
                </div>
                <div className="card">
                  <span className="chip">{t.step2Chip}</span>
                  <h3>{t.step2Title}</h3>
                  <p>{t.step2Desc}</p>
                </div>
                <div className="card">
                  <span className="chip">{t.step3Chip}</span>
                  <h3>{t.step3Title}</h3>
                  <p>{t.step3Desc}</p>
                </div>
              </div>

              <div className="input-group">
                <label className="input-label" htmlFor="username">
                  {t.nameLabel}
                </label>
                <input
                  id="username"
                  type="text"
                  className="text-input"
                  placeholder={t.namePlaceholder}
                  value={userName}
                  onChange={(e) => setUserName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleStart()}
                />
                {errorMsg && <div className="alert-warning">{errorMsg}</div>}
                <button
                  className="btn-primary"
                  onClick={handleStart}
                  disabled={loading}
                >
                  {loading ? t.preparing : t.startBtn}
                </button>
              </div>
            </div>
          )}

          {/* 2. Scenario Card (Calibration or Challenge) */}
          {(step === "calibration" || step === "challenge") && activeScenario && (
            <div className="fade-in" key={`${step}-${currentIdx}`}>
              <div className="progress-header">
                <span>
                  {step === "calibration" ? t.phase1Label : t.phase2Label}
                </span>
                <div className="progress-meta">
                  <span className="rem-pill">
                    {t.remainingShort(remainingInPhase)}
                  </span>
                  <span>{t.scenarioCounter(currentIdx + 1, totalInPhase)}</span>
                </div>
              </div>

              <div className="progress-dots" aria-hidden="true">
                {Array.from({ length: totalInPhase }).map((_, i) => (
                  <span
                    key={i}
                    className={`p-dot ${
                      i < currentIdx
                        ? "done"
                        : i === currentIdx
                        ? "active"
                        : ""
                    }`}
                  />
                ))}
              </div>

              {step === "calibration" && calPulseMsg && (
                <div className="cal-pulse-toast">{calPulseMsg}</div>
              )}

              {step === "challenge" && (
                <>
                  <div className="live-lock-banner">
                    {t.livePredictionBanner}
                  </div>
                  <div className="scoreboard-bar">
                    <span className="score-pill hit">
                      🎯 {t.scoreModelHit}:{" "}
                      <strong>{challengeScore.modelHits}</strong>
                    </span>
                    <span className="score-pill surprise">
                      ✨ {t.scoreUserSurprise}:{" "}
                      <strong>{challengeScore.userSurprises}</strong>
                    </span>
                    {challengeScore.streak >= 2 && (
                      <span className="score-pill streak">
                        🔥 {t.streakBadge(challengeScore.streak)}
                      </span>
                    )}
                  </div>
                </>
              )}

              {milestoneMsg && (
                <div className="milestone-banner">{milestoneMsg}</div>
              )}

              {awayNotice && <div className="away-notice">{t.awayNotice}</div>}

              {idlePaused && (
                <div className="idle-overlay" role="dialog" aria-modal="true">
                  <div className="idle-card">
                    <h3>{t.idleTitle}</h3>
                    <p>{t.idleDesc}</p>
                    <button className="btn-primary" onClick={resumeFromIdle}>
                      {t.idleResume}
                    </button>
                  </div>
                </div>
              )}

              <div className="card" style={{ marginBottom: "1.5rem" }}>
                <div className="story-header">
                  <div className="story-icon">
                    {SCENARIO_ICONS[activeScenario.id] || "💡"}
                  </div>
                  <div>
                    <span className="chip" style={{ marginBottom: "0.2rem" }}>
                      {t.scenarioBadge(currentIdx + 1)}
                    </span>
                    <h2 className="story-title">
                      {activeScenario[`title_${lang}`]}
                    </h2>
                  </div>
                </div>
                {renderSegmentedStory(activeScenario[`story_${lang}`])}
              </div>

              <h3 className="section-heading">
                {activeScenario[`question_${lang}`]}
              </h3>

              <div className="options-list">
                {activeScenario[`options_${lang}`].map((opt, idx) => (
                  <div
                    key={idx}
                    className={`option-card ${
                      selectedOption === idx ? "selected" : ""
                    }`}
                    onClick={() => {
                      setSelectedOption(idx);
                      if (!rushWarned) setErrorMsg("");
                    }}
                  >
                    <div className="option-main">
                      <div className="radio-circle">
                        {selectedOption === idx && <div className="radio-dot" />}
                      </div>
                      <span>{opt}</span>
                    </div>
                    <span className="key-badge">{idx + 1}</span>
                  </div>
                ))}
              </div>

              <div className="slider-box">
                <div className="slider-top">
                  <span>{t.confidenceLabel}</span>
                  <div className="confidence-meta">
                    <span className="confidence-desc">
                      {getConfidenceDescription(confidence)}
                    </span>
                    <span className="confidence-badge">{confidence}%</span>
                  </div>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={confidence}
                  className="mantiq-slider"
                  onChange={(e) => setConfidence(Number(e.target.value))}
                />
                <div className="slider-anchors">
                  <span>{t.confAnchorMin}</span>
                  <span>{t.confAnchorMax}</span>
                </div>
              </div>

              {errorMsg && <div className="alert-warning">{errorMsg}</div>}

              <button
                className="btn-primary"
                onClick={handleSubmitScenario}
                disabled={loading}
              >
                {loading ? t.analyzing : t.submitBtn}
              </button>
              <div className="keyboard-hint">{t.keyboardHint}</div>
            </div>
          )}

          {/* 3. Transition Screen */}
          {step === "transition" && (
            <div className="fade-in">
              <div className="hero-box">
                <div className="kicker">{t.phase1DoneKicker}</div>
                <h1 className="hero-title" style={{ fontSize: "2.3rem" }}>
                  {t.wellDone(userName)}
                </h1>
                <p className="hero-subtitle">{t.transitionDesc}</p>
              </div>

              <div className="note-box">{t.transitionNote}</div>

              <button
                className="btn-primary"
                onClick={() => {
                  setCurrentIdx(0);
                  setStep("challenge");
                }}
              >
                {t.startChallengeBtn}
              </button>
            </div>
          )}

          {/* 4. Prediction Feedback Screen */}
          {step === "feedback" && feedbackData && (
            <div className="fade-in">
              <h2 className="section-heading">{t.howDidWePredict}</h2>

              <div className="compare-grid">
                <div className="card">
                  <span className="chip">{t.yourChoiceChip}</span>
                  <p className="story-text">
                    {feedbackData[`actual_choice_text_${lang}`]}
                  </p>
                </div>
                <div className="card">
                  <span className="chip">{t.mantiqPredictionChip}</span>
                  <p className="story-text">
                    {feedbackData[`predicted_choice_text_${lang}`]}
                  </p>
                  <div className="prob-tag">
                    {t.predictedProbText(
                      Math.round(feedbackData.pred_prob * 100)
                    )}
                  </div>
                </div>
              </div>

              {feedbackData.is_match ? (
                <div className="alert-success">
                  <strong>{t.matchSuccessTitle}</strong> — {t.matchSuccess}
                </div>
              ) : (
                <div className="alert-info">
                  <strong>{t.matchDiffTitle}</strong> — {t.matchDiff}
                </div>
              )}

              {feedbackData.is_correct ? (
                <div className="note-box">{t.correctNote}</div>
              ) : (
                <div className="alert-warning">{t.incorrectWarn}</div>
              )}

              <h3 className="section-heading">{t.scientificExpTitle}</h3>
              <div className="card" style={{ marginBottom: "1.6rem" }}>
                <p className="story-text">
                  {feedbackData[`explanation_${lang}`]}
                </p>
              </div>

              <button
                className="btn-primary"
                onClick={handleNextAfterFeedback}
                disabled={loading}
              >
                {currentIdx + 1 < challengeList.length
                  ? t.nextScenarioBtn
                  : t.showFingerprintBtn}
              </button>
            </div>
          )}

          {/* 5. لوحة الداش بورد النهائية */}
          {step === "results" && summaryData && (
            <Dashboard
              data={summaryData}
              lang={lang}
              onRestart={handleRestart}
            />
          )}
        </div>
      </div>
    </>
  );
}
