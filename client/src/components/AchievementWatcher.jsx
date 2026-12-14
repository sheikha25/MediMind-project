import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { fetchAchievements } from "./achievementData";
import AchievementCelebration from "./AchievementCelebration";

const readSeen = (key) => {
  try {
    const saved = JSON.parse(
      localStorage.getItem(key) || "[]"
    );

    return new Set(
      Array.isArray(saved) ? saved : []
    );
  } catch {
    return new Set();
  }
};

const AchievementWatcher = () => {
  const user = useSelector(
    (state) => state.user.user
  );

  const [queue, setQueue] = useState([]);

  const [language, setLanguage] = useState(
    () =>
      localStorage.getItem("medimindLanguage") ||
      "en"
  );

  useEffect(() => {
    setQueue([]);

    if (
      !user?.email ||
      user?.role !== "patient"
    ) {
      return;
    }

    const email = user.email.trim().toLowerCase();

    const key =
      `medimindCelebratedBadges:${email}`;

    let active = true;
    let loading = false;
    let pendingRefresh = false;

    const isEnabled = () =>
      localStorage.getItem(
        `medimindAchievementJourney:${email}`
      ) === "joined" &&
      localStorage.getItem(
        `medimindGamification:${email}`
      ) !== "false";

    const checkAchievements = async () => {
      if (!active) return;

      // Prevent overlapping API requests.
      if (loading) {
        pendingRefresh = true;
        return;
      }

      loading = true;

      try {
       const data = await fetchAchievements(email);

if (!active) return;

const { achievements, metrics } = data || {};

        if (!Array.isArray(achievements)) return;

        // Update the header and Achievement Journey page.
        window.dispatchEvent(
          new CustomEvent(
            "medimind-achievements-updated",
            {
              detail: {
                email,
                achievements,
                metrics,
              },
            }
          )
        );

        // Do not show celebrations when disabled.
        if (!isEnabled()) return;

        const seen = readSeen(key);

        const newlyUnlocked = achievements.filter(
          (badge) =>
            badge.unlocked &&
            !seen.has(badge.id)
        );

        if (newlyUnlocked.length > 0) {
          setQueue((current) => {
            const additions =
              newlyUnlocked.filter(
                (badge) =>
                  !current.some(
                    (item) =>
                      item.id === badge.id
                  )
              );

            return additions.length
              ? [...current, ...additions]
              : current;
          });
        }
      } catch (error) {
        if (active) {
          console.error(
            "Achievement watcher error:",
            error
          );
        }
      } finally {
        loading = false;

        if (active && pendingRefresh) {
          pendingRefresh = false;
          void checkAchievements();
        }
      }
    };

    const syncLanguage = () => {
      setLanguage(
        localStorage.getItem(
          "medimindLanguage"
        ) || "en"
      );
    };

    const syncSettings = () => {
      syncLanguage();

      if (!isEnabled()) {
        setQueue([]);
      } else {
        void checkAchievements();
      }
    };

    // Support immediate updates after recording a dose.
    const onDoseRecorded = (event) => {
      const eventEmail = event.detail?.email
        ?.trim()
        .toLowerCase();

      if (
        eventEmail &&
        eventEmail !== email
      ) {
        return;
      }

      void checkAchievements();
    };

    // Initial check.
    void checkAchievements();

    // Check every 15 seconds instead of 3 seconds.
    const interval = setInterval(() => {
      if (!loading) {
        void checkAchievements();
      }
    }, 15000);

    window.addEventListener(
      "medimind-language-change",
      syncLanguage
    );

    window.addEventListener(
      "medimindLanguageChanged",
      syncLanguage
    );

    window.addEventListener(
      "medimind-gamification-change",
      syncSettings
    );

    window.addEventListener(
      "medimind-dose-recorded",
      onDoseRecorded
    );

    return () => {
      active = false;

      clearInterval(interval);

      window.removeEventListener(
        "medimind-language-change",
        syncLanguage
      );

      window.removeEventListener(
        "medimindLanguageChanged",
        syncLanguage
      );

      window.removeEventListener(
        "medimind-gamification-change",
        syncSettings
      );

      window.removeEventListener(
        "medimind-dose-recorded",
        onDoseRecorded
      );
    };
  }, [user?.email, user?.role]);

  return (
    <AchievementCelebration
      achievement={queue[0] || null}
      language={language}
      onClose={() => {
        if (!queue[0] || !user?.email) return;

        const email = user.email
          .trim()
          .toLowerCase();

        const key =
          `medimindCelebratedBadges:${email}`;

        const seen = readSeen(key);

        seen.add(queue[0].id);

        localStorage.setItem(
          key,
          JSON.stringify([...seen])
        );

        setQueue(
          (current) => current.slice(1)
        );
      }}
    />
  );
};

export default AchievementWatcher;