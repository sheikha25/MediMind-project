
import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import axios from "axios";

import AchievementCelebration from "./AchievementCelebration";

import {
  Card,
  CardBody,
  Button,
} from "reactstrap";


/* TEMPORARY CELEBRATION DEMO */
const achievementDefinitions = [
  {
    id: "little_healer",
    name: "Beginner",
    nameAr: "أولى الخطوات",
    description: "Take and record your first scheduled medication dose.",
    descriptionAr: "تناول وسجّل أول جرعة دواء مجدولة.",
  },
  {
    id: "routine_guardian",
    name: "Routine Keeper",
    nameAr: "حارس الروتين",
    description: "Successfully complete all scheduled doses for one treatment day.",
    descriptionAr: "أكمل جميع الجرعات المجدولة ليوم علاجي واحد بنجاح.",
  },
  {
    id: "streak_royalty",
    name: "Streak Champion",
    nameAr: "بطل الاستمرارية",
    description: "Successfully complete 3 consecutive scheduled treatment days.",
    descriptionAr: "أكمل ٣ أيام علاجية مجدولة متتالية بنجاح.",
  },
  {
    id: "medication_master",
    name: "Medication Master",
    nameAr: "خبير الالتزام",
    description: "Achieve at least 90% adherence across 10 scheduled doses or successfully complete a qualifying short treatment course.",
    descriptionAr: "حقق التزامًا لا يقل عن ٩٠٪ عبر ١٠ جرعات مجدولة، أو أكمل دورة علاجية قصيرة مؤهلة بنجاح.",
  },
  {
    id: "monthly_champion",
    name: "Monthly Champion",
    nameAr: "بطل الشهر",
    description: "Achieve at least 90% adherence across 30 scheduled medication days.",
    descriptionAr: "حقق التزامًا لا يقل عن ٩٠٪ خلال ٣٠ يومًا علاجيًا مجدولًا.",
  },
  {
    id: "dedication_legend",
    name: "Dedication Legend",
    nameAr: "أسطورة الالتزام",
    description: "Earn Medication Master, then complete additional qualifying treatment milestones.",
    descriptionAr: "احصل على شارة خبير الالتزام، ثم أكمل إنجازات علاجية إضافية مؤهلة.",
  },
];
/* END TEMPORARY CELEBRATION DEMO */


