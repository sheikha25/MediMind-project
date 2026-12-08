
import { useEffect, useState } from "react";
import { Sparkles, X } from "lucide-react";

import beginnerMedi from "../assets/medi-mascots/little_healer.png";
import routineMedi from "../assets/medi-mascots/routine_guardian.png";
import streakMedi from "../assets/medi-mascots/streak_royalty.png";
import masterMedi from "../assets/medi-mascots/medication_master.png";
import monthlyMedi from "../assets/medi-mascots/monthly_champion.png";
import goldenMedi from "../assets/medi-mascots/dedication_legend.png";

import achievementWinSound from "../assets/achievement-win.mp3";
import goldenVictorySound from "../assets/golden-victory.mp3";

const mascots = {
  little_healer: beginnerMedi,
  routine_guardian: routineMedi,
  streak_royalty: streakMedi,
  medication_master: masterMedi,
  monthly_champion: monthlyMedi,
  dedication_legend: goldenMedi,
};




const AchievementCelebration = ({
  achievement,
  language = "en",
  onClose,
}) => {
  const [burst, setBurst] = useState(0);

  const isArabic = language === "ar";
  const isGolden = achievement?.id === "dedication_legend";


const mascotImage = mascots[achievement?.id] || beginnerMedi;

const colors = isGolden
  ? ["#2379DB", "#67B5FF", "#E7B94B", "#FFD979"]
  : ["#2379DB", "#68B6FF", "#B8C4D4", "#EFF4FA"];

const pieces = Array.from({ length: 250 }, (_, i) => {
  const random = (seed) => {
    const value =
      Math.sin(seed * 127.1 + 78.233) * 43758.5453;

    return value - Math.floor(value);
  };

  return {
    left: `${random(i + 1) * 100}%`,
    delay: `${random(i + 101) * 1.1}s`,
    duration: `${3.5 + random(i + 201) * 3}s`,
    drift: `${(random(i + 301) - 0.5) * 650}px`,
    rotation: `${random(i + 401) * 1080}deg`,
    color: colors[i % colors.length],
    width: `${4 + random(i + 501) * 5}px`,
    height: `${18 + random(i + 601) * 24}px`,
  };
});

useEffect(() => {
  if (!achievement?.id) return;

  setBurst((previous) => previous + 1);

  const isGolden =
    achievement.id === "dedication_legend";

  const sound = new Audio(
    isGolden ? goldenVictorySound : achievementWinSound
  );

  sound.volume = isGolden ? 0.45 : 0.6;

  sound.play().catch((error) => {
    console.log("Celebration sound unavailable:", error);
  });

  return () => {
    sound.pause();
    sound.currentTime = 0;
  };
}, [achievement?.id, achievement?.unlockedAt]);

if (!achievement) return null;

  return (
    <div className="mm-victory-overlay" role="presentation">
      <style>{`
        .mm-victory-overlay {
          position: fixed;
          inset: 0;
          z-index: 20000;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px;
          background: rgba(9, 24, 49, .72);
          isolation: isolate;
          overflow: hidden;
        }

        .mm-victory-ribbon {
          position: absolute;
          top: -70px;
          left: var(--x);
          width: var(--w);
          height: var(--h);
          background: var(--ribbon-color);
          border-radius: 2px;
          pointer-events: none;
          z-index: 2;
          animation: mm-ribbon-fall var(--duration)
            var(--delay) ease-in forwards;
        }

        @keyframes mm-ribbon-fall {
          from {
            transform: translate3d(0, -80px, 0)
              rotate(0deg);
            opacity: 1;
          }
          to {
            transform: translate3d(
              var(--drift), 115vh, 0
            ) rotate(var(--rotation));
            opacity: .65;
          }
        }

        .mm-victory-card {
          position: relative;
          z-index: 3;
          width: min(440px, 100%);
          max-height: 90vh;
          overflow-y: auto;
          text-align: center;
          padding: 38px 26px 30px;
          border-radius: 28px;
          background: linear-gradient(
            150deg, #F5FAFF, #FFFFFF, #E9F0FF
          );
          border: 2px solid #BDD8F5;
          box-shadow: 0 25px 70px rgba(0,0,0,.28);
          animation: mm-victory-enter .6s
            cubic-bezier(.18, .85, .25, 1.2) both;
        }

        .mm-victory-card.golden {
          background: linear-gradient(
            145deg, #FFFDF4, #FFF1CC, #EAF3FF
          );
          border-color: #E7BF5C;
          box-shadow:
            0 0 65px rgba(244,192,69,.35),
            0 25px 70px rgba(0,0,0,.28);
        }

        @keyframes mm-victory-enter {
          from {
            transform: scale(.65) translateY(35px);
            opacity: 0;
          }
          to {
            transform: scale(1) translateY(0);
            opacity: 1;
          }
        }

        
.mm-victory-mascot {
  display: block;
  width: 240px;
  height: 210px;
  max-width: 100%;
  object-fit: contain;
  margin: 14px auto;
  animation: mm-mascot-enter .8s ease-out both;
}

.mm-victory-card.golden .mm-victory-mascot {
  width: 280px;
  height: 240px;
  filter: drop-shadow(0 0 15px rgba(231,185,75,.4));
}

@keyframes mm-mascot-enter {
  0% {
    transform: scale(.5) translateY(20px);
    opacity: 0;
  }

  65% {
    transform: scale(1.08);
    opacity: 1;
  }

  100% {
    transform: scale(1);
    opacity: 1;
  }
}
       

        .mm-victory-heading {
          font-size: 28px;
          font-weight: 800;
          color: #17418C;
        }

        .mm-victory-card.golden .mm-victory-heading {
          color: #966914;
        }

        .mm-victory-name {
          font-size: 23px;
          font-weight: 800;
          color: #243E63;
          margin: 12px 0;
        }

        .mm-victory-description {
          color: #566D89;
          font-size: 15px;
          line-height: 1.7;
        }

        .mm-victory-button {
          background: linear-gradient(110deg, #2178DE, #559EF0);
          color: white;
          border: none;
          border-radius: 13px;
          padding: 12px 28px;
          margin-top: 22px;
          font-weight: 700;
          cursor: pointer;
        }

        .mm-victory-card.golden .mm-victory-button {
          background: linear-gradient(110deg, #B98520, #D7A947);
        }

        .mm-victory-close {
          position: absolute;
          top: 16px;
          right: 16px;
          border: 0;
          background: transparent;
          color: #5A718F;
          cursor: pointer;
        }

        @media (prefers-reduced-motion: reduce) {
          .mm-victory-overlay *,
          .mm-victory-overlay *::before,
          .mm-victory-overlay *::after {
            animation: none !important;
          }
          .mm-victory-ribbon { display: none; }
        }
      `}</style>

      <div key={burst} aria-hidden="true">
        {pieces.map((piece, i) => (
          <span
            key={i}
            className="mm-victory-ribbon"
            style={{
              "--x": piece.left,
              "--w": piece.width,
              "--h": piece.height,
              "--ribbon-color": piece.color,
              "--duration": piece.duration,
              "--delay": piece.delay,
              "--drift": piece.drift,
              "--rotation": piece.rotation,
            }}
          />
        ))}
      </div>

      <div
        className={`mm-victory-card ${isGolden ? "golden" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={
          isArabic ? "إنجاز جديد" : "New achievement unlocked"
        }
        dir={isArabic ? "rtl" : "ltr"}
      >
        <button
          className="mm-victory-close"
          type="button"
          onClick={onClose}
          aria-label={isArabic ? "إغلاق" : "Close"}
        >
          <X size={21} />
        </button>

        <Sparkles
          color={isGolden ? "#C99A30" : "#468CDD"}
          size={26}
        />

<h2 className="mm-victory-heading">
  {isGolden
    ? (isArabic ? "النصر الذهبي!" : "Golden Victory!")
    : (isArabic ? "إنجاز جديد!" : "Achievement Unlocked!")}
</h2>

<img
  key={achievement.id}
  src={mascotImage}
  className="mm-victory-mascot"
  alt={isArabic ? "ميدي يحتفل بإنجازك" : "Medi celebrating your achievement"}
/>

        <h3 className="mm-victory-name">
          {isArabic ? achievement.nameAr : achievement.name}
        </h3>

        <p className="mm-victory-description">
          {isArabic
            ? achievement.descriptionAr
            : achievement.description}
        </p>

        <p className="mm-victory-description">
          {isGolden
            ? (isArabic
                ? "لقد وصلت إلى الإنجاز الذهبي! نفتخر بالتزامك ومثابرتك."
                : "You've reached the Golden Shield! Celebrate your dedication.")
            : (isArabic
                ? "خطوة رائعة في رحلتك! استمر في اتباع جدول أدويتك الموصوف."
                : "A wonderful milestone! Keep following your prescribed medication schedule.")}
        </p>

        <button
          type="button"
          className="mm-victory-button"
          onClick={onClose}
        >
          {isArabic
            ? "أكمل رحلتي"
            : "Continue My Journey"}
        </button>
      </div>
    </div>
  );
};

export default AchievementCelebration;
