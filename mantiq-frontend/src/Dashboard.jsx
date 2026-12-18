import React, { useState } from "react";

const COLORS = {
  bg: "#FAF6F0",
  maroon: "#5C1A1B",
  rust: "#C85A32",
  gold: "#C59B27",
  ink: "#2B1B17",
  muted: "#766B65",
  white: "#FFFFFF",
  border: "#E9DED2",
};

const DASH_TEXT = {
  ar: {
    reportTitle: (name) => `التقرير المعرفي: ${name}`,
    reportSubtitle: "تحليل شامل لأنماط تفكيرك السببي وسرعة قراراتك وثقتك",
    kpiAccuracy: "دقة التفسير السببي",
    kpiIllusion: "مؤشر الوهم السببي",
    kpiAvgTime: "متوسط زمن القرار",
    kpiStyle: "نمط اتخاذ القرار",
    secUnit: (v) => `${v} ث`,
    radarTitle: "الرادار المعرفي",
    radarAxes: [
      "التمييز السببي",
      "مقاومة الوهم",
      "الحذر والتأني",
      "سرعة المعالجة",
      "مرونة المعتقد",
    ],
    hesitationTitle: "التردد ومستوى الثقة",
    types: {
      true_cause: "سبب حقيقي",
      confounder: "متغير خفي",
      coincidence: "صدفة",
    },
    legendTime: "زمن القرار (ثانية)",
    legendConf: "نسبة الثقة %",
    timeLonger: (pct) =>
      `استغرق قرارك وقتاً أطول بنسبة ${pct}% في مواقف المتغير الخفي مقارنة بمواقف السبب الحقيقي.`,
    timeShorter: (pct) =>
      `استغرق قرارك وقتاً أقل بنسبة ${pct}% في مواقف المتغير الخفي مقارنة بمواقف السبب الحقيقي.`,
    timeSimilar:
      "كان زمن قرارك متقارباً بين مواقف المتغير الخفي ومواقف السبب الحقيقي.",
    notEnoughData: "لا تتوفر بيانات كافية للمقارنة بين أنواع المواقف.",
    benchmarkTitle: "مقارنة أداء النماذج",
    benchmarkPending: "تظهر مقارنة النماذج بعد إتمام مرحلة التنبؤ.",
    baselinePending: "نموذج الانحدار اللوجستي لم يُضف بعد، لذلك لا تتوفر مقارنة.",
    phase2AccTitle: "دقة التنبؤ في المرحلة الثانية",
    bayesianLabel: "النموذج البايزي",
    logisticLabel: "الانحدار اللوجستي",
    cumulativeTitle: "الدقة التراكمية للنموذج المعرفي",
    questionAxis: "رقم السؤال",
    diagnosisTitle: "تشخيصك المعرفي الشخصي",
    diagOverconfHigh:
      "تميل إلى الثقة الزائدة في استنتاجاتك، حتى في المواقف المضللة.",
    diagOverconfLow:
      "دقتك الفعلية أعلى مما تتوقع، وتميل إلى تقليل تقدير ثقتك بنفسك.",
    diagOverconfBalanced:
      "في المتوسط، مستوى ثقتك متوازن وقريب جداً من دقتك الفعلية.",
    diagIllusionHigh:
      "غالباً ما فسّرت الارتباط المضلل أو الصدفة على أنها علاقة سببية.",
    diagIllusionMed:
      "وقعت أحياناً في فخ الوهم السببي. اسأل نفسك دائماً: هل يوجد عامل ثالث خفي؟",
    diagIllusionLow:
      "نجحت بشكل ممتاز في مقاومة الأوهام السببية في هذه المواقف.",
    diagHesitationSpike:
      "المواقف المضللة استغرقت منك وقت تفكير أطول بوضوح من المواقف المباشرة.",
    qualityTitle: "جودة التحليل الزمني:",
    qualityNote: (count, status) =>
      status === "fallback"
        ? "تعذر حساب نموذج التردد الكامل؛ استُخدم تقدير احتياطي، ويُنصح بإكمال المزيد من المحاولات."
        : `تمت مراجعة أزمنة الاستجابة واستبعاد ${count} محاولة غير طبيعية أو مشتتة من حسابات التردد لضمان دقة المؤشر.`,
    downloadCsv: "تحميل بيانات الجلسة (CSV)",
    restartBtn: "إعادة التجربة من البداية",
    stylesMap: {
      "سريع وحدسي": "سريع وحدسي",
      متوازن: "متوازن",
      "متأني وحذر": "متأني وحذر",
      "متردد تحت الغموض": "متردد تحت الغموض",
    },
  },
  en: {
    reportTitle: (name) => `Cognitive Report: ${name}`,
    reportSubtitle:
      "Comprehensive analysis of your causal reasoning, decision speed, and confidence",
    kpiAccuracy: "Causal accuracy",
    kpiIllusion: "Causal illusion score",
    kpiAvgTime: "Avg. decision time",
    kpiStyle: "Decision style",
    secUnit: (v) => `${v} s`,
    radarTitle: "Cognitive radar",
    radarAxes: [
      "Causal discernment",
      "Illusion resistance",
      "Caution",
      "Processing speed",
      "Belief flexibility",
    ],
    hesitationTitle: "Hesitation and confidence",
    types: {
      true_cause: "True cause",
      confounder: "Confounder",
      coincidence: "Coincidence",
    },
    legendTime: "Decision time (s)",
    legendConf: "Confidence %",
    timeLonger: (pct) =>
      `Your decision time was ${pct}% longer on confounder scenarios than on true-cause ones.`,
    timeShorter: (pct) =>
      `You spent ${pct}% less time on confounder scenarios than on true-cause ones.`,
    timeSimilar:
      "Your decision time was similar for confounder and true-cause scenarios.",
    notEnoughData: "Not enough data to compare scenario types.",
    benchmarkTitle: "Model benchmark",
    benchmarkPending: "The model comparison appears after the prediction phase.",
    baselinePending: "The Logistic Regression baseline is not connected yet, so no comparison is shown.",
    phase2AccTitle: "Phase 2 prediction accuracy",
    bayesianLabel: "Bayesian",
    logisticLabel: "Logistic Regression",
    cumulativeTitle: "Cognitive model cumulative accuracy",
    questionAxis: "Question number",
    diagnosisTitle: "Your personal diagnosis",
    diagOverconfHigh:
      "You tend to be overconfident in your conclusions, even in misleading situations.",
    diagOverconfLow:
      "You are more accurate than you think, and tend to underrate your confidence.",
    diagOverconfBalanced:
      "On average, your confidence is close to your actual accuracy.",
    diagIllusionHigh:
      "You often saw causation in confounder or coincidence scenarios.",
    diagIllusionMed:
      "You sometimes fell for causal illusions. Ask yourself: is there a third factor?",
    diagIllusionLow:
      "You resisted causal illusions well in these scenarios.",
    diagHesitationSpike:
      "Misleading situations took you clearly longer than clear ones.",
    qualityTitle: "Timing Data Quality:",
    qualityNote: (count, status) =>
      status === "fallback"
        ? "The full timing model could not be calculated; a fallback estimate is shown. Completing more trials is recommended."
        : `Response times were audited and ${count} anomalous or distracted trial(s) were excluded from hesitation calculations.`,
    downloadCsv: "Download session data (CSV)",
    restartBtn: "Restart Experience",
    stylesMap: {
      "سريع وحدسي": "Fast, intuitive",
      متوازن: "Balanced",
      "متأني وحذر": "Careful",
      "متردد تحت الغموض": "Hesitant",
    },
  },
};