const FeedbackSettings = () => {
  const user = useSelector((state) => state.user.user);

  const [language, setLanguage] = useState(
    () => localStorage.getItem("medimindLanguage") || "en"
  );

  const isArabic = language === "ar";
  const t = (en, ar) => (isArabic ? ar : en);

  // Account identity comes from the logged-in user and is not editable here.
  const name = user?.name || "";
  const email = user?.email || "";
  const [feedback, setFeedback] = useState("");
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [message, setMessage] = useState("");

  const [category, setCategory] = useState("General Feedback");
const [submitting, setSubmitting] = useState(false);
const [messageType, setMessageType] = useState("danger");

const isPatient = user?.role?.toLowerCase() === "patient";

const [demoCelebration, setDemoCelebration] = useState(null);

  useEffect(() => {
    const syncLanguage = () => {
      setLanguage(
        localStorage.getItem("medimindLanguage") || "en"
      );
    };

    window.addEventListener(
      "medimind-language-change",
      syncLanguage
    );
    window.addEventListener("storage", syncLanguage);

    return () => {
      window.removeEventListener(
        "medimind-language-change",
        syncLanguage
      );
      window.removeEventListener("storage", syncLanguage);
    };
  }, []);


const handleSubmit = async (event) => {
  event.preventDefault();

  if (submitting) return;

  if (!name.trim() || !email.trim() || !feedback.trim()) {
    setMessageType("danger");
    setMessage(
      t(
        "Please complete all required fields.",
        "يرجى تعبئة جميع الحقول المطلوبة."
      )
    );
    return;
  }

  if (category === "Reminder Effectiveness" && rating === 0) {
    setMessageType("danger");
    setMessage(
      t(
        "Please rate the medication reminders.",
        "يرجى تقييم فعالية تذكيرات الأدوية."
      )
    );
    return;
  }

  try {
    setSubmitting(true);
    setMessage("");

    await axios.post("http://localhost:3002/feedback/submit", {
      userEmail: email,
      category,
      message: feedback.trim(),
      rating: rating > 0 ? rating : null,
    });

    setMessageType("success");
    setMessage(
      t(
        "Thank you! Your feedback has been submitted successfully.",
        "شكرًا لك! تم إرسال ملاحظاتك بنجاح."
      )
    );

    setFeedback("");
    setRating(0);
    setHoverRating(0);
    setCategory("General Feedback");
  } catch (error) {
    setMessageType("danger");
    setMessage(
      error.response?.data?.message ||
        t(
          "Unable to submit feedback. Please try again.",
          "تعذر إرسال الملاحظات. يرجى المحاولة مرة أخرى."
        )
    );
  } finally {
    setSubmitting(false);
  }
};


  return (
    <div
      className="feedback-settings-page"
      dir={isArabic ? "rtl" : "ltr"}
    >
      <style>{`
        .feedback-settings-page {
          --feedback-card: #ffffff;
          --feedback-text: #24364b;
          --feedback-muted: #64748b;
          --feedback-border: #dce6f2;
          --feedback-input: #ffffff;
          --feedback-heading: #17418c;
          width: 100%;
          min-width: 0;
        }

        body.dark-theme .feedback-settings-page,
        body.dark-mode .feedback-settings-page,
        [data-theme="dark"] .feedback-settings-page {
          --feedback-card: #192d42;
          --feedback-text: #f1f5f9;
          --feedback-muted: #c4d1df;
          --feedback-border: #40566f;
          --feedback-input: #243b53;
          --feedback-heading: #a9c9ff;
        }

        .feedback-settings-page .feedback-title {
          color: var(--feedback-heading);
          font-size: 30px;
          font-weight: 700;
          margin-bottom: 24px;
        }

        .feedback-settings-page .feedback-card {
          background: var(--feedback-card);
          color: var(--feedback-text);
          border: 1px solid var(--feedback-border);
          border-radius: 16px;
          max-width: 750px;
          width: 100%;
          padding: 14px;
        }

        .feedback-settings-page .feedback-label {
          display: block;
          color: var(--feedback-text);
          font-size: 18px;
          font-weight: 600;
          margin-bottom: 9px;
        }

        .feedback-settings-page .feedback-input {
          background: var(--feedback-input);
          color: var(--feedback-text);
          border: 1px solid var(--feedback-border);
          border-radius: 10px;
          font-size: 17px;
          padding: 12px;
        }

        .feedback-settings-page .feedback-input:focus {
          background: var(--feedback-input);
          color: var(--feedback-text);
        }

        .feedback-settings-page .feedback-input::placeholder {
          color: var(--feedback-muted);
        }

        .feedback-settings-page .feedback-description {
          color: var(--feedback-muted);
          font-size: 17px;
          line-height: 1.8;
          margin-bottom: 22px;
        }

        .feedback-settings-page .feedback-star {
          background: transparent;
          border: none;
          font-size: 38px;
          cursor: pointer;
          padding: 0 4px;
          line-height: 1.2;
          transition: transform 0.15s ease;
        }

        .feedback-settings-page .feedback-star:hover {
          transform: scale(1.12);
        }

        .feedback-settings-page .feedback-rating-text {
          color: var(--feedback-muted);
          font-size: 16px;
          margin-top: 10px;
        }

        .feedback-settings-page .feedback-message {
          color: var(--feedback-text);
          font-size: 16px;
          padding: 12px;
          border: 1px solid var(--feedback-border);
          border-radius: 9px;
          margin-bottom: 15px;
        }

        .feedback-settings-page[dir="rtl"] {
          text-align: right;
        }

        @media (max-width: 768px) {


          .feedback-settings-page .feedback-title {
            font-size: 25px;
          }
        }

        
.feedback-settings-page .feedback-description {
  font-size: 20px;
  line-height: 2;
}

.feedback-settings-page .feedback-label {
  font-size: 20px;
  font-weight: 600;
}

.feedback-settings-page .feedback-input {
  font-size: 19px;
}

.feedback-settings-page .feedback-input::placeholder {
  font-size: 18px;
}

.feedback-settings-page .feedback-rating-text {
  font-size: 18px;
}

.feedback-settings-page .feedback-message {
  font-size: 18px;
}

      `}</style>

      <div className="feedback-content">
          <h2 className="feedback-title">
            {t("Feedback", "الملاحظات والتقييم")}
          </h2>

          <Card className="feedback-card">
            <CardBody>
              <p className="feedback-description">
                {t(
                  "We value your feedback! Share your experience with MediMind and help us improve our services.",
                  "رأيك يهمنا! شاركنا تجربتك مع MediMind وساعدنا على تحسين خدماتنا."
                )}
              </p>

              <form onSubmit={handleSubmit}>
                <label
                  htmlFor="feedback-name"
                  className="feedback-label"
                >
                  {t("Your Name", "اسمك")}
                </label>

                <input
                  id="feedback-name"
                  type="text"
                  className="form-control feedback-input mb-3"
                  value={name}
                  readOnly
                  autoComplete="name"
                  title={t("Account name (read only)", "اسم الحساب (للعرض فقط)")}
                  placeholder={t(
                    "Enter your name",
                    "أدخل اسمك"
                  )}
                  required
                />

                <label
                  htmlFor="feedback-email"
                  className="feedback-label"
                >
                  {t("Your Email", "بريدك الإلكتروني")}
                </label>

                <input
                  id="feedback-email"
                  type="email"
                  className="form-control feedback-input mb-3"
                  value={email}
                  readOnly
                  autoComplete="email"
                  title={t("Account email (read only)", "البريد الإلكتروني للحساب (للعرض فقط)")}
                  placeholder={t(
                    "Enter your email",
                    "أدخل بريدك الإلكتروني"
                  )}
                  required
                />


<label htmlFor="feedback-category" className="feedback-label">
  {t("Feedback Category", "نوع الملاحظات")}
</label>

<select
  id="feedback-category"
  className="form-select feedback-input mb-3"
  value={category}
  onChange={(event) => {
    setCategory(event.target.value);
    setMessage("");
    setRating(0);
  }}
>
  <option value="General Feedback">
    {t("General Feedback", "ملاحظات عامة")}
  </option>

  <option value="Suggestion">
    {t("Suggestion", "اقتراح")}
  </option>

  {isPatient && (
    <option value="Reminder Effectiveness">
      {t(
        "Rate Reminder Effectiveness",
        "تقييم فعالية تذكيرات الأدوية"
      )}
    </option>
  )}

  <option value="Report Issue">
    {t("Report an Issue", "الإبلاغ عن مشكلة")}
  </option>
</select>

                <label
                  htmlFor="feedback-text"
                  className="feedback-label"
                >
                  {t("Your Feedback", "ملاحظاتك")}
                </label>

                <textarea
                  id="feedback-text"
                  className="form-control feedback-input mb-4"
                  rows="5"
                  style={{ minHeight: "130px" }}
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  placeholder={t(
                    "Tell us about your experience...",
                    "أخبرنا عن تجربتك..."
                  )}
                  required
                />

                
{category === "Reminder Effectiveness" && isPatient && (
  <>
    <label className="feedback-label">
      {t(
        "Rate Reminder Effectiveness",
        "قيّم فعالية تذكيرات الأدوية"
      )}
    </label>

    <div
      className="mb-4"
      style={{
        direction: "ltr",
        textAlign: isArabic ? "right" : "left",
      }}
    >
      <div
        style={{
          display: "inline-flex",
          flexDirection: "row",
          gap: "5px",
        }}
        onMouseLeave={() => setHoverRating(0)}
      >
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            className="feedback-star"
            onClick={() => {
              setRating(star);
              setMessage("");
            }}
            onMouseEnter={() => setHoverRating(star)}
            aria-label={t(
              `Rate ${star} out of 5`,
              `تقييم ${star} من 5`
            )}
            aria-pressed={rating === star}
            style={{
              color:
                star <= (hoverRating || rating)
                  ? "#f5b301"
                  : "#9ca3af",
            }}
          >
            ★
          </button>
        ))}
      </div>

      <div className="feedback-rating-text">
        {rating === 0
          ? t("Select a rating", "اختر تقييمًا")
          : t(
              `${rating} out of 5 stars`,
              `${rating} من 5 نجوم`
            )}
      </div>
    </div>
  </>
)}


                  

                {message && (
                  <div
                    className="feedback-message"
                    role="status"
                  >
                    {message}
                  </div>
                )}

                <Button
                  color="primary"
                  type="submit"
                  disabled={submitting}
                  className="w-100"
                  style={{
                    fontSize: "20px",
                    fontWeight: 600,
                    padding: "12px",
                    borderRadius: "10px",
                  }}
                >
                  {submitting
  ? t("Sending...", "جارٍ الإرسال...")
  : t("Send Feedback", "إرسال الملاحظات")}
                </Button>
              </form>
            </CardBody>
          </Card>


{/* TEMPORARY CELEBRATION DEMO — REMOVE AFTER REVIEW */}
{isPatient && (
  <div
    style={{
      display: "grid",
      gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
      gap: "10px",
      maxWidth: "750px",
      marginTop: "20px",
    }}
  >
    {achievementDefinitions.map((badge) => (
      <Button
        key={badge.id}
        type="button"
        color="primary"
        outline
        onClick={() => setDemoCelebration(badge)}
        style={{
          padding: "12px 8px",
          borderRadius: "10px",
          fontSize: "14px",
          fontWeight: 600,
          whiteSpace: "normal",
        }}
      >
        {isArabic ? badge.nameAr : badge.name}
      </Button>
    ))}
  </div>
)}
{/* END TEMPORARY CELEBRATION DEMO */}

      </div>


{/* TEMPORARY CELEBRATION POPUP */}
{isPatient && demoCelebration && (
  <AchievementCelebration
    achievement={demoCelebration}
    language={language}
    onClose={() => setDemoCelebration(null)}
  />
)}
{/* END TEMPORARY CELEBRATION POPUP */}

    </div>
  );
};

export default FeedbackSettings;
