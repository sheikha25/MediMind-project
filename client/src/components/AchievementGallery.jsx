
import { useState } from "react";
import { Row, Col, Card, CardBody, Progress } from "reactstrap";

const badgeStyles = {
  little_healer: {
    color: "#4A9BE8",
    accent: "#DCEEFF",
    symbol: "💊",
  },
  routine_guardian: {
    color: "#DDAA43",
    accent: "#FFF0C6",
    symbol: "🛡️",
  },
  streak_royalty: {
    color: "#9B72D9",
    accent: "#EDDEFF",
    symbol: "👑",
  },
  medication_master: {
    color: "#36AFA4",
    accent: "#D5F5EF",
    symbol: "💖",
  },
  monthly_champion: {
    color: "#8999BE",
    accent: "#E8EDFF",
    symbol: "🌟",
  },
  dedication_legend: {
    color: "#CF8CBF",
    accent: "#FFE3F5",
    symbol: "💎",
  },
};

// Small illustrated mascot that lives inside each medal.
const MedalCharacter = ({ symbol, color }) => (
  <svg
    viewBox="0 0 110 110"
    width="92"
    height="92"
    role="img"
    aria-label="Smiling medication mascot"
  >
    <defs>
      <linearGradient id="medimind-mascot-fill"
        x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#ffffff" />
        <stop offset="100%" stopColor="#BBDCF5" />
      </linearGradient>
    </defs>

    {/* Friendly pill-shaped character */}
    <g transform="rotate(-25 55 57)">
      <rect
        x="25"
        y="29"
        width="60"
        height="62"
        rx="28"
        fill="url(#medimind-mascot-fill)"
        stroke={color}
        strokeWidth="3"
      />
      <path
        d="M25 60 H85 V63 Q85 91 56 91 Q25 91 25 63 Z"
        fill={color}
        opacity="0.85"
      />
      <ellipse cx="44" cy="51" rx="3" ry="4"
        fill="#26364C" />
      <ellipse cx="67" cy="51" rx="3" ry="4"
        fill="#26364C" />
      <path
        d="M46 63 Q56 73 67 63"
        fill="none"
        stroke="#26364C"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <circle cx="36" cy="59" r="5"
        fill="#F6A5AE" opacity="0.65" />
      <circle cx="76" cy="59" r="5"
        fill="#F6A5AE" opacity="0.65" />
    </g>

    {/* Individual achievement symbol */}
    <text x="78" y="31" textAnchor="middle"
      fontSize="25">
      {symbol}
    </text>
  </svg>
);