function RadarChart({ bayesian, ddm, labels }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const values = [
    bayesian?.causal_discernment ?? 0,
    bayesian?.illusion_resistance ?? 0,
    ddm?.caution_score ?? 0,
    ddm?.processing_speed ?? 0,
    bayesian?.belief_flexibility ?? 0,
  ];

  const cx = 190;
  const cy = 155;
  const maxR = 95;
  const levels = [20, 40, 60, 80, 100];

  const getPoint = (index, val) => {
    const angle = (Math.PI * 2 * index) / 5 - Math.PI / 2;
    const r = (Math.max(0, Math.min(100, val)) / 100) * maxR;
    return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
  };

  const dataPoints = values.map((v, i) => getPoint(i, v));
  const polygonStr = dataPoints.map((p) => p.join(",")).join(" ");

  return (
    <div style={{ textAlign: "center" }}>
      <svg viewBox="0 0 380 315" style={{ width: "100%", maxWidth: 380 }}>
        {/* الشبكة الخماسية */}
        {levels.map((lvl) => {
          const pts = [0, 1, 2, 3, 4]
            .map((i) => getPoint(i, lvl).join(","))
            .join(" ");
          return (
            <polygon
              key={lvl}
              points={pts}
              fill="none"
              stroke="#E2D5C8"
              strokeWidth="1"
            />
          );
        })}

        {/* المحاور والنصوص */}
        {[0, 1, 2, 3, 4].map((i) => {
          const [endX, endY] = getPoint(i, 100);
          const [lblX, lblY] = getPoint(i, 124);
          return (
            <g key={i}>
              <line
                x1={cx}
                y1={cy}
                x2={endX}
                y2={endY}
                stroke="#E2D5C8"
                strokeWidth="1"
              />
              <text
                x={lblX}
                y={lblY}
                textAnchor="middle"
                dominantBaseline="middle"
                fill={COLORS.ink}
                fontSize="11.5"
                fontWeight="700"
              >
                {labels[i]}
              </text>
            </g>
          );
        })}

        {/* مضلع البيانات */}
        <polygon
          points={polygonStr}
          fill="rgba(200, 90, 50, 0.30)"
          stroke={COLORS.maroon}
          strokeWidth="2.5"
        />

        {/* نقاط البيانات التفاعلية */}
        {dataPoints.map(([px, py], i) => (
          <g
            key={i}
            style={{ cursor: "pointer" }}
            onMouseEnter={() => setHoveredIdx(i)}
            onMouseLeave={() => setHoveredIdx(null)}
          >
            <circle
              cx={px}
              cy={py}
              r={hoveredIdx === i ? 7 : 5}
              fill={COLORS.maroon}
              stroke={COLORS.white}
              strokeWidth="2"
            />
            {hoveredIdx === i && (
              <g>
                <rect
                  x={px - 22}
                  y={py - 28}
                  width="44"
                  height="20"
                  rx="6"
                  fill={COLORS.maroon}
                />
                <text
                  x={px}
                  y={py - 15}
                  textAnchor="middle"
                  fill={COLORS.white}
                  fontSize="11"
                  fontWeight="800"
                >
                  {Math.round(values[i])}
                </text>
              </g>
            )}
          </g>
        ))}
      </svg>
    </div>
  );
}

