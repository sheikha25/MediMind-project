import { useEffect, useState } from "react";
import axios from "axios";

import {
  Container,
  Row,
  Col,
  Card,
  CardBody,
  Button,
  Alert,
  Progress,
} from "reactstrap";

import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import Footer from "./Footer";
import Header from "./Header";
import AchievementGallery from "./AchievementGallery";
import {
  Pill,
  CalendarCheck2,
  Flame,
  HeartPulse,
  Shield,
  UserRound,
  BadgeCheck,
  Mail,
  Phone,
  MessageCircle,
  ShieldCheck,
} from "lucide-react";

import CaregiverChat from "./CaregiverChat";
import useUnreadMessages from "./useUnreadMessages";
const badgeDesigns = {
  little_healer: { Icon: Pill, color: "#3C78C5", light: "#B9DDFF", dark: "#17396F" },
  routine_guardian: { Icon: CalendarCheck2, color: "#238E99", light: "#B4F4E9", dark: "#104C60" },
  streak_royalty: { Icon: Flame, color: "#8062BC", light: "#E6C8FF", dark: "#42236F" },
  medication_master: { Icon: HeartPulse, color: "#2C9E8E", light: "#AEF3D7", dark: "#13564E" },
  monthly_champion: { Icon: CalendarCheck2, color: "#5179BF", light: "#C8DEFF", dark: "#23416D" },
  dedication_legend: { Icon: Shield, color: "#D69A26", light: "#FFE69B", dark: "#7E460C" },
};


const DashboardAchievementArt = ({ badge, design }) => {
  const id = badge.id;
  const Icon = design.Icon;
  const golden = id === "dedication_legend";
  const gradientId = `mm-dashboard-shield-${id}`;
  const innerId = `mm-dashboard-inset-${id}`;
  const metalId = `mm-dashboard-metal-${id}`;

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
    </span>
  );
};



