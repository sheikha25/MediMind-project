import { useEffect, useState } from "react";
import {
  getCachedAchievements,
  fetchAchievements,
} from "./achievementData";
import Header from "./Header";
import { useSelector } from "react-redux";
import {
  Sparkles, ShieldCheck, Flame, Award, Flag, Shield, Crown, Pill, CalendarCheck2, HeartPulse,
  LockKeyhole, Check, Trophy, TrendingUp,
} from "lucide-react";
import AchievementOnboarding from "./AchievementOnboarding";

const badgeDesigns = {
  little_healer: { Icon: Pill, color: "#3C78C5", light: "#B9DDFF", dark: "#17396F" },
  routine_guardian: { Icon: CalendarCheck2, color: "#238E99", light: "#B4F4E9", dark: "#104C60" },
  streak_royalty: { Icon: Flame, color: "#8062BC", light: "#E6C8FF", dark: "#42236F" },
  medication_master: { Icon: HeartPulse, color: "#2C9E8E", light: "#AEF3D7", dark: "#13564E" },
  monthly_champion: { Icon: CalendarCheck2, color: "#5179BF", light: "#C8DEFF", dark: "#23416D" },
  dedication_legend: { Icon: Shield, color: "#D69A26", light: "#FFE69B", dark: "#7E460C" },
};