function HesitationConfidenceChart({ metrics, t }) {
  const keys = ["true_cause", "confounder", "coincidence"];
  const rt = metrics?.rt_by_type || {};
  const conf = metrics?.conf_by_type || {};

  const times = keys.map((k) => Number(rt[k] ?? 0));
  const confs = keys.map((k) => Number((conf[k] ?? 0) * 100));
  const maxTime = Math.max(...times, 5) * 1.25;

  const width = 370;
  const height = 250;
  const padL = 38;
  const padR = 38;
  const padT = 25;
  const padB = 45;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const barColors = [COLORS.gold, COLORS.rust, COLORS.gold];

  const getX = (i) => padL + (plotW / 3) * (i + 0.5);
  const getBarY = (val) => padT + plotH - (val / maxTime) * plotH;
  const getLineY = (pct) => padT + plotH - (Math.min(100, pct) / 100) * plotH;

  const linePoints = confs.map((c, i) => `${getX(i)},${getLineY(c)}`).join(" ");

  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} style={{ width: "100%" }}>
        {/* خطوط أفقية */}
        {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
          const y = padT + plotH * (1 - ratio);
          return (
            <g key={idx}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke="#EAE0D5"
                strokeWidth="1"
              />
              <text
                x={padL - 6}
                y={y + 4}
                textAnchor="end"
                fontSize="10"
                fill={COLORS.muted}
              >
                {(maxTime * ratio).toFixed(1)}s
              </text>
              <text
                x={width - padR + 6}
                y={y + 4}
                textAnchor="start"
                fontSize="10"
                fill={COLORS.maroon}
              >
                {Math.round(ratio * 100)}%
              </text>
            </g>
          );
        })}

        {/* الأعمدة (زمن القرار) */}
        {times.map((val, i) => {
          const cx = getX(i);
          const barW = 36;
          const topY = getBarY(val);
          return (
            <g key={keys[i]}>
              <rect
                x={cx - barW / 2}
                y={topY}
                width={barW}
                height={padT + plotH - topY}
                rx="6"
                fill={barColors[i]}
                opacity="0.9"
              />
              <text
                x={cx}
                y={topY - 5}
                textAnchor="middle"
                fontSize="10.5"
                fontWeight="700"
                fill={COLORS.ink}
              >
                {val.toFixed(1)}s
              </text>
              <text
                x={cx}
                y={height - 15}
                textAnchor="middle"
                fontSize="11.5"
                fontWeight="700"
                fill={COLORS.ink}
              >
                {t.types[keys[i]]}
              </text>
            </g>
          );
        })}

        {/* خط الثقة */}
        <polyline
          fill="none"
          stroke={COLORS.maroon}
          strokeWidth="3"
          points={linePoints}
        />
        {confs.map((c, i) => (
          <g key={i}>
            <circle
              cx={getX(i)}
              cy={getLineY(c)}
              r="5.5"
              fill={COLORS.maroon}
              stroke={COLORS.white}
              strokeWidth="2"
            />
          </g>
        ))}
      </svg>

      {/* مفتاح الرسم */}
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          gap: "1.2rem",
          fontSize: "0.85rem",
          fontWeight: 700,
          marginTop: "0.2rem",
        }}
      >
        <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span
            style={{
              width: 12,
              height: 12,
              borderRadius: 3,
              background: COLORS.rust,
              display: "inline-block",
            }}
          />
          {t.legendTime}
        </span>
        <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span
            style={{
              width: 14,
              height: 3,
              background: COLORS.maroon,
              display: "inline-block",
            }}
          />
          {t.legendConf}
        </span>
      </div>
    </div>
  );
}

