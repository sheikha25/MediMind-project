
import { useState } from "react";
import {Trophy, Coffee, Brush, KeyRound,
  ScanFace, Sprout, Star,
  ChevronLeft, ChevronRight } from "lucide-react";


import coffeeImage from "../assets/01-coffee.png";
import brushImage from "../assets/02-brush.png";
import keysImage from "../assets/03-keys.png";
import mirrorImage from "../assets/04-mirror.png";
import plantImage from "../assets/05-plant.png";
import progressImage from "../assets/06-progress.png";


const tricks = [
  {
    Icon: Coffee,
    image: coffeeImage,
    color: "#BA875C",
    title: "Coffee First? Check First!",
    titleAr: "قهوتك ما تنساك… لا تنسى نفسك!",
    tip: "Let your morning coffee routine remind you to check MediMind for upcoming doses.",
    tipAr: "وأنت تحضّر قهوتك الصباحية، خلّ هاللحظة تذكّرك تراجع مواعيد أدويتك في MediMind.",
  },
  {
    Icon: Brush,
    image: brushImage,
    color: "#699CCB",
    title: "Brush, Check, Done!",
    titleAr: "ابتسامتك جاهزة… وذاكرتك؟",
    tip: "After brushing your teeth, take a moment to check whether any medication is due.",
    tipAr: "بعد ما تنظّف أسنانك، خذ لحظة تتأكد فيها إذا عندك جرعة قريبة.",
  },
  {
    Icon: KeyRound,
    image: keysImage,
    color: "#C49A45",
    title: "Your Keys Have a Secret!",
    titleAr: "مفاتيحك تعرف السر!",
    tip: "Place a little reminder beside your keys to check your medication schedule before leaving home.",
    tipAr: "خلّ عند مفاتيحك رسالة صغيرة تذكّرك تراجع جدول أدويتك قبل تطلع من البيت.",
  },
  {
    Icon: ScanFace,
    image: mirrorImage,
    color: "#A27BC5",
    title: "Mirror, Mirror on the Wall…",
    titleAr: "يا مرايتي يا مرايتي، من الأجمل؟",
    tip: "You, of course! Leave a small note near your mirror to remind yourself to check MediMind.",
    tipAr: "إنت طبعًا! خلّ رسالة صغيرة جنب مرايتك تذكّرك تراجع مواعيد أدويتك. الاهتمام بنفسك يليق فيك!",
  },
  {
    Icon: Sprout,
    image: plantImage,
    color: "#65A17C",
    title: "A Little Care Goes a Long Way",
    titleAr: "قليل من الاهتمام يصنع فرقًا كبيرًا",
    tip: "Let a daily habit, like caring for your plants, remind you to check your medication schedule.",
    tipAr: "مثل ما تهتم بنبتتك، خصّص لحظة لنفسك. خلّ عادة يومية تذكّرك تراجع مواعيد أدويتك.",
  },
  {
    Icon: Star,
    image: progressImage,
    color: "#C49A3D",
    title: "Every Little Step Matters",
    titleAr: "كل خطوة صغيرة تستحق التقدير",
    tip: "After taking a scheduled dose, record it in MediMind and watch your achievement journey grow.",
    tipAr: "بعد ما تأخذ جرعتك المقررة، سجّلها في MediMind وشوف إنجازاتك تكبر خطوة بخطوة.",
  },
];