const AchievementGallery = ({
  achievements = [],
  language = "en",
}) => {
  const isArabic = language === "ar";
  const t = (en, ar) => isArabic ? ar : en;

  const [selectedId, setSelectedId] = useState(null);

  const earned = achievements.filter(
    (badge) => badge.unlocked
  ).length;

  const selectedBadge =
    achievements.find(
      (badge) => badge.id === selectedId
    ) || null;

  return (
    <section
      className="medimind-achievements px-4 pb-4"
      dir={isArabic ? "rtl" : "ltr"}
    >
      <style>{`
        .medimind-achievements {
          color: #24364d;
        }

        .medimind-achievements .achievement-panel {
          border-radius: 22px;
          border: 1px solid #dce8f4;
          background: #ffffff;
          box-shadow: 0 6px 24px rgba(38,90,150,.07);
        }

        .medimind-achievements .achievement-tile {
          width: 100%;
          height: 100%;
          min-height: 220px;
          background: #f8fbff;
          border: 2px solid #e2eaf4;
          border-radius: 20px;
          padding: 18px 10px;
          text-align: center;
          cursor: pointer;
          color: #24364d;
          transition: transform .2s, border-color .2s;
        }

        .medimind-achievements .achievement-tile:hover {
          transform: translateY(-4px);
          border-color: #85b7ea;
        }

        .medimind-achievements .achievement-tile:focus-visible {
          outline: 3px solid #3988d1;
          outline-offset: 3px;
        }

        .medimind-achievements .medal-shell {
          width: 128px;
          height: 128px;
          margin: 0 auto 12px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          position: relative;
          border: 5px double var(--badge-color);
          background:
            radial-gradient(circle at 30% 25%,
              #ffffff, var(--badge-accent));
          box-shadow:
            0 5px 0 rgba(20,50,90,.09),
            inset 0 0 0 5px rgba(255,255,255,.65);
        }

        .medimind-achievements .medal-shell::after {
          content: "✦";
          position: absolute;
          top: 8px;
          right: 12px;
          color: var(--badge-color);
          font-size: 19px;
        }

        .medimind-achievements .badge-locked .medal-shell {
          filter: grayscale(1);
          opacity: .55;
        }

        .medimind-achievements .badge-name {
          font-size: 16px;
          font-weight: 700;
          margin: 8px 0;
        }

        .medimind-achievements .badge-status {
          font-size: 13px;
          font-weight: 600;
        }

        .medimind-achievements .badge-detail {
          border-radius: 16px;
          background: #edf5ff;
          padding: 18px;
          color: #24364d;
        }

        body.dark-theme .medimind-achievements,
        body.dark-mode .medimind-achievements {
          color: #f1f5f9;
        }

        body.dark-theme .medimind-achievements .achievement-panel,
        body.dark-mode .medimind-achievements .achievement-panel {
          background: #17283a;
          border-color: #344a61;
          color: #f1f5f9;
        }

        body.dark-theme .medimind-achievements .achievement-tile,
        body.dark-mode .medimind-achievements .achievement-tile {
          background: #20354b;
          border-color: #40546c;
          color: #f1f5f9;
        }

        body.dark-theme .medimind-achievements .badge-detail,
        body.dark-mode .medimind-achievements .badge-detail {
          background: #263d56;
          color: #f1f5f9;
        }

        @media (prefers-reduced-motion: reduce) {
          .medimind-achievements .achievement-tile {
            transition: none;
          }
        }
      `}</style>

      <Card className="achievement-panel">
        <CardBody className="p-4">
          <div className="d-flex justify-content-between
            align-items-center flex-wrap gap-3 mb-3">
            <div>
              <h4 className="fw-bold mb-1">
                🏆 {t(
                  "My Achievement Collection",
                  "مجموعة إنجازاتي"
                )}
              </h4>
              <p className="text-muted mb-0">
                {t(
                  "Every milestone deserves recognition!",
                  "كل إنجاز يستحق التقدير!"
                )}
              </p>
            </div>

            <strong>
              {earned} / {achievements.length}{" "}
              {t("Unlocked", "مكتسبة")}
            </strong>
          </div>

          <Progress
            value={
              achievements.length
                ? (earned / achievements.length) * 100
                : 0
            }
            color="info"
            style={{
              height: "10px",
              borderRadius: "10px",
            }}
            className="mb-4"
          />

          <Row className="g-3">
            {achievements.map((badge) => {
              const design =
                badgeStyles[badge.id] || {
                  color: "#5B91C8",
                  accent: "#E4F1FD",
                  symbol: "⭐",
                };

              const percentage = Math.min(
                100,
                Math.round(
                  ((badge.progress || 0) /
                    Math.max(1, badge.required)) * 100
                )
              );

              return (
                <Col xs="6" md="4" lg="4"
                  key={badge.id}>
                  <button
                    type="button"
                    className={`achievement-tile ${
                      badge.unlocked
                        ? "badge-earned"
                        : "badge-locked"
                    }`}
                    onClick={() =>
                      setSelectedId(badge.id)
                    }
                    aria-label={
                      isArabic
                        ? badge.nameAr
                        : badge.name
                    }
                  >
                    <div
                      className="medal-shell"
                      style={{
                        "--badge-color": design.color,
                        "--badge-accent": design.accent,
                      }}
                    >
                      <MedalCharacter
                        color={design.color}
                        symbol={design.symbol}
                      />
                    </div>

                    <div className="badge-name">
                      {isArabic
                        ? badge.nameAr
                        : badge.name}
                    </div>

                    <div className="badge-status">
                      {badge.unlocked
                        ? t("✨ Unlocked", "✨ مكتسبة")
                        : t("🔒 Locked", "🔒 مقفلة")}
                    </div>

                    {!badge.unlocked && (
                      <div className="mt-2">
                        <div className="small mb-1">
                          {badge.progress || 0}
                          /{badge.required}
                        </div>
                        <Progress
                          value={percentage}
                          color="info"
                          style={{ height: "5px" }}
                        />
                      </div>
                    )}
                  </button>
                </Col>
              );
            })}
          </Row>

          {achievements.length === 0 && (
            <p className="text-muted text-center mt-3">
              {t(
                "Achievements are not available yet.",
                "الإنجازات غير متاحة حاليًا."
              )}
            </p>
          )}

          {selectedBadge && (
            <div className="badge-detail mt-4">
              <div className="d-flex
                justify-content-between align-items-start">
                <h5 className="fw-bold">
                  {isArabic
                    ? selectedBadge.nameAr
                    : selectedBadge.name}
                </h5>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary"
                  onClick={() => setSelectedId(null)}
                  aria-label={t("Close", "إغلاق")}
                >
                  ×
                </button>
              </div>

              <p className="mb-2">
                {isArabic
                  ? selectedBadge.descriptionAr
                  : selectedBadge.description}
              </p>

              <strong>
                {selectedBadge.unlocked
                  ? t(
                      "🏆 Achievement Unlocked!",
                      "🏆 تم فتح الإنجاز!"
                    )
                  : t(
                      "Keep tracking your progress!",
                      "استمر في متابعة تقدمك!"
                    )}
              </strong>
            </div>
          )}
        </CardBody>
      </Card>
    </section>
  );
};

export default AchievementGallery;