const Home = () => {
  const [language, setLanguage] = useState(
  () => localStorage.getItem("medimindLanguage") || "en"
);

const isArabic = language === "ar";

const t = (english, arabic) =>
  isArabic ? arabic : english;
  useEffect(() => {
    const syncLanguage = () =>
      setLanguage(localStorage.getItem("medimindLanguage") || "en");
    window.addEventListener("medimind-language-change", syncLanguage);
    window.addEventListener("storage", syncLanguage);
    return () => {
      window.removeEventListener("medimind-language-change", syncLanguage);
      window.removeEventListener("storage", syncLanguage);
    };
  }, []);

  const user = useSelector(
    (state) => state.user.user
  );

  const navigate = useNavigate();
const [achievements, setAchievements] = useState([]);
useEffect(() => {
  const syncAchievements = (event) => {
    if (
      event.detail.email ===
      user?.email?.trim().toLowerCase()
    ) {
      setAchievements(event.detail.achievements);
    }
  };

  window.addEventListener(
    "medimind-achievements-updated",
    syncAchievements
  );

  return () => {
    window.removeEventListener(
      "medimind-achievements-updated",
      syncAchievements
    );
  };
}, [user?.email]);
const [gamificationEnabled, setGamificationEnabled] = useState(true);
const gamificationKey = user?.email
  ? `medimindGamification:${user.email.trim().toLowerCase()}`
  : null;

useEffect(() => {
  const syncGamification = () => {
    setGamificationEnabled(
      !gamificationKey || localStorage.getItem(gamificationKey) !== "false"
    );
  };
  syncGamification();
  window.addEventListener("medimind-gamification-change", syncGamification);
  window.addEventListener("storage", syncGamification);
  return () => {
    window.removeEventListener("medimind-gamification-change", syncGamification);
    window.removeEventListener("storage", syncGamification);
  };
}, [gamificationKey]);



const earnedAchievements = achievements.filter(
  (badge) => badge.unlocked
);

const featuredBadge =
  earnedAchievements.find(
    (badge) => badge.id === "dedication_legend"
  ) ||
  [...earnedAchievements].sort(
    (a, b) =>
      new Date(b.unlockedAt || 0) -
      new Date(a.unlockedAt || 0)
  )[0] ||
  null;

const featuredBadgeDesign = featuredBadge
  ? badgeDesigns[featuredBadge.id] || badgeDesigns.little_healer
  : null;


const [achievementQueue, setAchievementQueue] = useState([]);


const [journeyEnabled, setJourneyEnabled] = useState(false);
console.warn("BADGE DEBUG:", {
  journeyEnabled,
  gamificationEnabled,
  featuredBadge: featuredBadge?.id,
  featuredBadgeDesign: !!featuredBadgeDesign,
  achievements: achievements.length
});
useEffect(() => {
  const syncJourney = () => {
    const email = user?.email?.trim().toLowerCase();

    if (!email) {
      setJourneyEnabled(false);
      setAchievementQueue([]);
      return;
    }

    const joined =
      localStorage.getItem(
        `medimindAchievementJourney:${email}`
      ) === "joined";

    const enabled =
      localStorage.getItem(
        `medimindGamification:${email}`
      ) !== "false";

    const active = joined && enabled;

    setJourneyEnabled(active);

    if (!active) {
      setAchievementQueue([]);
    }
  };

  syncJourney();

  window.addEventListener(
    "medimind-gamification-change",
    syncJourney
  );
  window.addEventListener("storage", syncJourney);

  return () => {
    window.removeEventListener(
      "medimind-gamification-change",
      syncJourney
    );
    window.removeEventListener("storage", syncJourney);
  };
}, [user?.email]);


const isAchievementJourneyEnabled = () => {
  if (!user?.email) return false;

  const email = user.email.trim().toLowerCase();

  const choice = localStorage.getItem(
    `medimindAchievementJourney:${email}`
  );

  const enabled = localStorage.getItem(
    `medimindGamification:${email}`
  );

  return choice === "joined" && enabled !== "false";
};


const [chatOpen, setChatOpen] = useState(false);
const { getUnreadCount } = useUnreadMessages(
  user?.email,
  "medimindSoundMuted"
);
  const [todayDoses, setTodayDoses] =
    useState([]);

  const [isLoadingDoses, setIsLoadingDoses] =
    useState(false);

  const [doseMessage, setDoseMessage] =
    useState("");

  const [
    doseMessageType,
    setDoseMessageType,
  ] = useState("info");

  const [
    processingDoseId,
    setProcessingDoseId,
  ] = useState("");

  const [myCaregiver, setMyCaregiver] =
  useState(null);

  useEffect(() => {
  const openCaregiverChat = () => {
    const requestedEmail = sessionStorage.getItem(
      "medimindOpenCaregiverChat"
    );

    if (
      !user?.email ||
      requestedEmail !== user.email ||
      !myCaregiver
    ) {
      return;
    }

    setChatOpen(true);

    sessionStorage.removeItem(
      "medimindOpenCaregiverChat"
    );
  };

  openCaregiverChat();

  window.addEventListener(
    "medimind-open-caregiver-chat",
    openCaregiverChat
  );

  return () => {
    window.removeEventListener(
      "medimind-open-caregiver-chat",
      openCaregiverChat
    );
  };
}, [user?.email, myCaregiver]);

const [
  isLoadingCaregiver,
  setIsLoadingCaregiver,
] = useState(false);
  


const formatDosage = (dosage) => {
  if (dosage === null || dosage === undefined) {
    return "-";
  }

  const value = String(dosage).trim();

  if (!isArabic) return value;

  const units = {
    tablet: "قرص",
    tablets: "أقراص",
    capsule: "كبسولة",
    capsules: "كبسولات",
    pill: "حبة",
    pills: "حبات",
    mg: "ملغ",
    g: "غرام",
    mcg: "ميكروغرام",
    ml: "مل",
    drops: "قطرات",
    drop: "قطرة",
    tsp: "ملعقة صغيرة",
    tbsp: "ملعقة كبيرة",
  };

  // Translate units only, preserving numbers.
  return value.replace(
    /\b(tablets?|capsules?|pills?|mg|mcg|g|ml|drops?|tsp|tbsp)\b/gi,
    (match) => units[match.toLowerCase()] || match
  );
};

  
const formatTime = (time) => {
  if (!time) {
    return t("Not scheduled", "غير مجدول");
  }

  const [hours, minutes] = time.split(":").map(Number);

  if (
    !Number.isInteger(hours) ||
    !Number.isInteger(minutes) ||
    hours < 0 || hours > 23 ||
    minutes < 0 || minutes > 59
  ) {
    return time;
  }

  const formattedHour = String(hours % 12 || 12).padStart(2, "0");
  const formattedMinute = String(minutes).padStart(2, "0");

  if (isArabic) {
    return `${formattedHour}:${formattedMinute} ${hours < 12 ? "ص" : "م"}`;
  }

  return `${formattedHour}:${formattedMinute} ${hours < 12 ? "AM" : "PM"}`;
};


  const loadTodayDoses = async () => {
    if (!user?.email) {
      return;
    }

    try {
      setIsLoadingDoses(true);
      setDoseMessage("");

      await axios.post(
        "http://localhost:3002/patient/generate-today-doses",
        {
          userEmail: user.email,
        }
      );

      const response = await axios.get(
        `http://localhost:3002/patient/today-doses/${encodeURIComponent(
          user.email
        )}`
      );

      setTodayDoses(
        response.data?.doses || []
      );
    } catch (error) {
      console.error(
        "Load today doses error:",
        error
      );

      setDoseMessage(
        error.response?.data?.message ||
          "Unable to load today's medications."
      );

      setDoseMessageType("danger");
    } finally {
      setIsLoadingDoses(false);
    }
  };


const loadAchievements = async () => {
  if (!user?.email) {
    setAchievements([]);
    return;
  }

  try {
    const response = await axios.get(
      `http://localhost:3002/patient/achievements/${encodeURIComponent(user.email)}`
    );

    setAchievements(
      response.data?.achievements || []
    );
  } catch (error) {
    console.error(
      "Unable to load achievements:",
      error
    );
    setAchievements([]);
  }
};

  const loadMyCaregiver = async () => {
  if (!user?.email) {
    return;
  }

  try {
    setIsLoadingCaregiver(true);

    const response = await axios.get(
      `http://localhost:3002/patient/my-caregiver/${encodeURIComponent(
        user.email
      )}`
    );

    setMyCaregiver(
      response.data?.caregiver || null
    );
  } catch (error) {
    console.error(
      "Load caregiver error:",
      error
    );

    setMyCaregiver(null);
  } finally {
    setIsLoadingCaregiver(false);
  }
};



useEffect(() => {
  setAchievements([]);
  setAchievementQueue([]);

  loadTodayDoses();
  loadMyCaregiver();
  loadAchievements();
}, [user?.email]);

  const handleDoseStatus = async (
    doseId,
    status
  ) => {
    if (!user?.email) {
      setDoseMessage(
        "Please log in again."
      );

      setDoseMessageType("danger");
      return;
    }

    try {
      setProcessingDoseId(doseId);
      setDoseMessage("");

      const response = await axios.put(
        `http://localhost:3002/patient/dose/${doseId}/status`,
        {
          userEmail: user.email,
          status,
        }
      );

      setTodayDoses((currentDoses) =>
        currentDoses.map((dose) =>
          dose._id === doseId
            ? response.data.dose
            : dose
        )
      );

      setDoseMessage(
        response.data?.message ||
          "Dose updated successfully."
      );

      setDoseMessageType("success");

const progress = response.data?.achievementProgress;

if (progress?.achievements) {
  setAchievements(progress.achievements);
}


if (
  isAchievementJourneyEnabled() &&
  progress?.newlyUnlocked?.length
) {
  setAchievementQueue((current) => [
    ...current,
    ...progress.newlyUnlocked.filter(
      (badge) =>
        badge.unlocked &&
        !current.some((item) => item.id === badge.id)
    ),
  ]);
}


    } catch (error) {
      console.error(
        "Update dose status error:",
        error
      );

      setDoseMessage(
        error.response?.data?.message ||
          "Unable to update the dose."
      );

      setDoseMessageType("danger");
    } finally {
      setProcessingDoseId("");
    }
  };

  const totalDoseCount = todayDoses.length;

  const takenDoses = todayDoses.filter(
    (dose) => dose.status === "Taken"
  );

  const upcomingDoses = todayDoses.filter(
    (dose) => dose.status === "Upcoming"
  );

  const missedDoses = todayDoses.filter(
    (dose) => dose.status === "Missed"
  );

  const skippedDoses = todayDoses.filter(
    (dose) => dose.status === "Skipped"
  );

  const adherencePercentage =
    totalDoseCount === 0
      ? 0
      : Math.round(
          (takenDoses.length /
            totalDoseCount) *
            100
        );

  const groupedUpcomingReminders = Object.values(
  upcomingDoses
    .slice()
    .sort((firstDose, secondDose) =>
      firstDose.scheduledTime.localeCompare(
        secondDose.scheduledTime
      )
    )
    .reduce((groups, dose) => {
      const key = `${dose.medicationName}-${dose.dosage}`;

      if (!groups[key]) {
        groups[key] = {
          medicationName: dose.medicationName,
          dosage: dose.dosage,
          doses: [],
        };
      }

      groups[key].doses.push(dose);

      return groups;
    }, {})
);

const nextReminders = groupedUpcomingReminders.slice(0, 2);

  const getStatusClass = (status) => {
    switch (status) {
      case "Taken":
        return "badge bg-success";

      case "Missed":
        return "badge bg-danger";

      case "Skipped":
        return "badge bg-secondary";

      default:
        return "badge bg-warning text-dark";
    }
  };

  return (
   <Container
  fluid
  className="dashboard-page patient-home-page"
  dir={isArabic ? "rtl" : "ltr"}
>
      <Header />

      

<style>{`
  /* Statistics cards */
  .dashboard-page .dashboard-card .text-muted {
    font-size: 17px !important;
    color: #475569 !important;
    line-height: 1.8 !important;
  }

  /* Statistics numbers */
  .dashboard-page .dashboard-card h3 {
    font-size: 30px !important;
    font-weight: 700 !important;
  }

  /* Caregiver heading */
  .dashboard-page .dashboard-card h4 {
    font-size: 25px !important;
    font-weight: 700 !important;
  }

  /* Caregiver details */
  .dashboard-page .dashboard-card h5 {
    font-size: 20px !important;
    line-height: 1.7 !important;
  }

  /* Welcome description */
  .dashboard-page > .row .text-muted {
    font-size: 17px !important;
    line-height: 1.8 !important;
  }

  /* Dark mode */
  body.dark-mode .dashboard-page .dashboard-card .text-muted,
  body.dark-theme .dashboard-page .dashboard-card .text-muted,
  [data-theme="dark"] .dashboard-page .dashboard-card .text-muted {
    color: #cbd5e1 !important;
  }

        .patient-home-page .dashboard-card {
          border-radius: 16px;
        }
        .patient-home-page .dashboard-card .text-muted {
          font-size: 16px !important;
          line-height: 1.65;
        }
        .patient-home-page .dashboard-card h4 {
          font-size: 23px;
          font-weight: 700;
          line-height: 1.5;
        }
        .patient-home-page .dashboard-card h5 {
          font-size: 19px;
          line-height: 1.5;
        }
        .patient-home-page .dashboard-card .badge {
          font-size: 14px;
          padding: 7px 10px;
          white-space: normal;
          line-height: 1.4;
        }
        .patient-home-page .dashboard-card .btn {
          font-size: 15px;
          line-height: 1.45;
          padding: 9px 12px;
          white-space: normal;
        }
        .patient-home-page .dashboard-table {
          width: 100%;
          min-width: 740px;
          border-collapse: separate;
          border-spacing: 0;
          table-layout: auto;
          font-size: 16px;
        }
        .patient-home-page .dashboard-table th,
        .patient-home-page .dashboard-table td {
          padding: 14px 12px;
          vertical-align: middle;
          line-height: 1.6;
          text-align: start;
          overflow-wrap: anywhere;
        }
        .patient-home-page .dashboard-table th {
          font-size: 16px;
          font-weight: 700;
          white-space: nowrap;
        }
        .patient-home-page .dashboard-table td:first-child {
          min-width: 150px;
          max-width: 250px;
          font-weight: 600;
        }
        .patient-home-page .dashboard-table td:last-child {
          min-width: 155px;
        }
        .patient-home-page .dashboard-table td .d-flex {
          align-items: center;
        }
        .patient-home-page .reminder-box {
          padding: 16px;
          border-radius: 13px;
          line-height: 1.7;
          font-size: 17px;
        }
        .patient-home-page .reminder-box h5 {
          overflow-wrap: anywhere;
          font-size: 19px;
        }
        .patient-home-page .reminder-box .text-muted {
          font-size: 16px !important;
        }
        .patient-home-page > .row:first-of-type h4 {
          font-size: 26px;
          line-height: 1.5;
          font-weight: 700;
        }
        .patient-home-page > .row:first-of-type p {
          font-size: 17px;
        }
        .patient-home-page[dir="rtl"] .dashboard-table {
          direction: rtl;
        }
        body.dark-mode .patient-home-page .dashboard-table td,
        body.dark-theme .patient-home-page .dashboard-table td,
        [data-theme="dark"] .patient-home-page .dashboard-table td {
          color: #f1f5f9;
        }
        @media (max-width: 768px) {
          .patient-home-page .dashboard-card h4 { font-size: 21px; }
          .patient-home-page .dashboard-table { font-size: 15px; }
        }
          /* All statistics cards */
.patient-home-page .dashboard-card p,
.patient-home-page .dashboard-card small,
.patient-home-page .dashboard-card .text-muted {
font-size: 20px !important;
line-height: 1.8 !important;
}

/* Make secondary text darker */
.patient-home-page .dashboard-card .text-muted {
color: #334155 !important;
}

/* Statistics numbers */
.patient-home-page .dashboard-card h3 {
font-size: 36px !important;
font-weight: 800 !important;
}

/* Section headings */
.patient-home-page .dashboard-card h4 {
font-size: 27px !important;
font-weight: 700 !important;
}

/* Caregiver information */
.patient-home-page .dashboard-card h5 {
font-size: 22px !important;
}

/* Buttons */
.patient-home-page .dashboard-card .btn {
font-size: 18px !important;
font-weight: 600 !important;
}

/* Dark mode */
body.dark-mode .patient-home-page .dashboard-card .text-muted,
body.dark-theme .patient-home-page .dashboard-card .text-muted,
[data-theme="dark"] .patient-home-page .dashboard-card .text-muted {
color: #cbd5e1 !important;
}

/* Welcome description */
.patient-home-page > .row:first-of-type p.text-muted {
  font-size: 21px !important;
  line-height: 1.8 !important;
  color: #334155 !important;
}

/* Dashboard buttons */
.patient-home-page > .row:first-of-type .btn,
.patient-home-page .dashboard-card .btn {
  font-size: 19px !important;
  font-weight: 600 !important;
  padding: 13px 22px !important;
  line-height: 1.5 !important;
}

/* Dark mode welcome text */
body.dark-mode .patient-home-page > .row:first-of-type p.text-muted,
body.dark-theme .patient-home-page > .row:first-of-type p.text-muted,
[data-theme="dark"] .patient-home-page > .row:first-of-type p.text-muted {
  color: #cbd5e1 !important;
}


/* Medication overview action buttons */
.patient-home-page .dashboard-table td:last-child .btn {
  font-size: 17px !important;
  font-weight: 600 !important;
  padding: 10px 12px !important;
  line-height: 1.5 !important;
  white-space: normal !important;
  max-width: 190px;
  overflow-wrap: anywhere;
}

/* Medication table status badges */
.patient-home-page .dashboard-table .badge {
  font-size: 16px !important;
  padding: 8px 10px !important;
}

/* Reminder alerts */
.patient-home-page .reminder-box,
.patient-home-page .alert {
  font-size: 18px !important;
  line-height: 1.8 !important;
}

/* Dosage column */
.patient-home-page .dashboard-table .medication-dosage {
  font-size: 19px !important;
  font-weight: 600 !important;
  color: #1e293b;
  min-width: 115px;
  text-align: center;
}

/* Action column */
.patient-home-page .dashboard-table th:last-child,
.patient-home-page .dashboard-table td:last-child {
  min-width: 200px;
  text-align: center;
}

/* Action buttons */
.patient-home-page .dashboard-table td:last-child .btn {
  font-size: 17px !important;
  font-weight: 600 !important;
  padding: 10px 14px !important;
  border-radius: 9px;
  line-height: 1.5 !important;
  white-space: normal !important;
}

/* Button alignment */
.patient-home-page .dashboard-table td:last-child .d-flex {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 8px;
}

/* Dark mode dosage */
body.dark-mode .patient-home-page .medication-dosage,
body.dark-theme .patient-home-page .medication-dosage,
[data-theme="dark"] .patient-home-page .medication-dosage {
  color: #f1f5f9 !important;
}


 /* Achievement shield beside welcome name */
.mm-dashboard-earned {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 69px;
  height: 71px;
  text-decoration: none;
  transition: transform .2s ease;
}
.mm-dashboard-earned:hover { transform: translateY(-3px); }
.mm-dashboard-earned:focus-visible {
  outline: 3px solid #4389d5;
  outline-offset: 3px;
  border-radius: 12px;
}
.mm-dashboard-earned .mm-badge-art {
  position: relative;
  display: block;
  width: 69px;
  height: 71px;
  filter: drop-shadow(0 3px 4px rgba(20,50,90,.25));
}
.mm-dashboard-earned .mm-badge-svg { width: 100%; height: 100%; display: block; }
.mm-dashboard-earned .mm-badge-art-symbol {
  position: absolute;
  left: 50%;
  top: 49%;
  transform: translate(-50%, -50%);
  color: #f8fcff;
  display: flex;
}
.mm-dashboard-earned .mm-badge-art-symbol svg {
  width: 23px;
  height: 23px;
  filter: drop-shadow(0 1px 1px rgba(0,20,55,.5));
}
.mm-dashboard-earned .is-golden .mm-badge-art-symbol { color: #fff5cc; }
@media (prefers-reduced-motion: reduce) {
  .mm-dashboard-earned { transition: none; }
}

      `}</style>


      <Row className="p-4 align-items-center justify-content-between">
        <Col md="6">
          
<div className="d-flex align-items-center flex-wrap gap-2 mt-3">

  <h4 className="mb-0">
    {t("Welcome Back,", "مرحبًا بعودتك،")}{" "}
    {user?.name || t("User", "مستخدم")}
  </h4>

  
{journeyEnabled && featuredBadge && featuredBadgeDesign && (
  <a
    href="/achievements"
    className="mm-dashboard-earned"
    title={isArabic ? featuredBadge.nameAr : featuredBadge.name}
    aria-label={t("Achievement", "إنجاز") + ": " + (isArabic ? featuredBadge.nameAr : featuredBadge.name)}
    onClick={(event) => {
      event.preventDefault();
      navigate("/achievements");
    }}
  >
    <DashboardAchievementArt badge={featuredBadge} design={featuredBadgeDesign} />
  </a>
)}

</div>


         <p
  className="text-muted mb-0"
  style={{
    fontSize: "21px",
    fontWeight: "500",
    lineHeight: "1.8",
    color: "#334155",
  }}
>
           {t(
  "Here is your medication schedule for today.",
  "إليك جدول أدويتك لهذا اليوم."
)}
          </p>
        </Col>

        <Col
          md="6"
         className="mt-3 mt-md-0 d-flex justify-content-end"
        >
          <button
            className="btn btn-primary"
           style={{
  borderRadius: "10px",
  padding: "13px 24px",
  fontSize: "19px",
  fontWeight: "600",
  lineHeight: "1.5",
}}
            onClick={() =>
              navigate("/medications/add")
            }
          >
           {t("+ Add Medication", "+ إضافة الدواء")}
          </button>
        </Col>
      </Row>

      {doseMessage && (
        <Row className="px-4">
          <Col>
            <Alert color={doseMessageType}>
              {doseMessage}
            </Alert>
          </Col>
        </Row>
      )}

      <Row className="px-4 g-3">
        <Col md="3" className="mb-3">
          <Card className="dashboard-card h-100">
            <CardBody
              style={{
                padding: "14px 18px",
              }}
            >
              <p
                className="text-muted mb-1"
                style={{
                  fontSize: "13px",
                  fontWeight: "500",
                }}
              >
                {t("Today's Doses", "جرعات اليوم")}
              </p>

              <div className="d-flex align-items-end justify-content-between">
                <h3
                  className="mb-0"
                  style={{
                    fontWeight: "700",
                  }}
                >
                  {isLoadingDoses
                    ? "..."
                    : totalDoseCount}
                </h3>

                <small className="text-muted">
                  {t("Scheduled today", "المجدولة اليوم")}
                </small>
              </div>
            </CardBody>
          </Card>
        </Col>

        <Col md="3" className="mb-3">
          <Card className="dashboard-card h-100">
            <CardBody
              style={{
                padding: "14px 18px",
              }}
            >
              <p
                className="text-muted mb-1"
                style={{
                  fontSize: "13px",
                  fontWeight: "500",
                }}
              >
               {t("Upcoming Reminder", "التذكيرات القادمة")}
              </p>

              <div className="d-flex align-items-end justify-content-between">
                <h3
                  className="mb-0"
                  style={{
                    fontWeight: "700",
                  }}
                >
                  {isLoadingDoses
                    ? "..."
                    : upcomingDoses.length}
                </h3>

                <small className="text-muted">
                 {t("Remaining", "المتبقية")}
                </small>
              </div>
            </CardBody>
          </Card>
        </Col>

        <Col md="3" className="mb-3">
          <Card className="dashboard-card missed-card h-100">
            <CardBody
              style={{
                padding: "14px 18px",
              }}
            >
              <p
                className="text-muted mb-1"
                style={{
                  fontSize: "13px",
                  fontWeight: "500",
                }}
              >
                {t("Missed Doses", "الجرعات الفائتة")}
              </p>

              <div className="d-flex align-items-end justify-content-between">
                <h3
                  className="mb-0"
                  style={{
                    fontWeight: "700",
                  }}
                >
                  {isLoadingDoses
                    ? "..."
                    : missedDoses.length}
                </h3>

                <small className="text-muted">
                 {t("Today", "اليوم")}
                </small>
              </div>
            </CardBody>
          </Card>
        </Col>

        <Col md="3" className="mb-3">
          <Card className="dashboard-card adherence-card h-100">
            <CardBody
              style={{
                padding: "14px 18px",
              }}
            >
              <div className="d-flex align-items-center justify-content-between mb-1">
                <p
                  className="text-muted mb-0"
                  style={{
                    fontSize: "13px",
                    fontWeight: "500",
                  }}
                >
                {t("Adherence", "الالتزام بالأدوية")}
                </p>

                <strong
                  style={{
                    fontSize: "18px",
                  }}
                >
                  {isLoadingDoses
                    ? "..."
                    : `${adherencePercentage}%`}
                </strong>
              </div>

              <Progress
                value={adherencePercentage}
                className="mt-2"
                style={{
                  height: "8px",
                  borderRadius: "10px",
                }}
              />

              <p
                className="text-muted mt-2 mb-0"
                style={{
                  fontSize: "17px",
                }}
              >
               {isArabic
  ? `تم تناول ${takenDoses.length} من أصل ${totalDoseCount} جرعة`
  : `${takenDoses.length} of ${totalDoseCount} doses taken`}
              </p>
            </CardBody>
          </Card>
        </Col>
      </Row>

<Row className="px-4 pb-3">
  <Col>
    <Card className="dashboard-card">
      <CardBody className="p-3">

        {/* Card heading */}
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-4">
          <h4 className="mb-0">
            {t("My Caregiver", "مقدم الرعاية الخاص بي")}
          </h4>

          {!isLoadingCaregiver && myCaregiver && (
            <span className="badge bg-success rounded-pill">
              {t("● Connected", "● مرتبط")}
            </span>
          )}
        </div>

        {isLoadingCaregiver ? (
          <p className="text-muted mb-0">
            {t(
              "Loading caregiver...",
              "جارٍ تحميل بيانات مقدم الرعاية..."
            )}
          </p>
        ) : myCaregiver ? (
          <>
            <Row className="align-items-center g-4">

              {/* Caregiver identity */}
              <Col lg="4" md="6">
                <div className="d-flex align-items-center gap-3">

                  <div
                    className="d-flex align-items-center justify-content-center"
                    style={{
                      width: "76px",
                      height: "76px",
                      borderRadius: "50%",
                      background: "rgba(59, 130, 246, 0.12)",
                      color: "#3986e8",
                      flexShrink: 0,
                    }}
                  >
                    <UserRound size={38} strokeWidth={1.7} />
                  </div>

                  <div style={{ minWidth: 0 }}>
                    <h5
  className="mb-1"
  style={{
    overflowWrap: "anywhere",
    fontWeight: "700",
    color: "inherit",
    textTransform: "capitalize",
  }}
>
  {myCaregiver.name}
</h5>

                    {myCaregiver.professionalVerificationStatus ===
                      "Verified" && (
                      <div
                        className="d-flex align-items-center gap-1 mb-1"
                        style={{
                          color: "#3986e8",
                          fontSize: "15px",
                          fontWeight: "600",
                        }}
                      >
                        <BadgeCheck size={18} />
                        {t("Verified Caregiver", "مقدم رعاية موثّق")}
                      </div>
                    )}

                    <div className="text-muted">
                      {myCaregiver.relationship === "Caregiver"
                        ? t("Caregiver", "مقدم رعاية")
                        : myCaregiver.relationship}
                    </div>
                  </div>
                </div>
              </Col>

              {/* Contact information */}
              <Col lg="4" md="6">

                {myCaregiver.email && (
                  <div className="d-flex align-items-center gap-3 mb-3">
                    <Mail
                      size={23}
                      color="#3986e8"
                      style={{ flexShrink: 0 }}
                    />

                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: "14px", opacity: 0.75 }}>
                        {t("Email address", "البريد الإلكتروني")}
                      </div>

                      <div
                        dir="ltr"
                        style={{
                          fontSize: "17px",
                          fontWeight: "500",
                          overflowWrap: "anywhere",
                          textAlign: isArabic ? "right" : "left",
                        }}
                      >
                        {myCaregiver.email}
                      </div>
                    </div>
                  </div>
                )}

                {myCaregiver.phoneNumber && (
                  <div className="d-flex align-items-center gap-3">
                    <Phone
                      size={23}
                      color="#3986e8"
                      style={{ flexShrink: 0 }}
                    />

                    <div>
                      <div style={{ fontSize: "14px", opacity: 0.75 }}>
                        {t("Phone number", "رقم الهاتف")}
                      </div>

                      <div dir="ltr" style={{ fontSize: "17px" }}>
                        {myCaregiver.phoneNumber}
                      </div>
                    </div>
                  </div>
                )}
              </Col>

              {/* Medication management permission */}
              <Col lg="4">
                <div
                  className="p-3"
                  style={{
                    background: "rgba(59, 130, 246, 0.07)",
                    border: "1px solid rgba(59, 130, 246, 0.18)",
                    borderRadius: "12px",
                  }}
                >
                  <div className="d-flex align-items-center gap-2 mb-2">
                    <ShieldCheck
                      size={24}
                      color="#3986e8"
                      style={{ flexShrink: 0 }}
                    />

                    <strong style={{ fontSize: "17px" }}>
                      {t(
                        "Medication Management",
                        "إدارة الأدوية"
                      )}
                    </strong>
                  </div>

                  <div className="mb-2" style={{ fontSize: "14px", opacity: 0.8 }}>
                    {t(
                      "Caregiver access permissions",
                      "صلاحيات مقدم الرعاية"
                    )}
                  </div>

                  <span
                    className={`badge ${
                      myCaregiver.medicationManagementPermission
                        ? "bg-success"
                        : "bg-secondary"
                    }`}
                  >
                    {myCaregiver.medicationManagementPermission
                      ? t("Allowed", "مسموح")
                      : t("Not Allowed", "غير مسموح")}
                  </span>
                </div>
              </Col>
            </Row>

            {/* Action buttons */}
            <div
              className="d-flex justify-content-end flex-wrap gap-3 mt-3 pt-3"
              style={{
                borderTop: "1px solid rgba(148, 163, 184, 0.25)",
              }}
            >
              <Button
                color="primary"
                onClick={() => setChatOpen(true)}
                className="d-flex align-items-center justify-content-center gap-2"
                style={{ borderRadius: "10px" }}
              >
                <MessageCircle size={20} />

                {t("Messages", "الرسائل")}

                {getUnreadCount(myCaregiver.email) > 0 && (
                  <span className="badge rounded-pill bg-danger">
                    {getUnreadCount(myCaregiver.email)}
                  </span>
                )}
              </Button>

              <Button
                color="primary"
                outline
                onClick={() => navigate("/caregiver")}
                className="d-flex align-items-center justify-content-center gap-2"
                style={{ borderRadius: "10px" }}
              >
                <UserRound size={20} />
                {t("View Caregiver", "عرض مقدم الرعاية")}
              </Button>
            </div>
          </>
        ) : (
          <div className="text-center py-4">
            <UserRound size={42} color="#3986e8" />

            <h5 className="mt-3">
              {t(
                "No caregiver connected yet",
                "لا يوجد مقدم رعاية مرتبط حاليًا"
              )}
            </h5>

            <p className="text-muted">
              {t(
                "Connect with a caregiver to receive additional support.",
                "ارتبط بمقدم رعاية للحصول على دعم إضافي."
              )}
            </p>

            <Button
              color="primary"
              onClick={() => navigate("/caregiver")}
            >
              {t("Find a Caregiver", "البحث عن مقدم رعاية")}
            </Button>
          </div>
        )}
      </CardBody>
    </Card>
  </Col>
