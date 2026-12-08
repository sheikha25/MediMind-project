
import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { Trophy } from "lucide-react";

const AchievementPreferences = () => {
  const user = useSelector((state) => state.user.user);
  const navigate = useNavigate();

  const [language, setLanguage] = useState(
    () => localStorage.getItem("medimindLanguage") || "en"
  );

  const [joined, setJoined] = useState(false);

  const isArabic = language === "ar";
  const t = (en, ar) => (isArabic ? ar : en);

  const email = user?.email?.trim().toLowerCase();

  const preferenceKey = email
    ? `medimindGamification:${email}`
    : null;

  const journeyChoiceKey = email
    ? `medimindAchievementJourney:${email}`
    : null;

  useEffect(() => {
    const sync = () => {
      setLanguage(
        localStorage.getItem("medimindLanguage") || "en"
      );

      if (!preferenceKey || !journeyChoiceKey) {
        setJoined(false);
        return;
      }

      setJoined(
        localStorage.getItem(journeyChoiceKey) === "joined" &&
        localStorage.getItem(preferenceKey) !== "false"
      );
    };

    sync();

    window.addEventListener("storage", sync);
    window.addEventListener(
      "medimind-gamification-change",
      sync
    );
    window.addEventListener(
      "medimind-language-change",
      sync
    );
    window.addEventListener(
      "medimindLanguageChanged",
      sync
    );

    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener(
        "medimind-gamification-change",
        sync
      );
      window.removeEventListener(
        "medimind-language-change",
        sync
      );
      window.removeEventListener(
        "medimindLanguageChanged",
        sync
      );
    };
  }, [preferenceKey, journeyChoiceKey]);

  const changeParticipation = (event) => {
    if (!preferenceKey || !journeyChoiceKey) return;

    const next = event.target.checked;

    if (next) {
      // Ask the patient to join through the welcome slides.
      localStorage.removeItem(journeyChoiceKey);
      localStorage.setItem(preferenceKey, "false");
      setJoined(false);
    } else {
      localStorage.setItem(journeyChoiceKey, "declined");
      localStorage.setItem(preferenceKey, "false");
      setJoined(false);
    }

    window.dispatchEvent(
      new CustomEvent("medimind-gamification-change", {
        detail: {
          email,
          enabled: false,
        },
      })
    );

    if (next) {
     navigate("/achievements");
    }
  };

  return (
    <div
  className="achievement-settings-card"
  dir={isArabic ? "rtl" : "ltr"}
  style={{
    padding: "20px",
    borderRadius: "15px",
  }}
>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "14px",
          marginBottom: "15px",
        }}
      >
        <Trophy size={27} color="#1769E8" />

        <div>
          <h5 style={{ margin: 0, fontWeight: 700 }}>
            {t(
              "Achievement Journey",
              "رحلة الإنجازات"
            )}
          </h5>
        </div>
      </div>

      <label
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "20px",
          cursor: "pointer",
        }}
      >
        <span style={{ lineHeight: 1.7 }}>
          <strong>
            {t(
              "Enable Achievement Journey",
              "تفعيل رحلة الإنجازات"
            )}
          </strong>
          <small
            style={{
              display: "block",
              opacity: 0.85,
              marginTop: "5px",
            }}
          >
            {t(
              "Unlock badges and celebrate your medication tracking progress.",
              "اجمع الشارات واحتفل بتقدمك في متابعة أدويتك."
            )}
          </small>
        </span>

        <input
          type="checkbox"
          role="switch"
          checked={joined}
          disabled={!email}
          onChange={changeParticipation}
          aria-label={t(
            "Enable Achievement Journey",
            "تفعيل رحلة الإنجازات"
          )}
          style={{
            width: "22px",
            height: "22px",
            accentColor: "#1769E8",
            cursor: "pointer",
            flexShrink: 0,
          }}
        />
      </label>
    </div>
  );
};

export default AchievementPreferences;