// Decorative SVG badge: custom artwork, no external image files needed.
// Names and unlocking logic continue to come from the existing backend.
const AchievementBadgeArt = ({ badge, design }) => {
  const id = badge.id;
  const Icon = design.Icon;
  const golden = id === "dedication_legend";
  const gradientId = `mm-shield-${id}`;
  const innerId = `mm-inset-${id}`;
  const metalId = `mm-metal-${id}`;

  return (
    <span className={`mm-badge-art ${badge.unlocked ? "is-unlocked" : "is-locked"} ${golden ? "is-golden" : ""}`}>
      <svg viewBox="0 0 156 158" className="mm-badge-svg" aria-hidden="true">
        <defs>
          <linearGradient id={metalId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="23%" stopColor={golden ? "#FFF3C5" : "#DFE9FA"} />
            <stop offset="48%" stopColor={golden ? "#CE9228" : "#849CB7"} />
            <stop offset="78%" stopColor={golden ? "#FFF8DA" : "#EAF4FF"} />
            <stop offset="100%" stopColor={golden ? "#AD721E" : "#8A9CAD"} />
          </linearGradient>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={design.light} />
            <stop offset="33%" stopColor={design.color} />
            <stop offset="100%" stopColor={design.dark} />
          </linearGradient>
          <linearGradient id={innerId} x1="0" y1="0" x2="0.8" y2="1">
            <stop offset="0%" stopColor={design.color} />
            <stop offset="100%" stopColor={design.dark} />
          </linearGradient>
        </defs>
        {/* Decorative laurel branches behind the central shield */}
        <g fill={golden ? "#DEB15C" : "#B7C6D8"} stroke={golden ? "#996A24" : "#7691AF"} strokeWidth="0.7" opacity=".95">
          {Array.from({ length: 5 }, (_, i) => (
            <g key={i}>
              <ellipse cx={28 - i * 2} cy={57 + i * 12} rx="6" ry="14" transform={`rotate(${-39 + i * 6} ${28 - i * 2} ${57 + i * 12})`} />
              <ellipse cx={128 + i * 2} cy={57 + i * 12} rx="6" ry="14" transform={`rotate(${39 - i * 6} ${128 + i * 2} ${57 + i * 12})`} />
            </g>
          ))}
        </g>
        {/* Multi-layer shield: bevel, body, inset, and shine */}
        <path d="M78 8 L130 38 L129 91 Q125 116 78 145 Q31 116 27 91 L26 38 Z" fill={`url(#${metalId})`} stroke={golden ? "#9C671D" : "#7393B8"} strokeWidth="2.2" />
        <path d="M78 17 L121 43 L120 88 Q117 108 78 134 Q39 108 36 88 L35 43 Z" fill={`url(#${gradientId})`} stroke={golden ? "#FFECC0" : "#E8F5FF"} strokeWidth="2.2" />
        <path d="M78 26 L112 47 L111 85 Q109 103 78 124 Q47 103 45 85 L44 47 Z" fill={`url(#${innerId})`} stroke={golden ? "#FFE49C" : "#A8D7FF"} strokeOpacity=".85" strokeWidth="1.4" />
        <path d="M44 47 L78 26 L112 47 L112 53 Q78 42 44 69 Z" fill="#ffffff" opacity=".16" />
        <path d="M78 12 L125 40 L124 89" fill="none" stroke="#ffffff" strokeOpacity=".65" strokeWidth="2" />
        <path d="M47 98 Q60 113 78 125" fill="none" stroke="#ffffff" strokeOpacity=".20" strokeWidth="2" />
        <path d="M78 36 L81 43 L88 46 L81 49 L78 56 L75 49 L68 46 L75 43 Z" fill="#ffffff" opacity=".85" />
        {golden && <path d="M53 22 L59 8 L71 18 L78 3 L86 18 L97 8 L103 22 Z" fill="#F7D06A" stroke="#9E6B25" strokeWidth="1.5" />}
        {/* Banner base, no baked-in badge names */}
        <path d="M14 112 Q78 101 142 112 L135 133 Q78 121 21 133 Z" fill={`url(#${metalId})`} stroke={golden ? "#B37C25" : "#849EB8"} strokeWidth="1.6" />
        <path d="M26 116 Q78 109 130 116 L127 126 Q78 119 29 126 Z" fill={design.color} opacity=".92" />
        <path d="M16 121 L7 130 L25 134 L27 125 Z" fill={design.dark} />
        <path d="M140 121 L149 130 L131 134 L129 125 Z" fill={design.dark} />
        <circle cx="78" cy="135" r="6" fill={golden ? "#FFE29C" : "#EAF6FF"} stroke={design.color} strokeWidth="2" />
      </svg>
      <span className="mm-badge-art-symbol"><Icon size={40} strokeWidth={1.8} aria-hidden="true" /></span>
      {!badge.unlocked && <span className="mm-lock"><LockKeyhole size={14} aria-hidden="true" /></span>}
    </span>
  );
};

const AchievementJourney = () => {
  const user = useSelector((state) => state.user.user);
  const [language, setLanguage] = useState(
    () => localStorage.getItem("medimindLanguage") || "en"
  );
  const [achievements, setAchievements] = useState(
    () => getCachedAchievements(user?.email)?.achievements || []
  );

  const [metrics, setMetrics] = useState(
    () => getCachedAchievements(user?.email)?.metrics || {}
  );

  const [loading, setLoading] = useState(
    () => !getCachedAchievements(user?.email)
  );
  const [error, setError] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [enabled, setEnabled] = useState(true);
  const [journeyChoice, setJourneyChoice] = useState(null);
  const [showMemoryTricks, setShowMemoryTricks] = useState(false);

  const isArabic = language === "ar";
  const t = (en, ar) => (isArabic ? ar : en);
  const preferenceKey = user?.email
    ? `medimindGamification:${user.email.trim().toLowerCase()}`
    : null;

  const journeyChoiceKey = user?.email
    ? `medimindAchievementJourney:${user.email.trim().toLowerCase()}`
    : null;

  useEffect(() => {
    setJourneyChoice(
      journeyChoiceKey
        ? localStorage.getItem(journeyChoiceKey)
        : null
    );
  }, [journeyChoiceKey]);

  useEffect(() => {
    const sync = () => setLanguage(localStorage.getItem("medimindLanguage") || "en");
    window.addEventListener("medimind-language-change", sync);
    window.addEventListener("medimindLanguageChanged", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("medimind-language-change", sync);
      window.removeEventListener("medimindLanguageChanged", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);


  useEffect(() => {
    const syncAchievements = () => {
      if (!preferenceKey || !journeyChoiceKey) {
        setEnabled(false);
        setJourneyChoice(null);
        return;
      }

      const choice = localStorage.getItem(journeyChoiceKey);
      const savedPreference = localStorage.getItem(preferenceKey);

      setJourneyChoice(choice);
      setEnabled(
        choice === "joined" && savedPreference !== "false"
      );

      // Close the tips if achievements were disabled.
      if (choice !== "joined" || savedPreference === "false") {
        setShowMemoryTricks(false);
      }
    };

    syncAchievements();

    window.addEventListener(
      "medimind-gamification-change",
      syncAchievements
    );

    window.addEventListener("storage", syncAchievements);

    return () => {
      window.removeEventListener(
        "medimind-gamification-change",
        syncAchievements
      );

      window.removeEventListener(
        "storage",
        syncAchievements
      );
    };
  }, [preferenceKey, journeyChoiceKey]);


  useEffect(() => {
    let active = true;
    let receivedUpdate = false;

    setSelectedId(null);
    setError("");

    if (!user?.email) {
      setAchievements([]);
      setMetrics({});
      setLoading(false);
      return;
    }

    const email = user.email.trim().toLowerCase();

    const cached = getCachedAchievements(email);

    // Display cached achievements immediately.
    setAchievements(cached?.achievements || []);
    setMetrics(cached?.metrics || {});
    setLoading(!cached);

    const applyData = (data) => {
      if (
        !active ||
        !Array.isArray(data?.achievements)
      ) {
        return;
      }

      setAchievements(data.achievements);
      setMetrics(data.metrics || {});
      setError("");
      setLoading(false);
    };

    const syncAchievements = (event) => {
      const data = event.detail;

      if (
        data?.email?.trim().toLowerCase() !== email ||
        !Array.isArray(data.achievements) ||
        !data.metrics
      ) {
        return;
      }

      receivedUpdate = true;
      applyData(data);
    };

    window.addEventListener(
      "medimind-achievements-updated",
      syncAchievements
    );

    // Refresh silently in the background.
    fetchAchievements(email)
      .then((data) => {
        if (!receivedUpdate) {
          applyData(data);
        }
      })
      .catch((error) => {
        if (!active || receivedUpdate) return;

        console.error(
          "Achievement Journey error:",
          error
        );

        if (!cached) {
          setError("Unable to load achievements.");
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;

      window.removeEventListener(
        "medimind-achievements-updated",
        syncAchievements
      );
    };
  }, [user?.email]);



  const toggleGamification = (event) => {
    const next = event.target.checked;
    setEnabled(next);
    if (preferenceKey) localStorage.setItem(preferenceKey, String(next));
    window.dispatchEvent(new CustomEvent("medimind-gamification-change", {
      detail: { email: user?.email, enabled: next },
    }));
  };


  const saveJourneyChoice = (choice) => {
    if (!journeyChoiceKey || !preferenceKey) return;

    localStorage.setItem(journeyChoiceKey, choice);
    localStorage.setItem(
      preferenceKey,
      String(choice === "joined")
    );

    setJourneyChoice(choice);
    setEnabled(choice === "joined");
    setShowMemoryTricks(false);

    window.dispatchEvent(
      new CustomEvent("medimind-gamification-change", {
        detail: {
          email: user?.email,
          enabled: choice === "joined",
        },
      })
    );
  };

  const handleJoinJourney = () => {
    saveJourneyChoice("joined");
  };

  const handleDeclineJourney = () => {
    saveJourneyChoice("declined");
  };


  const earnedCount = achievements.filter((badge) => badge.unlocked).length;

  const journeyBadges = achievements.filter(
    (badge) => badge.id !== "monthly_champion"
  );

  const monthlyChampion = achievements.find(
    (badge) => badge.id === "monthly_champion"
  );
  const selectedBadge = achievements.find((badge) => badge.id === selectedId);
  const selectedDesign = selectedBadge
    ? badgeDesigns[selectedBadge.id] || badgeDesigns.little_healer
    : null;
  const nextBadge = achievements.find((badge) => !badge.unlocked);
  const adherence = Number.isFinite(Number(metrics.adherencePercent))
    ? Math.min(100, Math.max(0, Number(metrics.adherencePercent)))
    : 0;
  const streak = Math.max(0, Number(metrics.currentTakenStreak) || 0);

  const progressValue = (badge) => {
    if (badge.unlocked) return 100;
    return Math.min(100, Math.max(0,
      ((Number(badge.progress) || 0) / Math.max(1, Number(badge.required) || 1)) * 100
    ));
  };
  const progressText = (badge) => {
    // These flags are yes/no qualifications, not continuous progress bars.
    if (["adherenceQualified", "monthlyQualified", "courseOrLongTermQualified"].includes(badge.metric)) {
      return badge.unlocked ? t("Completed", "مكتمل") : t("Not yet achieved", "لم يتحقق بعد");
    }
    return `${badge.progress || 0} / ${badge.required || 1}`;
  };
  const formatDate = (value) => {
    if (!value) return "";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString(
      isArabic ? "ar-OM" : "en-GB", { day: "numeric", month: "short", year: "numeric" }
    );
  };

  return (
    <>
      <Header />
      <section className="mm-achievements" dir={isArabic ? "rtl" : "ltr"}>
        <style>{`
        .mm-achievements { --mm-ink:#253650; --mm-muted:#62748c; --mm-panel:#fff; --mm-soft:#f4f8fd; --mm-line:#dce6f2; color:var(--mm-ink); width:100%; }
        .mm-achievements .mm-container { max-width:1050px; margin:0 auto; padding:26px 20px 45px; border:1px solid var(--mm-line); border-radius:20px; background:var(--mm-panel); }
        .mm-achievements .mm-top { display:flex; flex-wrap:wrap; justify-content:space-between; align-items:flex-start; gap:18px; }
        .mm-achievements h2 { font-size:clamp(22px,3vw,30px); color:var(--mm-ink); margin:0 0 8px; font-weight:750; }
        .mm-achievements p { color:var(--mm-muted); line-height:1.65; }
        .mm-achievements .mm-switch { display:flex; align-items:center; gap:10px; padding:11px 14px; background:var(--mm-soft); border:1px solid var(--mm-line); border-radius:12px; cursor:pointer; }
        .mm-achievements .mm-switch input { width:18px; height:18px; accent-color:#4389d5; cursor:pointer; }
        .mm-achievements .mm-stats { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:12px; margin:24px 0 30px; }
        .mm-achievements .mm-stat { background:var(--mm-soft); border:1px solid var(--mm-line); border-radius:15px; padding:17px; }
        .mm-achievements .mm-stat-label { display:flex; align-items:center; gap:7px; color:var(--mm-muted); font-size:13px; margin-bottom:8px; }
        .mm-achievements .mm-stat-number { font-size:26px; font-weight:750; }
        .mm-achievements .mm-bar { height:9px; border-radius:20px; background:var(--mm-line); overflow:hidden; margin-top:12px; }
        .mm-achievements .mm-bar-fill { height:100%; background:#4389d5; border-radius:20px; transition:width .25s ease; }
        .mm-achievements .mm-section-title { margin:0 0 8px; font-size:19px; font-weight:750; }
        .mm-achievements .mm-path { position:relative; max-width:720px; margin:30px auto 8px; isolation:isolate; }
        .mm-achievements .mm-road { position:absolute; inset:0; width:100%; height:100%; z-index:0; pointer-events:none; overflow:visible; }
        .mm-achievements .mm-stop { height:194px; position:relative; z-index:1; }
        .mm-achievements .mm-stop .mm-badge-btn { position:absolute; top:0; left:25%; transform:translateX(-50%); }
        .mm-achievements .mm-stop:nth-of-type(even):not(:last-child) .mm-badge-btn { left:75%; }
        .mm-achievements .mm-stop:last-child .mm-badge-btn { left:50%; }
        .mm-achievements .mm-badge-btn { background:none; border:0; color:inherit; display:flex; flex-direction:column; align-items:center; cursor:pointer; max-width:210px; width:100%; padding:0 6px; font:inherit; }
        .mm-achievements .mm-badge-btn:focus-visible { outline:3px solid #4389d5; outline-offset:3px; border-radius:12px; }
        .mm-achievements .mm-badge-art { display:block; position:relative; width:150px; height:153px; filter:drop-shadow(0 7px 7px rgba(19,48,94,.17)); transition:transform .22s ease,filter .22s ease; }
        .mm-achievements .mm-badge-btn:hover .mm-badge-art { transform:translateY(-5px) scale(1.045); filter:drop-shadow(0 10px 12px rgba(19,48,94,.25)); }
        .mm-achievements .mm-badge-art.is-golden { width:157px; height:159px; filter:drop-shadow(0 8px 12px rgba(192,136,35,.30)); }
        .mm-achievements .mm-badge-svg { display:block; width:100%; height:100%; }
        .mm-achievements .mm-badge-art-symbol { position:absolute; left:50%; top:49%; transform:translate(-50%,-50%); color:#F8FCFF; filter:drop-shadow(0 2px 2px rgba(0,20,55,.45)); }
        .mm-achievements .mm-badge-art.is-golden .mm-badge-art-symbol { color:#FFF5CC; }
        .mm-achievements .mm-badge-art.is-locked { filter:grayscale(1) opacity(.56); }
        .mm-achievements .mm-badge-art.is-locked:hover,
.mm-achievements .mm-badge-btn:hover .mm-badge-art.is-locked,
.mm-achievements .mm-badge-btn:focus-visible .mm-badge-art.is-locked {
  filter: grayscale(0) opacity(1)
    drop-shadow(0 8px 14px rgba(67, 137, 213, 0.35));

  transform: translateY(-5px) scale(1.05);
}
        .mm-achievements .mm-lock { position:absolute; right:14px; bottom:17px; display:grid; place-items:center; width:25px; height:25px; border-radius:50%; background:#F5F7FB; color:#65748D; border:1px solid #C7D0DD; box-shadow:0 2px 5px #172e4a24; }
        .mm-achievements .mm-name { margin-top:2px; font-weight:750; font-size:15px; line-height:1.25; text-align:center; }
        .mm-achievements .mm-status { color:var(--mm-muted); font-size:12px; margin-top:4px; display:inline-flex; align-items:center; justify-content:center; gap:4px; }
        .mm-achievements .mm-next { padding:16px; background:var(--mm-soft); border:1px solid var(--mm-line); border-radius:14px; margin-top:26px; }
        .mm-achievements .mm-disabled { text-align:center; background:var(--mm-soft); border:1px solid var(--mm-line); border-radius:15px; padding:32px 18px; margin-top:26px; }
        .mm-achievements .mm-overlay { position:fixed; inset:0; background:#0c2032aa; z-index:9999; display:flex; justify-content:center; align-items:center; padding:20px; }
        .mm-achievements .mm-dialog { width:100%; max-width:460px; max-height:90vh; overflow:auto; border-radius:18px; background:var(--mm-panel); color:var(--mm-ink); padding:25px; border:1px solid var(--mm-line); position:relative; text-align:center; }
        .mm-achievements .mm-close { position:absolute; top:10px; inset-inline-end:12px; background:none; color:var(--mm-ink); border:0; cursor:pointer; font-size:28px; }
        .mm-achievements .mm-dialog-icon { display:flex; justify-content:center; margin:10px 0 14px; }
        .mm-achievements .mm-action { background:#4389d5; color:white; border:0; border-radius:10px; padding:11px 18px; cursor:pointer; width:100%; margin-top:15px; }
        body.dark-theme .mm-achievements, body.dark-mode .mm-achievements { --mm-ink:#ecf3fc; --mm-muted:#c0d0e4; --mm-panel:#182b3d; --mm-soft:#243d55; --mm-line:#3d5770; }
        body.dark-theme .mm-achievements .mm-medal.gold, body.dark-mode .mm-achievements .mm-medal.gold { color:#80581b; }
        @media(max-width:630px) { .mm-achievements .mm-container { padding:18px 12px 32px; } .mm-achievements .mm-stats { grid-template-columns:1fr; } .mm-achievements .mm-stop { height:190px; } .mm-achievements .mm-badge-btn { max-width:165px; } .mm-achievements .mm-badge-art { width:128px; height:131px; } .mm-achievements .mm-badge-art.is-golden { width:135px; height:137px; } }
        @media(prefers-reduced-motion:reduce) { .mm-achievements * { transition:none!important; } }
      `}</style>

        <div className="mm-container">
          <div className="mm-top">
            <div>
              <h2>{t("My Achievements", "إنجازاتي")}</h2>
              <p style={{ margin: 0 }}>{t(
                "Celebrate your progress in following your prescribed medication schedule.",
                "احتفِ بتقدمك في الالتزام بجدول أدويتك الموصوف."
              )}</p>
            </div>

            {journeyChoice === "joined" && enabled && (
              <button
                type="button"
                onClick={() => setShowMemoryTricks(true)}
                style={{
                  background: "#1769E8",
                  color: "#fff",
                  border: "none",
                  borderRadius: "10px",
                  padding: "11px 18px",
                  cursor: "pointer",
                  fontWeight: 600,
                }}
              >
                💡 {t("Memory Tricks", "حيل للتذكّر")}
              </button>
            )}

          </div>


          {journeyChoice === null ? (
            <AchievementOnboarding
              language={language}
              onJoin={handleJoinJourney}
              onDecline={handleDeclineJourney}
            />
          ) : journeyChoice === "joined" &&
            enabled &&
            showMemoryTricks ? (
            <AchievementOnboarding
              key="memory-tricks"
              language={language}
              tipsOnly={true}
              onClose={() => setShowMemoryTricks(false)}
            />
          ) : !enabled ? (


            <div className="mm-disabled">
              <Trophy size={32} color="#729ACB" aria-hidden="true" />

              <h3 style={{ marginTop: 10 }}>
                {t(
                  "Achievements are hidden",
                  "الإنجازات مخفية"
                )}
              </h3>

              <p>
                {t(
                  "Your medication reminders and dose tracking continue as normal. You can enable achievements again from Settings.",
                  "ستستمر تذكيرات الأدوية وتسجيل الجرعات كالمعتاد. يمكنك تفعيل الإنجازات مجددًا من الإعدادات."
                )}
              </p>
            </div>

          ) : loading ? (
            <p role="status" style={{ marginTop: 24 }}>{t("Loading achievements...", "جارٍ تحميل الإنجازات...")}</p>
          ) : error ? (
            <p role="alert" style={{ marginTop: 24, color: "#d9534f" }}>{t(error, "تعذر تحميل الإنجازات.")}</p>
          ) : (
            <>
              <div className="mm-stats">
                <div className="mm-stat">
                  <div className="mm-stat-label"><TrendingUp size={16} />{t("Adherence (completed days)", "الالتزام (الأيام المكتملة)")}</div>
                  <div className="mm-stat-number">{adherence.toFixed(0)}%</div>
                  <div className="mm-bar" role="progressbar" aria-label={t("Medication adherence", "نسبة الالتزام بالأدوية")} aria-valuenow={adherence} aria-valuemin={0} aria-valuemax={100}>
                    <div className="mm-bar-fill" style={{ width: `${adherence}%` }} />
                  </div>
                  <div className="mm-status">{metrics.completedTakenDoses || 0} / {metrics.scheduledDoses || 0} {t("scheduled doses taken", "جرعات مجدولة مأخوذة")}</div>
                </div>
                <div className="mm-stat">
                  <div className="mm-stat-label"><CalendarCheck2 size={16} />{t("Current adherence streak", "سلسلة الالتزام الحالية")}</div>
                  <div className="mm-stat-number">{streak}</div>
                  <div className="mm-status">{t("successful scheduled days", "أيام علاجية مجدولة ناجحة")}</div>
                </div>
                <div className="mm-stat">
                  <div className="mm-stat-label"><Trophy size={16} />{t("Achievements unlocked", "الإنجازات المكتسبة")}</div>
                  <div className="mm-stat-number">{earnedCount} / {achievements.length}</div>
                  <div className="mm-bar" role="progressbar" aria-label={t("Badge progress", "تقدم الشارات")} aria-valuenow={earnedCount} aria-valuemin={0} aria-valuemax={achievements.length}>
                    <div className="mm-bar-fill" style={{ width: achievements.length ? `${earnedCount / achievements.length * 100}%` : "0%" }} />
                  </div>
                </div>
              </div>

              <h3 className="mm-section-title">{t("Your achievement journey", "مسار إنجازاتك")}</h3>

              <p style={{ marginTop: 0, lineHeight: 1.8 }}>
                {t(
                  "Every milestone celebrates your progress. Explore each badge and discover how to earn it based on your medication journey.",
                  "كل محطة تحتفي بتقدمك. استكشف الشارات واكتشف كيف تحصل عليها خلال رحلتك مع أدويتك."
                )}
              </p>

              <div className="mm-path">
                {journeyBadges.length === 5 && (
                  <svg
                    className="mm-road"
                    viewBox="0 0 100 970"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <path

                      d="M 25 75
   C 25 160, 75 175, 75 269
   S 25 361, 25 463
   S 75 555, 75 657
   S 50 750, 50 855"
                      fill="none"
                      stroke="var(--mm-line)"
                      strokeWidth="3"
                      strokeLinecap="round"
                      vectorEffect="non-scaling-stroke"
                    />
                    <path

                      d="M 25 75
   C 25 160, 75 175, 75 269
   S 25 361, 25 463
   S 75 555, 75 657
   S 50 750, 50 855"
                      fill="none"
                      stroke="#81a9d6"
                      strokeWidth="1.2"
                      strokeDasharray="5 8"
                      strokeLinecap="round"
                      vectorEffect="non-scaling-stroke"
                    />
                  </svg>
                )}
                {journeyBadges.map((badge, index) => {
                  const design = badgeDesigns[badge.id] || badgeDesigns.little_healer;
                  return (
                    <div className="mm-stop" key={badge.id}>
                      <button type="button" className="mm-badge-btn" onClick={() => setSelectedId(badge.id)} aria-label={isArabic ? badge.nameAr : badge.name}>
                        <AchievementBadgeArt badge={badge} design={design} />
                        <span className="mm-name">{isArabic ? badge.nameAr : badge.name}</span>
                        <span className="mm-status">{badge.unlocked ? <><Check size={12} /> {t("Unlocked", "مكتسب")}</> : t("Locked", "مقفل")}</span>
                      </button>

                    </div>
                  );
                })}
              </div>


              {monthlyChampion && (
                <div

                  style={{
                    marginTop: "40px",
                    marginBottom: "30px",
                    padding: "30px 24px 38px",
                    borderRadius: "20px",
                    border: "1px solid var(--mm-line)",
                    background: "var(--mm-soft)",
                    minHeight: "390px",
                    height: "auto",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    textAlign: "center",
                    overflow: "visible",
                  }}
                >
                  <h3 className="mm-section-title">
                    {t("Special Milestones", "إنجازات استثنائية")}
                  </h3>

                  <p style={{ color: "var(--mm-muted)", lineHeight: 1.7 }}>
                    {t(
                      "Special achievements for patients following longer medication plans.",
                      "إنجازات خاصة للمرضى الذين يتابعون خططًا علاجية طويلة المدى."
                    )}
                  </p>

                  <button
                    type="button"
                    onClick={() => setSelectedId(monthlyChampion.id)}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: "9px",
                      margin: "20px auto 0",
                      padding: "12px",
                      background: "transparent",
                      border: "none",
                      color: "var(--mm-ink)",
                      cursor: "pointer",
                      font: "inherit",
                    }}
                  >
                    <AchievementBadgeArt
                      badge={monthlyChampion}
                      design={badgeDesigns.monthly_champion}
                    />

                    <strong style={{ fontSize: "18px" }}>
                      {isArabic
                        ? monthlyChampion.nameAr
                        : monthlyChampion.name}
                    </strong>

                    <span className="mm-status">
                      {monthlyChampion.unlocked
                        ? t("Unlocked", "مكتسب")
                        : t("Locked", "مقفل")}
                    </span>

                    <span style={{
                      color: "var(--mm-muted)",
                      fontSize: "14px",
                      textAlign: "center",
                    }}>
                      {t(
                        "View achievement details",
                        "عرض تفاصيل الإنجاز"
                      )}
                    </span>
                  </button>
                </div>
              )}

              {nextBadge && (
                <div className="mm-next">
                  <strong>{t("Next achievement to explore", "الإنجاز التالي")}: {isArabic ? nextBadge.nameAr : nextBadge.name}</strong>
                  <p style={{ margin: "7px 0" }}>{isArabic ? nextBadge.descriptionAr : nextBadge.description}</p>
                  <span className="mm-status">{progressText(nextBadge)}</span>
                </div>
              )}
              {!achievements.length && <p>{t("No achievement data available.", "لا تتوفر بيانات الإنجازات.")}</p>}

              {selectedBadge && (
                <div className="mm-overlay" onClick={() => setSelectedId(null)}>
                  <div className="mm-dialog" role="dialog" aria-modal="true" aria-label={isArabic ? selectedBadge.nameAr : selectedBadge.name} onClick={(event) => event.stopPropagation()}>
                    <button type="button" className="mm-close" onClick={() => setSelectedId(null)} aria-label={t("Close", "إغلاق")}>×</button>
                    <div className="mm-dialog-icon"><AchievementBadgeArt badge={selectedBadge} design={selectedDesign} /></div>
                    <h3>{isArabic ? selectedBadge.nameAr : selectedBadge.name}</h3>
                    <p>{isArabic ? selectedBadge.descriptionAr : selectedBadge.description}</p>
                    <strong>{selectedBadge.unlocked ? t("Achievement unlocked", "تم فتح الإنجاز") : t("Not yet unlocked", "لم يُفتح بعد")}</strong>
                    {selectedBadge.unlocked && selectedBadge.unlockedAt && <p>{t("Earned on", "تاريخ الإنجاز")}: {formatDate(selectedBadge.unlockedAt)}</p>}
                    {!selectedBadge.unlocked && (
                      <>
                        {![
                          "adherenceQualified",
                          "monthlyQualified",
                          "courseOrLongTermQualified"
                        ].includes(selectedBadge.metric) && (
                            <p>{progressText(selectedBadge)}</p>
                          )}
                        <div className="mm-bar"><div className="mm-bar-fill" style={{ width: `${progressValue(selectedBadge)}%` }} /></div>
                        <p style={{ fontSize: 13 }}>{t(
                          "Follow your prescribed schedule. Never take extra medication to earn an achievement.",
                          "اتبع جدول العلاج الموصوف. لا تتناول جرعات إضافية للحصول على إنجاز."
                        )}</p>
                      </>
                    )}
                    <button type="button" className="mm-action" onClick={() => setSelectedId(null)}>{t("Close", "إغلاق")}</button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </section>
    </>
  );
};

export default AchievementJourney;
