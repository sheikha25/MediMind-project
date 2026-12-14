
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import medimindlogo from "../assets/medimindlogo.jpg";
import { logout } from "../features/UserSlice";
import NotificationBell from "./NotificationBell";
import axios from "axios";
import { Pill, CalendarCheck2, Flame, HeartPulse, Shield } from "lucide-react";

const badgeDesigns = {
  little_healer: { Icon: Pill, color: "#3C78C5", light: "#B9DDFF", dark: "#17396F" },
  routine_guardian: { Icon: CalendarCheck2, color: "#238E99", light: "#B4F4E9", dark: "#104C60" },
  streak_royalty: { Icon: Flame, color: "#8062BC", light: "#E6C8FF", dark: "#42236F" },
  medication_master: { Icon: HeartPulse, color: "#2C9E8E", light: "#AEF3D7", dark: "#13564E" },
  monthly_champion: { Icon: CalendarCheck2, color: "#5179BF", light: "#C8DEFF", dark: "#23416D" },
  dedication_legend: { Icon: Shield, color: "#D69A26", light: "#FFE69B", dark: "#7E460C" },
};


const HeaderAchievementArt = ({ badge, design }) => {
  const id = badge.id;
  const Icon = design.Icon;
  const golden = id === "dedication_legend";
  const gradientId = `mm-header-shield-${id}`;
  const innerId = `mm-header-inset-${id}`;
  const metalId = `mm-header-metal-${id}`;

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


const Header = () => {
  const [language, setLanguage] = useState(
    () => localStorage.getItem("medimindLanguage") || "en"
  );

  const isArabic = language === "ar";
  const t = (english, arabic) => (isArabic ? arabic : english);

  useEffect(() => {
    const updateLanguage = () => {
      setLanguage(localStorage.getItem("medimindLanguage") || "en");
    };

    window.addEventListener("medimind-language-change", updateLanguage);
    window.addEventListener("medimindLanguageChanged", updateLanguage);
    window.addEventListener("storage", updateLanguage);

    return () => {
      window.removeEventListener("medimind-language-change", updateLanguage);
      window.removeEventListener("medimindLanguageChanged", updateLanguage);
      window.removeEventListener("storage", updateLanguage);
    };
  }, []);

  const user = useSelector((state) => state.user.user);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();

  const [gamificationEnabled, setGamificationEnabled] = useState(true);
  const [earnedBadge, setEarnedBadge] = useState(null);

  // This is the same per-patient key used by AchievementJourney.jsx.
  const gamificationKey = user?.email
    ? `medimindGamification:${user.email.trim().toLowerCase()}`
    : null;

useEffect(() => {
  const syncGamification = () => {
    const email = user?.email?.trim().toLowerCase();

    const joined =
      localStorage.getItem(
        `medimindAchievementJourney:${email}`
      ) === "joined";

    const enabled =
      localStorage.getItem(
        `medimindGamification:${email}`
      ) !== "false";

    setGamificationEnabled(!!email && joined && enabled);
  };

    syncGamification();
    window.addEventListener("medimind-gamification-change", syncGamification);
    window.addEventListener("storage", syncGamification);
    return () => {
      window.removeEventListener("medimind-gamification-change", syncGamification);
      window.removeEventListener("storage", syncGamification);
    };
  }, [gamificationKey]);

  useEffect(() => {
    let active = true;
    setEarnedBadge(null);

    if (!user?.email || !gamificationEnabled) return;

    axios.get(
      `http://localhost:3002/patient/achievements/${encodeURIComponent(user.email)}`
    ).then((response) => {
      if (!active) return;
      const unlocked = (response.data?.achievements || []).filter(
        (badge) => badge.unlocked
      );
      // Display the most recently unlocked badge; prefer actual timestamps.
      const recentBadge = [...unlocked].sort((a, b) => {
        const aTime = a.unlockedAt ? new Date(a.unlockedAt).getTime() : 0;
        const bTime = b.unlockedAt ? new Date(b.unlockedAt).getTime() : 0;
        return bTime - aTime;
      })[0] || null;
      setEarnedBadge(recentBadge);
    }).catch((error) => {
      console.error("Header achievement error:", error);
      if (active) setEarnedBadge(null);
    });

    return () => { active = false; };
  }, [user?.email, gamificationEnabled, location.pathname]);

  const earnedBadgeDesign = earnedBadge
    ? badgeDesigns[earnedBadge.id] || badgeDesigns.little_healer
    : null;

  const handleLogout = () => {
    if (
      window.confirm(
        t(
          "Are you sure you want to logout from MediMind?",
          "هل أنت متأكد من تسجيل الخروج من MediMind؟"
        )
      )
    ) {
      dispatch(logout());
      navigate("/Splashscreen");
    }
  };

  const navItems = [
    { to: "/home", en: "Dashboard", ar: "لوحة التحكم" },
    { to: "/medications", en: "Medications", ar: "الأدوية" },
    { to: "/reports", en: "Reports", ar: "التقارير" },
    { to: "/analytics", en: "Analytics", ar: "التحليلات" },
    { to: "/achievements", en: "Achievements", ar: "الإنجازات" },
    { to: "/caregiver", en: "Caregiver", ar: "مقدم الرعاية" },
    { to: "/settings", en: "Settings", ar: "الإعدادات" },
  ];

  const isActivePage = (path) =>
    location.pathname === path ||
    location.pathname.startsWith(`${path}/`);

  return (
    <header
      className="medimind-patient-header"
      dir={isArabic ? "rtl" : "ltr"}
    >
      <style>{`
        /*
           HEADER CONTAINER
     */

        .medimind-patient-header {
          background: #ffffff !important;
          border-bottom: 1px solid #e5e7eb;
          box-shadow: 0 3px 12px rgba(0, 0, 0, 0.06);
          width: 100%;
          position: sticky;
top: 0;
z-index: 1030;
        }

        .medimind-patient-header .mm-header-inner {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: nowrap;
          gap: 18px;
          padding: 12px 22px;
          min-height: 88px;
          max-width: 1600px;
          margin: 0 auto;
        }

        /* 
           LOGO + NAVIGATION
         */

        .medimind-patient-header .mm-header-main {
          display: flex;
          align-items: center;
          flex: 1 1 auto;
          min-width: 0;
          gap: 22px;
        }

        .medimind-patient-header .mm-header-logo {
          width: 115px;
          height: auto;
          object-fit: contain;
          flex-shrink: 0;
          display: block;
        }

        .medimind-patient-header .mm-header-nav {
          display: flex;
          align-items: center;
          flex-wrap: nowrap;
          flex: 1 1 auto;
          min-width: 0;
          gap: 17px;
          overflow-x: auto;
          scrollbar-width: none;
          -ms-overflow-style: none;
        }

        .medimind-patient-header .mm-header-nav::-webkit-scrollbar {
          display: none;
        }

        .medimind-patient-header .mm-header-nav .nav-link {
          color: #233e64 !important;
          opacity: 1 !important;
          font-size: 16px;
          font-weight: 600;
          line-height: 1.5;
          text-decoration: none;
          white-space: nowrap;
          padding: 9px 3px;
          border-bottom: 2px solid transparent;
          background: transparent !important;
          transition: color 0.2s ease, border-color 0.2s ease;
        }

        .medimind-patient-header .mm-header-nav .nav-link:hover,
        .medimind-patient-header .mm-header-nav .nav-link:focus-visible {
          color: #1769d2 !important;
          border-bottom-color: #93c5fd;
          text-decoration: none;
        }

        .medimind-patient-header .mm-header-nav .nav-link.mm-active {
          color: #155cb5 !important;
          font-weight: 700;
          border-bottom-color: #155cb5;
        }

        /*
           NOTIFICATIONS + PROFILE + LOGOUT
        */

        .medimind-patient-header .mm-header-actions {
          display: flex;
          align-items: center;
          justify-content: flex-end;
          flex-shrink: 0;
          gap: 14px;
        }

        .medimind-patient-header .mm-header-actions > * {
          flex-shrink: 0;
        }


.medimind-patient-header .mm-header-patient-name {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  justify-content: center;
  min-width: 0;
  max-width: 180px;
  line-height: 1.4;
  text-align: end;
}

.medimind-patient-header .mm-header-patient-label {
  color: #64748b !important;
  font-size: 11px;
  font-weight: 500;
}

.medimind-patient-header .mm-header-patient-value {
  color: #17418c !important;
  font-size: 14px;
  font-weight: 700;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media (max-width: 900px) {
  .medimind-patient-header .mm-header-patient-name {
    max-width: 90px;
  }

  .medimind-patient-header .mm-header-patient-value {
    font-size: 12px;
  }
}

@media (max-width: 576px) {
  .medimind-patient-header .mm-header-patient-name {
    max-width: 65px;
  }

  .medimind-patient-header .mm-header-patient-label {
    font-size: 9px;
  }

  .medimind-patient-header .mm-header-patient-value {
    font-size: 11px;
  }
}


        .medimind-patient-header .mm-header-profile {
          width: 56px;
          height: 56px;
          border-radius: 50%;
          object-fit: cover;
          border: 2px solid #d9e0e9;
          background-color: #f8fafc;
          display: block;
        }

        .medimind-patient-header .mm-header-logout {
          border-radius: 10px;
          padding: 10px 15px;
          white-space: nowrap;
          font-size: 15px;
          font-weight: 600;
          line-height: 1.5;
          background-color: #dc3545;
          border-color: #dc3545;
          transition: background-color 0.2s ease;
        }

        .medimind-patient-header .mm-header-logout:hover {
          background-color: #bb2d3b;
          border-color: #bb2d3b;
        }


        /* Achievement badge beside the patient name */
        .medimind-patient-header .mm-header-name-with-badge {
          display: flex;
          align-items: center;
          gap: 9px;
          max-width: 230px;
          flex: 0 1 auto;
          min-width: 0;
        }

        .medimind-patient-header .mm-header-name-with-badge .mm-header-patient-name {
          min-width: 0;
          flex: 0 1 auto;
        }

        .medimind-patient-header .mm-header-name-with-badge .mm-header-patient-value {
          min-width: 0;
        }
        .medimind-patient-header .mm-header-earned-badge {
          flex: 0 0 auto;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 34px;
          height: 35px;
          text-decoration: none;
          border-radius: 7px;
          transition: transform .18s ease;
        }
        @media (max-width: 900px) {
          .medimind-patient-header .mm-header-name-with-badge { gap: 5px; }
          .medimind-patient-header .mm-header-earned-badge,
          .medimind-patient-header .mm-header-earned-badge .mm-badge-art { width: 27px; height: 28px; }
        }
        .medimind-patient-header .mm-header-earned-badge:hover {
          transform: scale(1.12);
        }
        .medimind-patient-header .mm-header-earned-badge:focus-visible {
          outline: 2px solid #1769d2;
          outline-offset: 2px;
        }
        .medimind-patient-header .mm-header-earned-badge .mm-badge-art {
          display: block;
          position: relative;
          width: 34px;
          height: 35px;
          filter: drop-shadow(0 2px 2px rgba(20, 50, 90, .25));
        }
        .medimind-patient-header .mm-header-earned-badge .mm-badge-svg {
          display: block;
          width: 100%;
          height: 100%;
        }
        .medimind-patient-header .mm-header-earned-badge .mm-badge-art-symbol {
          position: absolute;
          left: 50%;
          top: 49%;
          transform: translate(-50%, -50%);
          display: flex;
          color: #f8fcff;
        }
        .medimind-patient-header .mm-header-earned-badge .mm-badge-art-symbol svg {
          width: 11px;
          height: 11px;
          filter: drop-shadow(0 1px 1px rgba(0, 20, 55, .5));
        }
        .medimind-patient-header .mm-header-earned-badge .is-golden .mm-badge-art-symbol {
          color: #fff5cc;
        }

        /* 
           ARABIC SUPPORT
         */

        .medimind-patient-header[dir="rtl"] .mm-header-nav .nav-link {
          font-family: Tahoma, Arial, sans-serif;
          font-size: 16px;
        }

        .medimind-patient-header[dir="rtl"] .mm-header-actions {
          justify-content: flex-start;
        }

        /* 
           DARK MODE
           Keep the original white header
         */

        body.dark-theme .medimind-patient-header,
        body.dark-mode .medimind-patient-header,
        [data-theme="dark"] .medimind-patient-header {
          background: #ffffff !important;
          border-bottom-color: #e5e7eb;
        }

        body.dark-theme .medimind-patient-header .mm-header-nav .nav-link,
        body.dark-mode .medimind-patient-header .mm-header-nav .nav-link,
        [data-theme="dark"] .medimind-patient-header .mm-header-nav .nav-link {
          color: #233e64 !important;
        }

        body.dark-theme .medimind-patient-header .mm-header-nav .nav-link.mm-active,
        body.dark-mode .medimind-patient-header .mm-header-nav .nav-link.mm-active,
        [data-theme="dark"] .medimind-patient-header .mm-header-nav .nav-link.mm-active {
          color: #155cb5 !important;
        }

        /* 
           RESPONSIVE DESIGN
        */

        @media (max-width: 1200px) {
          .medimind-patient-header .mm-header-inner {
            gap: 12px;
            padding: 11px 14px;
          }

          .medimind-patient-header .mm-header-main {
            gap: 13px;
          }

          .medimind-patient-header .mm-header-logo {
            width: 100px;
          }

          .medimind-patient-header .mm-header-nav {
            gap: 11px;
          }

          .medimind-patient-header .mm-header-nav .nav-link,
          .medimind-patient-header[dir="rtl"] .mm-header-nav .nav-link {
            font-size: 14px;
          }

          .medimind-patient-header .mm-header-actions {
            gap: 9px;
          }
        }

        @media (max-width: 900px) {
          .medimind-patient-header .mm-header-inner {
            min-height: 72px;
            padding: 9px 10px;
            gap: 8px;
          }

          .medimind-patient-header .mm-header-main {
            gap: 9px;
          }

          .medimind-patient-header .mm-header-logo {
            width: 85px;
          }

          .medimind-patient-header .mm-header-nav {
            gap: 8px;
          }

          .medimind-patient-header .mm-header-nav .nav-link,
          .medimind-patient-header[dir="rtl"] .mm-header-nav .nav-link {
            font-size: 12px;
            padding: 7px 2px;
          }

          .medimind-patient-header .mm-header-actions {
            gap: 7px;
          }

          .medimind-patient-header .mm-header-profile {
            width: 34px;
            height: 34px;
          }

          .medimind-patient-header .mm-header-logout {
            font-size: 12px;
            padding: 7px 9px;
          }
        }

        @media (max-width: 576px) {
          .medimind-patient-header .mm-header-inner {
            gap: 6px;
            padding: 8px;
          }

          .medimind-patient-header .mm-header-logo {
            width: 70px;
          }

          .medimind-patient-header .mm-header-main {
            gap: 7px;
          }

          .medimind-patient-header .mm-header-actions {
            gap: 5px;
          }

          .medimind-patient-header .mm-header-profile {
            width: 30px;
            height: 30px;
          }

          .medimind-patient-header .mm-header-logout {
            font-size: 11px;
            padding: 6px;
          }
        }

        /* Make header cover the full viewport width */
.medimind-patient-header {
  width: 100vw !important;
  max-width: none !important;
  margin-left: calc(50% - 50vw) !important;
  margin-right: calc(50% - 50vw) !important;
  box-sizing: border-box;
}

/* Keep header content aligned */
.medimind-patient-header .mm-header-inner {
  max-width: none;
  width: 100%;
  box-sizing: border-box;
  padding-left: 30px;
  padding-right: 30px;
}

@media (min-width: 901px) {
  .medimind-patient-header .mm-header-nav .nav-link,
  .medimind-patient-header[dir="rtl"] .mm-header-nav .nav-link {
    font-size: 20px;
    font-weight: 600;
  }

  .medimind-patient-header .mm-header-nav {
    gap: 22px;
  }

  .medimind-patient-header .mm-header-logo {
    width: 130px;
  }

  .medimind-patient-header .mm-header-patient-value {
    font-size: 18px;
  }

  .medimind-patient-header .mm-header-patient-label {
    font-size: 14px;
  }

  .medimind-patient-header .mm-header-logout {
    font-size: 18px;
  }

  .medimind-patient-header .mm-header-earned-badge,
  .medimind-patient-header .mm-header-earned-badge .mm-badge-art {
    width: 42px;
    height: 43px;
  }
}
 @media (min-width: 901px) {
  /* Notification bell */
  .medimind-patient-header .mm-header-actions > :first-child {
    transform: scale(1.25);
    margin-inline: 6px;
  }

  /* Patient username */
  .medimind-patient-header .mm-header-patient-value {
    font-size: 22px !important;
    font-weight: 700;
  }

  /* Patient role label */
  .medimind-patient-header .mm-header-patient-label {
    font-size: 17px !important;
    font-weight: 500;
  }

  /* Space between header items */
  .medimind-patient-header .mm-header-actions {
    gap: 18px;
  }
}
      `}</style>

      <div className="mm-header-inner">
        <div className="mm-header-main">
          <img
            src={medimindlogo}
            className="mm-header-logo"
            alt="MediMind logo"
          />

          <nav
            className="mm-header-nav"
            aria-label={t("Patient navigation", "تنقل المريض")}
          >
            {navItems.map(({ to, en, ar }) => (
              <Link
                key={to}
                to={to}
                className={`nav-link${
                  isActivePage(to) ? " mm-active" : ""
                }`}
                aria-current={isActivePage(to) ? "page" : undefined}
              >
                {t(en, ar)}
              </Link>
            ))}
          </nav>
        </div>

        <div className="mm-header-actions">
          <NotificationBell />


{user?.name && (
  <div className="mm-header-name-with-badge">
    <div className="mm-header-patient-name">
     <span
  className="mm-header-patient-value"
  title={user.name}
  dir="auto"
>
        {user.name}
      </span>
      <span className="mm-header-patient-label">
        {t("Patient", "المريض")}
      </span>
    </div>

    {gamificationEnabled && earnedBadge && earnedBadgeDesign && (
      <Link
        to="/achievements"
        className="mm-header-earned-badge"
        title={isArabic ? earnedBadge.nameAr : earnedBadge.name}
        aria-label={t("Achievement", "إنجاز") + ": " +
          (isArabic ? earnedBadge.nameAr : earnedBadge.name)}
      >
        <HeaderAchievementArt badge={earnedBadge} design={earnedBadgeDesign} />
      </Link>
    )}
  </div>
)}

          <img
            src={
              user?.profilepic
                ? `http://localhost:3002${user.profilepic}`
                : "https://cdn-icons-png.flaticon.com/512/3135/3135715.png"
            }
            alt={t("Profile", "الصورة الشخصية")}
            className="mm-header-profile"
          />

          <button
            type="button"
            className="btn btn-danger mm-header-logout"
            onClick={handleLogout}
          >
            {t("Logout", "تسجيل الخروج")}
          </button>
        </div>
      </div>
    </header>
  );
};

export default Header;