function ModelBenchmarkCharts({ comparison, t }) {
  const rawHistory =
    comparison?.prediction_history || comparison?.bayesian_history || [];
  const hits = rawHistory.map((item) => {
    if (typeof item === "object" && item !== null) {
      return Boolean(
        item.is_match ?? item.correct ?? item.is_correct ?? item.was_correct
      );
    }
    return Boolean(item);
  });

  const baseline = comparison?.baseline_accuracy;
  const hasBaseline = baseline !== undefined && baseline !== null;

  if (!hits.length) {
    return (
      <div
        style={{
          background: "#F4EFEA",
          border: `1px solid ${COLORS.border}`,
          borderRadius: 14,
          padding: "1rem",
          color: COLORS.maroon,
          fontWeight: 700,
        }}
      >
        {t.benchmarkPending}
      </div>
    );
  }

  const bayesAcc = (hits.filter(Boolean).length / hits.length) * 100;
  const baseAcc = hasBaseline ? Number(baseline) * 100 : null;
  const barX = hasBaseline ? 85 : 142;

  // حساب الدقة التراكمية
  const running = hits.map(
    (_, idx) =>
      (hits.slice(0, idx + 1).filter(Boolean).length / (idx + 1)) * 100
  );

  // أبعاد رسم المنحنى التراكمي
  const w = 360;
  const h = 230;
  const pL = 38;
  const pR = 20;
  const pT = 22;
  const pB = 38;
  const plotW = w - pL - pR;
  const plotH = h - pT - pB;

  const getLineX = (i) =>
    hits.length === 1
      ? pL + plotW / 2
      : pL + (i / (hits.length - 1)) * plotW;
  const getLineY = (v) => pT + plotH - (v / 100) * plotH;

  const polyPoints = running
    .map((v, i) => `${getLineX(i)},${getLineY(v)}`)
    .join(" ");

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))",
        gap: "1.1rem",
      }}
    >
      {/* الرسم الأيسر: مقارنة النموذج البايزي مع الانحدار اللوجستي */}
      <div className="card">
        <h4
          style={{
            color: COLORS.maroon,
            fontSize: "1.02rem",
            marginBottom: "0.8rem",
            textAlign: "center",
          }}
        >
          {t.phase2AccTitle}
        </h4>
        <svg viewBox="0 0 340 230" style={{ width: "100%" }}>
          {[0, 25, 50, 75, 100].map((v) => {
            const y = 25 + 160 * (1 - v / 100);
            return (
              <g key={v}>
                <line
                  x1="40"
                  y1={y}
                  x2="310"
                  y2={y}
                  stroke="#EAE0D5"
                  strokeWidth="1"
                />
                <text
                  x="34"
                  y={y + 4}
                  textAnchor="end"
                  fontSize="10"
                  fill={COLORS.muted}
                >
                  {v}%
                </text>
              </g>
            );
          })}

          {/* عمود النموذج البايزي */}
          <rect
            x={barX}
            y={25 + 160 * (1 - bayesAcc / 100)}
            width="56"
            height={160 * (bayesAcc / 100)}
            rx="8"
            fill={COLORS.maroon}
          />
          <text
            x={barX + 28}
            y={18 + 160 * (1 - bayesAcc / 100)}
            textAnchor="middle"
            fontSize="12"
            fontWeight="800"
            fill={COLORS.maroon}
          >
            {Math.round(bayesAcc)}%
          </text>
          <text
            x={barX + 28}
            y="206"
            textAnchor="middle"
            fontSize="11.5"
            fontWeight="700"
            fill={COLORS.ink}
          >
            {t.bayesianLabel}
          </text>

          {hasBaseline && (
            <>
          {/* عمود الانحدار اللوجستي */}
          <rect
            x="200"
            y={25 + 160 * (1 - baseAcc / 100)}
            width="56"
            height={160 * (baseAcc / 100)}
            rx="8"
            fill={COLORS.gold}
          />
          <text
            x="228"
            y={18 + 160 * (1 - baseAcc / 100)}
            textAnchor="middle"
            fontSize="12"
            fontWeight="800"
            fill={COLORS.ink}
          >
            {Math.round(baseAcc)}%
          </text>
          <text
            x="228"
            y="206"
            textAnchor="middle"
            fontSize="11.5"
            fontWeight="700"
            fill={COLORS.ink}
          >
            {t.logisticLabel}
          </text>
            </>
          )}
        </svg>
        {!hasBaseline && (
          <p style={{ textAlign: "center", fontSize: "0.85rem", color: COLORS.muted }}>
            {t.baselinePending}
          </p>
        )}
      </div>

      {/* الرسم الأيمن: الدقة التراكمية */}
      <div className="card">
        <h4
          style={{
            color: COLORS.maroon,
            fontSize: "1.02rem",
            marginBottom: "0.8rem",
            textAlign: "center",
          }}
        >
          {t.cumulativeTitle}
        </h4>
        <svg viewBox={`0 0 ${w} ${h}`} style={{ width: "100%" }}>
          {[0, 25, 50, 75, 100].map((v) => {
            const y = getLineY(v);
            return (
              <g key={v}>
                <line
                  x1={pL}
                  y1={y}
                  x2={w - pR}
                  y2={y}
                  stroke="#EAE0D5"
                  strokeWidth="1"
                />
                <text
                  x={pL - 6}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="10"
                  fill={COLORS.muted}
                >
                  {v}%
                </text>
              </g>
            );
          })}

          <polyline
            fill="none"
            stroke={COLORS.rust}
            strokeWidth="3"
            points={polyPoints}
          />

          {running.map((v, i) => (
            <g key={i}>
              <circle
                cx={getLineX(i)}
                cy={getLineY(v)}
                r="5"
                fill={COLORS.rust}
                stroke={COLORS.white}
                strokeWidth="2"
              />
              <text
                x={getLineX(i)}
                y={h - 14}
                textAnchor="middle"
                fontSize="10.5"
                fontWeight="700"
                fill={COLORS.ink}
              >
                Q{i + 1}
              </text>
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
}

export default function Dashboard({ data, lang = "ar", onRestart }) {
  const t = DASH_TEXT[lang];
  const m = data?.behavioral_metrics || {};
  const bayesian = data?.bayesian_profile || {};
  const ddm = data?.ddm_profile || {};
  const comparison = data?.comparison_data || {};
  const excludedTrials = m.excluded_rt_trials ?? 0;
  const ddmStatus = m.ddm_status ?? "ok";

  // حساب رسالة مقارنة الزمن بين المتغير الخفي والسبب الحقيقي
  const getTimeMessage = () => {
    const rt = m.rt_by_type || {};
    const hidden = rt.confounder;
    const clear = rt.true_cause;
    if (!hidden || !clear) return t.notEnoughData;
    const change = ((hidden - clear) / clear) * 100;
    if (change > 5) return t.timeLonger(Math.round(change));
    if (change < -5) return t.timeShorter(Math.round(-change));
    return t.timeSimilar;
  };

  // استنتاج التشخيص الشخصي
  const getDiagnosisNotes = () => {
    const notes = [];
    const over = m.overconfidence_index ?? 0;
    if (over > 0.15) notes.push(t.diagOverconfHigh);
    else if (over < -0.15) notes.push(t.diagOverconfLow);
    else notes.push(t.diagOverconfBalanced);

    const illusion = m.causal_illusion_score ?? 0;
    if (illusion > 0.5) notes.push(t.diagIllusionHigh);
    else if (illusion > 0.25) notes.push(t.diagIllusionMed);
    else notes.push(t.diagIllusionLow);

    if ((ddm.hesitation_spike_ratio ?? 1) > 1.25) {
      notes.push(t.diagHesitationSpike);
    }
    return notes;
  };

  // تصدير بيانات الجلسة بصيغة CSV تدعم العربي في Excel
  const handleDownloadCsv = () => {
    const rows = data?.session_rows || [];
    if (!rows.length) return;
    const headers = Object.keys(rows[0]);
    const csvLines = [
      headers.join(","),
      ...rows.map((row) =>
        headers.map((h) => JSON.stringify(row[h] ?? "")).join(",")
      ),
    ];
    const bom = "\uFEFF";
    const blob = new Blob([bom + csvLines.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `mantiq_session_${data.user_name || "user"}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const rawStyle = ddm.decision_style || "متوازن";
  const displayStyle = t.stylesMap[rawStyle] || rawStyle;

  return (
    <div className="fade-in">
      {/* عنوان التقرير */}
      <div className="hero-box" style={{ padding: "2rem 1.8rem" }}>
        <h1 className="hero-title" style={{ fontSize: "2.1rem" }}>
          {t.reportTitle(data?.user_name || "")}
        </h1>
        <p className="hero-subtitle">{t.reportSubtitle}</p>
      </div>

      {/* الصف الأول: 4 بطاقات KPIs بحد علوي ذهبي */}
      <div className="stats-grid">
        <div
          className="stat-card"
          style={{ borderTop: `4px solid ${COLORS.gold}` }}
        >
          <div className="stat-label">{t.kpiAccuracy}</div>
          <div className="stat-value" style={{ color: COLORS.maroon }}>
            {Math.round((m.overall_accuracy ?? 0) * 100)}%
          </div>
        </div>

        <div
          className="stat-card"
          style={{ borderTop: `4px solid ${COLORS.gold}` }}
        >
          <div className="stat-label">{t.kpiIllusion}</div>
          <div className="stat-value" style={{ color: COLORS.maroon }}>
            {Math.round((m.causal_illusion_score ?? 0) * 100)}%
          </div>
        </div>

        <div
          className="stat-card"
          style={{ borderTop: `4px solid ${COLORS.gold}` }}
        >
          <div className="stat-label">{t.kpiAvgTime}</div>
          <div className="stat-value" style={{ color: COLORS.maroon }}>
            {t.secUnit((m.avg_rt_overall ?? 0).toFixed(1))}
          </div>
        </div>

        <div
          className="stat-card"
          style={{ borderTop: `4px solid ${COLORS.gold}` }}
        >
          <div className="stat-label">{t.kpiStyle}</div>
          <div
            className="stat-value"
            style={{
              color: COLORS.maroon,
              fontSize: "1.35rem",
              marginTop: "0.45rem",
            }}
          >
            {displayStyle}
          </div>
        </div>
      </div>

      {/* الصف الثاني: الرادار المعرفي + التردد ومستوى الثقة */}
      <div className="compare-grid" style={{ marginTop: "1.6rem" }}>
        <div className="card">
          <h3 className="section-heading">{t.radarTitle}</h3>
          <RadarChart bayesian={bayesian} ddm={ddm} labels={t.radarAxes} />
        </div>

        <div className="card">
          <h3 className="section-heading">{t.hesitationTitle}</h3>
          <HesitationConfidenceChart metrics={m} t={t} />
          <p
            style={{
              marginTop: "0.9rem",
              fontSize: "0.94rem",
              color: COLORS.ink,
              background: "#FAF6F0",
              padding: "0.65rem 0.9rem",
              borderRadius: 10,
            }}
          >
            {getTimeMessage()}
          </p>
        </div>
      </div>

      {/* الصف الثالث: مقارنة النماذج */}
      <div style={{ marginTop: "1.8rem" }}>
        <h3 className="section-heading">{t.benchmarkTitle}</h3>
        <ModelBenchmarkCharts comparison={comparison} t={t} />
      </div>

      {/* الصف الرابع: التشخيص المعرفي الشخصي */}
      <div style={{ marginTop: "1.8rem" }}>
        <h3 className="section-heading">{t.diagnosisTitle}</h3>
        <div
          style={{
            background: COLORS.white,
            color: COLORS.ink,
            borderInlineStart: `6px solid ${COLORS.rust}`,
            borderRadius: 14,
            padding: "1.2rem 1.4rem",
            boxShadow: "0 5px 18px rgba(66, 42, 32, 0.04)",
          }}
        >
          {getDiagnosisNotes().map((note, idx) => (
            <p key={idx} style={{ margin: "0.45rem 0", fontWeight: 600 }}>
              • {note}
            </p>
          ))}
        </div>

        {/* ملاحظة جودة التحليل الزمني */}
        <div
          style={{
            marginTop: "0.9rem",
            background: "#FFF8E8",
            border: "1px solid #EBD399",
            color: "#6B4E00",
            borderRadius: 12,
            padding: "0.85rem 1.1rem",
            fontSize: "0.94rem",
            fontWeight: 600,
          }}
        >
          <strong>{t.qualityTitle}</strong>{" "}
          {t.qualityNote(excludedTrials, ddmStatus)}
        </div>
      </div>

      {/* أزرار التحكم: تحميل CSV وإعادة التجربة */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: "1rem",
          marginTop: "2rem",
        }}
      >
        <button
          onClick={handleDownloadCsv}
          style={{
            background: COLORS.white,
            color: COLORS.maroon,
            border: `2px solid ${COLORS.maroon}`,
            borderRadius: 14,
            padding: "0.85rem 1.2rem",
            fontFamily: "inherit",
            fontSize: "1rem",
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          {t.downloadCsv}
        </button>

        <button className="btn-primary" onClick={onRestart}>
          {t.restartBtn}
        </button>
      </div>
    </div>
  );
}