</Row>

      <Row className="p-4 pt-2">
        <Col md="8" className="mb-4">
          <Card className="dashboard-card h-100">
            <CardBody>
              <h4 className="mb-3">
                {t("Today's Medication Overview", "نظرة عامة على أدوية اليوم")}
              </h4>

              {isLoadingDoses && (
                <Alert color="info">
                  {t("Loading today's medications...", "جارٍ تحميل أدوية اليوم...")}
                </Alert>
              )}

              {!isLoadingDoses &&
                todayDoses.length === 0 && (
                  <div className="text-center py-5">
                    <h5>
                     {t("No medications scheduled today", "لا توجد أدوية مجدولة اليوم")}
                    </h5>

                    <p className="text-muted mb-3">
                     {t(
  "Add a medication and choose its reminder time to see it here.",
  "أضف دواءً وحدد وقت التذكير ليظهر هنا."
)}
                    </p>

                    <Button
                      color="primary"
                      onClick={() =>
                        navigate(
                          "/medications/add"
                        )
                      }
                    >
                    {t("Add Medication", "إضافة دواء")}
                    </Button>
                  </div>
                )}

              {!isLoadingDoses &&
                todayDoses.length > 0 && (
                  <div
                    style={{
                      overflowX: "auto",
                    }}
                  >
                    <table className="dashboard-table">
                      <thead>
                        <tr>
                          <th>{t("Name", "اسم الدواء")}</th>
                          <th>{t("Dosage", "الجرعة")}</th>
                          <th>{t("Time", "الوقت")}</th>
                          <th>{t("Status", "الحالة")}</th>
                          <th>{t("Action", "الإجراء")}</th>
                        </tr>
                      </thead>

                      <tbody>
                        {todayDoses.map(
                          (dose) => (
                            <tr key={dose._id}>
                              <td>
                                {
                                  dose.medicationName
                                }
                              </td>

                              

<td className="medication-dosage">
  <span dir="auto">
    {formatDosage(dose.dosage)}
  </span>
</td>



                              <td>
                                {formatTime(
                                  dose.scheduledTime
                                )}
                              </td>

                              <td>
                                <span
                                  className={getStatusClass(
                                    dose.status
                                  )}
                                >
                                  {isArabic
  ? ({
      Taken: "تم تناوله",
      Missed: "فائت",
      Upcoming: "قادم",
      Skipped: "تم تخطيه"
    }[dose.status] || dose.status)
  : dose.status}
                                </span>
                              </td>

                              <td>
                                {dose.status ===
                                  "Upcoming" ||
                                dose.status ===
                                  "Missed" ? (
                                  <div className="d-flex flex-wrap gap-2">
                                    <Button
                                      color="success"
                                      size="sm"
                                      disabled={
                                        processingDoseId ===
                                        dose._id
                                      }
                                      onClick={() =>
                                        handleDoseStatus(
                                          dose._id,
                                          "Taken"
                                        )
                                      }
                                    >
                                      {processingDoseId ===
                                      dose._id
                                        ? t("Updating...", "جارٍ التحديث...")

: dose.status === "Missed"
  ? t("Taken Late", "تناولتها متأخرًا")
  : t("Mark as Taken", "تم التناول")}

                                    </Button>

                                    {dose.status ===
                                      "Upcoming" && (
                                      <Button
                                        color="secondary"
                                        outline
                                        size="sm"
                                        disabled={
                                          processingDoseId ===
                                          dose._id
                                        }
                                        onClick={() =>
                                          handleDoseStatus(
                                            dose._id,
                                            "Skipped"
                                          )
                                        }
                                      >
                                        {t("Skip", "تخطي")}
                                      </Button>
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-muted">
                                    {dose.status ===
                                    "Taken"
                                      ? t("Dose completed", "تم إكمال الجرعة")
: t("Dose updated", "تم تحديث الجرعة")}
                                  </span>
                                )}
                              </td>
                            </tr>
                          )
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
            </CardBody>
          </Card>
        </Col>

        <Col md="4" className="mb-4">
          <Card className="dashboard-card h-100">
            <CardBody>
              <h4 className="mb-3">
               {t("Today's Reminder", "تذكيرات اليوم")}
              </h4>

              {isLoadingDoses && (
                <Alert color="info">
                 {t("Loading reminders...", "جارٍ تحميل التذكيرات...")}
                </Alert>
              )}

              {!isLoadingDoses &&
                nextReminders.length === 0 && (
                  <div className="text-center py-5">
                    <h5>
                      {t("No upcoming reminders", "لا توجد تذكيرات قادمة")}
                    </h5>

                    <p className="text-muted mb-0">
                     {t(
  "You have no remaining scheduled doses today.",
  "ليس لديك أي جرعات متبقية مجدولة لهذا اليوم."
)}
                    </p>
                  </div>
                )}

              {nextReminders.map((reminder, index) => (
  <div
    key={`${reminder.medicationName}-${reminder.dosage}`}
    className={
      index > 0
        ? "reminder-box mt-3"
        : "reminder-box"
    }
  >
    <h5>{reminder.medicationName}</h5>

    
<p className="mb-2">
  {formatDosage(reminder.dosage)}
</p>


    {reminder.doses.map((dose) => (
      <div
        key={dose._id}
        className="d-flex justify-content-between align-items-center mb-2"
      >
        <span className="text-muted">
          {formatTime(dose.scheduledTime)}
        </span>

        <span className="badge bg-warning text-dark">
         {t("Upcoming", "قادم")}
        </span>
      </div>
    ))}
  </div>
))}

              {missedDoses.length > 0 && (
                <Alert
                  color="danger"
                  className="mt-3 mb-0"
                >
                 {isArabic
  ? `لديك ${missedDoses.length} جرعة فائتة. لا يزال بإمكانك تسجيلها كجرعات تم تناولها متأخرًا من جدول الأدوية.`
  : `You have ${missedDoses.length} missed dose${missedDoses.length !== 1 ? "s" : ""}. You can still mark them as taken late from the medication overview.`}
                </Alert>
              )}

              {skippedDoses.length > 0 && (
                <Alert
                  color="secondary"
                  className="mt-3 mb-0"
                >
                 {isArabic
  ? `لقد تخطيت ${skippedDoses.length} جرعة اليوم.`
  : `You skipped ${skippedDoses.length} dose${skippedDoses.length !== 1 ? "s" : ""} today.`}
                </Alert>
              )}
            </CardBody>
          </Card>
        </Col>
      </Row>


{/* ACHIEVEMENT CELEBRATION */}
     

<CaregiverChat
  isOpen={chatOpen}
  toggle={() => setChatOpen(false)}
  userEmail={user?.email}
  otherEmail={myCaregiver?.email}
  otherName={myCaregiver?.name}
  isArabic={isArabic}
  theme={localStorage.getItem("medimind-theme") || "light"}
/>
      <Footer />
    </Container>

  );
};

export default Home;