const AchievementOnboarding = ({
  language = "en",
  onJoin,
  onDecline,
  onClose,
  tipsOnly = false,
}) => {
  const [step, setStep] = useState(tipsOnly ? 1 : 0);
  const isArabic = language === "ar";
  const t = (en, ar) => (isArabic ? ar : en);

  const finish = () => {
    if (tipsOnly) {
      onClose?.();
    } else {
      onJoin?.();
    }
  };

  const trick = tricks[step - 1];
  const Icon = trick?.Icon || Trophy;

  return (
    <div className="mm-memory-onboarding"
      dir={isArabic ? "rtl" : "ltr"}
      style={{
        maxWidth: 700,
width: "min(100%, 700px)",
        margin: "25px auto",
        padding: "30px 22px",
        borderRadius: 22,
        background: "var(--bs-body-bg, #fff)",
        color: "var(--bs-body-color, #253650)",
        border: "1px solid #dce6f2",
        boxShadow: "0 8px 30px rgba(25,70,130,.08)",
        textAlign: "center",
      }}
    >


<style>{`
  .mm-memory-onboarding {
    font-family: inherit;
    line-height: 1.6;
  }

  .mm-memory-onboarding h2 {
    font-size: clamp(21px, 2.3vw, 25px);
    font-weight: 700;
    line-height: 1.4;
    letter-spacing: -0.3px;
    color: #244C87;
    margin: 12px 0 14px;
  }

  .mm-memory-onboarding h4 {
    font-size: 18px;
    font-weight: 650;
    line-height: 1.55;
    color: #244C87;
    margin-top: 18px;
  }


.mm-memory-onboarding p {
  font-family: "Segoe UI", Tahoma, Arial, sans-serif;
  font-size: 17px;
  font-weight: 500;
  line-height: 1.75;
  letter-spacing: 0.1px;
  color: #304765;
  max-width: 470px;
  margin: 16px auto 20px;
}


  .mm-memory-onboarding button {
    font-size: 14px;
    font-weight: 600;
    transition: transform 0.15s ease;
  }

  .mm-memory-onboarding button:not(:disabled):hover {
    transform: translateY(-1px);
  }

  body.dark-theme .mm-memory-onboarding h2,
  body.dark-mode .mm-memory-onboarding h2,
  body.dark-theme .mm-memory-onboarding h4,
  body.dark-mode .mm-memory-onboarding h4 {
    color: #BDD8FF;
  }

  body.dark-theme .mm-memory-onboarding p,
  body.dark-mode .mm-memory-onboarding p {
    color: #D1DEED;
  }

  @media (max-width: 480px) {
    .mm-memory-onboarding h2 {
      font-size: 21px;
    }

    .mm-memory-onboarding p {
      font-size: 15px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .mm-memory-onboarding button {
      transition: none;
    }
  }
`}</style>


      {step === 0 ? (
        <>
          <div style={{
            width: 125,
            height: 125,
            borderRadius: "50%",
            background: "#eaf3ff",
            display: "grid",
            placeItems: "center",
            margin: "0 auto 20px",
          }}>
            <Trophy size={58} color="#1769E8" />
          </div>

          <h2>
            {t(
              "Welcome to Your Achievement Journey!",
              "أهلًا بك في رحلة إنجازاتك!"
            )}
          </h2>

          <p>
            {t(
              "Stay motivated, track your progress, and unlock badges as you follow your medication schedule.",
              "خلّ كل خطوة في التزامك بأدويتك تستحق الاحتفال، واجمع الشارات وأنت تتابع تقدمك."
            )}
          </p>

          <h4>
            {t(
              "Would you like to join the Achievement Journey?",
              "تحب تبدأ رحلة إنجازاتك معنا؟"
            )}
          </h4>

          <div style={{
            display: "flex",
            justifyContent: "center",
            gap: 10,
            flexWrap: "wrap",
            marginTop: 22,
          }}>
            <button
              type="button"
              onClick={() => setStep(1)}
              style={primaryButton}
            >
              {t("Yes, Let's Go!", "أكيد، يلا نبدأ!")}
            </button>

            <button
              type="button"
              onClick={() => onDecline?.()}
              style={secondaryButton}
            >
              {t("Not Now", "مو الحين")}
            </button>
          </div>
        </>
      ) : (
        <>
          <p style={{
            color: "#6583a8",
            fontSize: 12,
            fontWeight: 700,
            letterSpacing: 1,
          }}>
            {t("MEMORY TRICK", "حيلة للتذكّر")} {step} / {tricks.length}
          </p>

          <div style={{
            display: "flex",
            justifyContent: "center",
            gap: 6,
            marginBottom: 24,
          }}>
            {tricks.map((item, index) => (
              <span
                key={item.title}
                style={{
                  width: index === step - 1 ? 27 : 9,
                  height: 7,
                  borderRadius: 10,
                  background:
                    index === step - 1 ? "#1769E8" : "#dce6f2",
                }}
              />
            ))}
          </div>

          
<div
  style={{
    width: 210,
    height: 210,
    margin: "0 auto 22px",
    borderRadius: "50%",
    overflow: "hidden",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  }}
>
  <img
    src={trick.image}
    alt={isArabic ? trick.titleAr : trick.title}
    style={{
      width: "100%",
      height: "100%",
      objectFit: "cover",
      objectPosition: "center",
      display: "block",
      borderRadius: "50%",
    }}
  />
</div>


          <h2>
            {isArabic ? trick.titleAr : trick.title}
          </h2>

          <p>
            {isArabic ? trick.tipAr : trick.tip}
          </p>

          

<p
  style={{
    fontFamily: '"Segoe UI", Tahoma, Arial, sans-serif',
    fontSize: "15px",
    fontWeight: 500,
    lineHeight: 1.7,
    color: "var(--bs-body-color, #304765)",
    maxWidth: "560px",
    margin: "20px auto 24px",
    textAlign: "center",
  }}
>
  {t(
    "Memory cues help you check your schedule. Always follow your prescribed medication instructions.",
    "حيل التذكّر تساعدك تراجع جدولك، لكن احرص دائمًا على اتباع تعليمات دوائك الموصوفة."
  )}
</p>



          <div style={{
            display: "flex",
            gap: 10,
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            marginTop: 20,
          }}>
            <button
              type="button"
              onClick={() => setStep((current) => Math.max(1, current - 1))}
              disabled={step === 1}
              style={secondaryButton}
            >
              <ChevronLeft size={16} />
              {t("Back", "السابق")}
            </button>

            <button
              type="button"
              onClick={finish}
              style={{
                background: "transparent",
                color: "inherit",
                border: "none",
                cursor: "pointer",
              }}
            >
              {t("Skip", "تخطي")}
            </button>

            <button
              type="button"
              onClick={() =>
                step === tricks.length
                  ? finish()
                  : setStep((current) => current + 1)
              }
              style={primaryButton}
            >
              {step === tricks.length
                ? t(
                    tipsOnly ? "Close Tips" : "Start My Journey",
                    tipsOnly ? "إغلاق النصائح" : "ابدأ رحلتي"
                  )
                : t("Next", "التالي")}
              <ChevronRight size={16} />
            </button>
          </div>
        </>
      )}
    </div>
  );
};

const primaryButton = {
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  border: "none",
  borderRadius: 10,
  background: "#1769E8",
  color: "#fff",
  padding: "11px 16px",
  cursor: "pointer",
  fontWeight: 600,
};

const secondaryButton = {
  ...primaryButton,
  background: "transparent",
  color: "#1769E8",
  border: "1px solid #aac5ed",
};

export default AchievementOnboarding;
