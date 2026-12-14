
import { useEffect, useRef, useState } from "react";
import axios from "axios";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";

import {
  Bot,
  X,
  Send,
  RotateCcw,
  Clock,
  Pill,
  CalendarCheck,
  CalendarDays,
  MessageCircleMore,
  CircleHelp,
  Users,
  UserPlus,
  ChevronRight,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";


// MediMind's supported questions and actual routes.
const questionOptions = {
  NEXT_DOSE: {
    en: "When is my next dose?",
    ar: "متى موعد دوائي القادم؟",
    icon: Clock,
    path: "/home",
    labelEn: "Open my schedule",
    labelAr: "عرض جدول الجرعات",
  },

  TODAY_MEDICATIONS: {
    en: "Show me today's doses",
    ar: "اعرض جرعات اليوم",
    icon: Pill,
    path: "/home",
    labelEn: "View today's schedule",
    labelAr: "عرض جدول اليوم",
  },

  REMAINING_DOSES: {
    en: "How many doses do I have left today?",
    ar: "كم جرعة باقية لي اليوم؟",
    icon: CalendarDays,
    path: "/home",
    labelEn: "View my schedule",
    labelAr: "عرض جدول الجرعات",
  },

  MISSED_DOSES: {
    en: "Did I miss any doses today?",
    ar: "هل فاتتني جرعات اليوم؟",
    icon: CalendarCheck,
    path: "/home",
    labelEn: "Open my dashboard",
    labelAr: "فتح لوحة التحكم",
  },

  ADD_MEDICATION: {
    en: "How do I add a medication?",
    ar: "كيف أضيف دواء؟",
    icon: Pill,
    path: "/medications/add",
    labelEn: "Add medication",
    labelAr: "إضافة دواء",
  },

  VIEW_SCHEDULE: {
    en: "How do I view my medication schedule?",
    ar: "كيف أشوف جدول أدويتي؟",
    path: "/home",
    labelEn: "View medication schedule",
    labelAr: "عرض جدول الأدوية",
  },

  OCR_HELP: {
    en: "How do I scan my prescription?",
    ar: "كيف أرفع صورة الوصفة؟",
    path: "/medications/add",
    labelEn: "Open Add Medication",
    labelAr: "فتح صفحة إضافة دواء",
  },

  VIEW_HISTORY: {
    en: "Where is my medication history?",
    ar: "وين سجل الأدوية؟",
  },

  DAILY_ROUTINE: {
    en: "How do I set up my daily routine?",
    ar: "كيف أضبط روتيني اليومي؟",
    path: "/settings/daily-routine",
    labelEn: "Open daily routine",
    labelAr: "فتح الروتين اليومي",
  },

  CONTACT_CAREGIVER: {
    en: "How do I contact my caregiver?",
    ar: "كيف أتواصل مع مقدم الرعاية؟",
    icon: MessageCircleMore,
    path: "/home",
    labelEn: "Open caregiver card",
    labelAr: "عرض بطاقة مقدم الرعاية",
  },

  CAREGIVER_STATUS: {
    en: "Who is my current caregiver?",
    ar: "من مقدم الرعاية الحالي؟",
    path: "/caregiver",
    labelEn: "View caregiver connection",
    labelAr: "عرض ارتباط مقدم الرعاية",
  },

  CAREGIVER_REPLACEMENT: {
    en: "How do I replace my caregiver?",
    ar: "كيف أستبدل مقدم الرعاية؟",
    path: "/caregiver",
    labelEn: "Manage caregiver",
    labelAr: "إدارة مقدم الرعاية",
  },

  CAREGIVER_HELP: {
    en: "How can I link a caregiver?",
    ar: "كيف أربط حسابي بمقدم الرعاية؟",
    caregiverEn: "How do I send a patient link request?",
    caregiverAr: "كيف أرسل طلب ارتباط بالمريض؟",
    icon: UserPlus,
    path: "/caregiver",
    caregiverPath: "/caregiver-link-patient",
    labelEn: "Manage connections",
    labelAr: "إدارة الارتباطات",
  },

  VIEW_PATIENTS: {
    en: "Where can I see my patients?",
    ar: "أين أجد مرضاي؟",
    icon: Users,
    caregiverPath: "/caregiver-home",
    labelEn: "View linked patients",
    labelAr: "عرض المرضى المرتبطين",
  },

  ACHIEVEMENTS_HELP: {
    en: "Where can I see my achievements?",
    ar: "وين أشوف إنجازاتي؟",
    path: "/achievements",
    labelEn: "View achievements",
    labelAr: "عرض الإنجازات",
  },

  CHANGE_LANGUAGE: {
    en: "How do I change my language?",
    ar: "كيف أغير اللغة؟",
    path: "/settings/language",
    caregiverPath: "/caregiver-settings/language",
    labelEn: "Open language settings",
    labelAr: "فتح إعدادات اللغة",
  },

  NOTIFICATIONS_HELP: {
    en: "How do smart notifications work?",
    ar: "كيف تعمل الإشعارات الذكية؟",
    path: "/settings/notification",
    caregiverPath: "/caregiver-settings/notifications",
    labelEn: "Open notification settings",
    labelAr: "فتح إعدادات الإشعارات",
  },

  BOT_CAPABILITIES: {
    en: "What can you do?",
    ar: "ويش تقدر تسوي؟",
    icon: CircleHelp,
  },
};


const FloatingChatbot = () => {
  const navigate = useNavigate();

  const user = useSelector(
    (state) => state.user.user
  );

  const role = user?.role;
  const isCaregiver = role === "caregiver";

  const firstName = String(user?.name || "")
    .trim()
    .split(/\s+/)[0];

  const [isOpen, setIsOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);

  const [language, setLanguage] = useState(
    () => localStorage.getItem("medimindLanguage") || "en"
  );

  const chatBodyRef = useRef(null);
  const inputRef = useRef(null);
  const launcherRef = useRef(null);
  const requestRef = useRef(null);

  const isArabic = language === "ar";
  const t = (en, ar) => isArabic ? ar : en;


  // Synchronize with MediMind's language settings.
  useEffect(() => {
    const syncLanguage = () => {
      setLanguage(
        localStorage.getItem("medimindLanguage") || "en"
      );
    };

    const events = [
      "medimind-language-change",
      "medimindLanguageChanged",
      "storage",
    ];

    events.forEach((event) =>
      window.addEventListener(event, syncLanguage)
    );

    return () => {
      events.forEach((event) =>
        window.removeEventListener(event, syncLanguage)
      );
    };
  }, []);


  // Automatically scroll to the latest message.
  useEffect(() => {
    if (chatBodyRef.current) {
      chatBodyRef.current.scrollTop =
        chatBodyRef.current.scrollHeight;
    }
  }, [messages, loading, isOpen]);


  // Cancel unfinished requests when the component unmounts.
  useEffect(() => {
    return () => {
      requestRef.current?.abort();
    };
  }, []);


  const getChatbotToken = () => {
    try {
      const session = JSON.parse(
        sessionStorage.getItem("medimindChatbotToken")
      );

      if (
        session?.userId === String(user?._id) &&
        typeof session?.token === "string"
      ) {
        return session.token;
      }

      return null;
    } catch {
      return null;
    }
  };


  const getOptionQuestion = (
    intent,
    replyLanguage = language
  ) => {
    const option = questionOptions[intent];

    if (!option) return null;

    if (isCaregiver) {
      return replyLanguage === "ar"
        ? option.caregiverAr || option.ar
        : option.caregiverEn || option.en;
    }

    return replyLanguage === "ar"
      ? option.ar
      : option.en;
  };


  const isAllowedIntent = (intent) => {
    const shared = [
      "CAREGIVER_HELP",
      "CHANGE_LANGUAGE",
      "NOTIFICATIONS_HELP",
      "BOT_CAPABILITIES",
    ];

    if (shared.includes(intent)) return true;

    if (isCaregiver) {
      return intent === "VIEW_PATIENTS";
    }

    return (
      role === "patient" &&
      intent !== "VIEW_PATIENTS" &&
      Object.hasOwn(questionOptions, intent)
    );
  };


  const getNavigation = (intent, replyLanguage) => {
    if (!isAllowedIntent(intent)) return null;

    const option = questionOptions[intent];

    if (!option) return null;

    const path = isCaregiver
      ? option.caregiverPath
      : option.path;

    if (!path) return null;

    return {
      path,
      label: replyLanguage === "ar"
        ? option.labelAr
        : option.labelEn,
    };
  };


  const quickQuestions = isCaregiver
    ? [
        "VIEW_PATIENTS",
        "CAREGIVER_HELP",
        "NOTIFICATIONS_HELP",
        "CHANGE_LANGUAGE",
        "BOT_CAPABILITIES",
      ]
    : [
        "NEXT_DOSE",
        "TODAY_MEDICATIONS",
        "MISSED_DOSES",
        "REMAINING_DOSES",
        "CONTACT_CAREGIVER",
        "BOT_CAPABILITIES",
      ];


  const sendQuestion = async (value) => {
    const question = String(value || "").trim();

    if (
      !question ||
      question.length > 500 ||
      requestRef.current
    ) {
      return;
    }

    const controller = new AbortController();

    requestRef.current = controller;

    setMessages((current) => [
      ...current,
      {
        sender: "user",
        text: question,
      },
    ]);

    setMessage("");
    setLoading(true);

    try {
      const token = getChatbotToken();

      const response = await axios.post(
        "http://localhost:3002/ml/chatbot",
        {
          message: question,
          language,
          role,
        },
        {
          signal: controller.signal,

          headers: token
            ? {
                Authorization: `Bearer ${token}`,
              }
            : {},
        }
      );

      const data = response.data;

      const replyLanguage =
        data.language === "ar" ? "ar" : "en";

      let clarification = null;

      // Confirm uncertain ML predictions.
      if (
        data.needsConfirmation &&
        isAllowedIntent(data.suggestedIntent)
      ) {
        const suggestedQuestion =
          getOptionQuestion(
            data.suggestedIntent,
            replyLanguage
          );

        if (suggestedQuestion) {
          clarification = {
            question: suggestedQuestion,
            label: replyLanguage === "ar"
              ? "هل تقصد هذا السؤال؟"
              : "Did you mean this?",
          };
        }
      }

      setMessages((current) => [
        ...current,
        {
          sender: "bot",
          text: data.reply || t(
            "Please try asking your question again.",
            "يرجى إعادة طرح سؤالك."
          ),

          navigation:
            data.success &&
            !data.needsConfirmation
              ? getNavigation(
                  data.intent,
                  replyLanguage
                )
              : null,

          clarification,
        },
      ]);

    } catch (error) {

      if (controller.signal.aborted) return;

      const fallback = t(
        "Sorry, I couldn't process your question. Please try again.",
        "عذرًا، تعذر معالجة سؤالك. يرجى المحاولة مرة أخرى."
      );

      setMessages((current) => [
        ...current,
        {
          sender: "bot",

          text:
            error.response?.data?.reply ||
            fallback,
        },
      ]);

    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null;
      }

      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  };


  const handleSubmit = (event) => {
    event.preventDefault();
    sendQuestion(message);
  };


  const clearConversation = () => {
    if (loading) return;

    setMessages([]);
    setMessage("");
    inputRef.current?.focus();
  };


  const closeChat = () => {
    setIsOpen(false);
    launcherRef.current?.focus();
  };


  const openPage = (path) => {
    setIsOpen(false);
    navigate(path);
  };


  return (
    <div
      className="medi-chat"
      dir={isArabic ? "rtl" : "ltr"}
    >
      <style>{`

        .medi-chat {
          --medi-blue: #2456a6;
          --medi-bg: #ffffff;
          --medi-text: #24364b;
          --medi-muted: #52647a;
          --medi-soft: #edf4fc;
          --medi-border: #d6e2f0;

          position: fixed;
          bottom: 22px;
          inset-inline-end: 22px;
          z-index: 2000;
          font-size: 16px;
        }

        body.dark-theme .medi-chat,
        body.dark-mode .medi-chat,
        [data-theme="dark"] .medi-chat {
          --medi-blue: #2456a6;
          --medi-bg: #172638;
          --medi-text: #eef5ff;
          --medi-muted: #bdcde0;
          --medi-soft: #243a51;
          --medi-border: #40566e;
        }

        .medi-chat button {
          font-family: inherit;
          cursor: pointer;
        }

        .medi-chat button:disabled {
          opacity: 0.55;
          cursor: not-allowed;
        }

        .medi-chat button:focus-visible,
        .medi-chat input:focus-visible {
          outline: 3px solid #82b4ff;
          outline-offset: 2px;
        }

        .medi-panel {
          width: 420px;
          max-width: calc(100vw - 44px);
          height: 620px;
          max-height: calc(100dvh - 120px);
          margin-bottom: 14px;

          background: var(--medi-bg);
          color: var(--medi-text);

          border: 1px solid var(--medi-border);
          border-radius: 22px;
          box-shadow: 0 12px 40px rgba(0,0,0,0.22);

          overflow: hidden;
          display: flex;
          flex-direction: column;
        }

        .medi-header {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 16px;

          background: var(--medi-blue);
          color: white;
        }

        .medi-avatar {
          width: 48px;
          height: 48px;
          border-radius: 50%;
          background: white;
          color: var(--medi-blue);

          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }

        .medi-header-text {
          flex: 1;
          min-width: 0;
        }

        .medi-header-title {
          font-size: 20px;
          font-weight: 700;
        }

        .medi-header-subtitle {
          font-size: 13px;
          color: #e0ecff;
        }

        .medi-icon-button {
          background: transparent;
          color: white;
          border: none;
          width: 38px;
          height: 44px;
          border-radius: 10px;
          flex-shrink: 0;
        }

        .medi-body {
          flex: 1;
          min-height: 0;
          overflow-y: auto;
          padding: 16px;

          display: flex;
          flex-direction: column;
          gap: 13px;
        }

        .medi-welcome {
          background: var(--medi-soft);
          border-radius: 16px;
          padding: 16px;
          line-height: 1.7;
        }

        .medi-welcome strong {
          font-size: 20px;
        }

        .medi-quick-title {
          font-size: 14px;
          font-weight: 600;
          color: var(--medi-muted);
        }

        .medi-quick-button {
          display: flex;
          align-items: center;
          gap: 11px;
          text-align: start;
          width: 100%;
          min-height: 54px;
          padding: 13px;

          background: var(--medi-bg);
          color: var(--medi-text);
          border: 1px solid var(--medi-border);
          border-radius: 13px;
          font-size: 16px;
          line-height: 1.5;
        }

        .medi-quick-button:hover {
          background: var(--medi-soft);
        }

        .medi-quick-button span {
          flex: 1;
        }

        .medi-message {
          max-width: 93%;
          padding: 13px 15px;
          border-radius: 16px;

          font-size: 17px;
          line-height: 1.7;
          white-space: pre-wrap;
          overflow-wrap: anywhere;
        }

        .medi-message-user {
          align-self: flex-end;
          background: var(--medi-blue);
          color: white;
        }

        .medi-message-bot {
          align-self: flex-start;
          background: var(--medi-soft);
          color: var(--medi-text);
        }

        .medi-action {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;

          width: 100%;
          min-height: 46px;
          margin-top: 12px;
          padding: 10px 12px;

          background: var(--medi-blue);
          color: white;
          border: none;
          border-radius: 10px;
          font-size: 16px;
          font-weight: 600;
          white-space: normal;
        }

        .medi-footer {
          padding: 12px;
          border-top: 1px solid var(--medi-border);
        }

        .medi-form {
          display: flex;
          align-items: stretch;
          gap: 8px;
        }

        .medi-input {
          flex: 1;
          min-width: 0;
          min-height: 48px;
          padding: 10px 12px;

          background: var(--medi-bg);
          color: var(--medi-text);
          border: 1px solid var(--medi-border);
          border-radius: 12px;
          font-size: 16px;
        }

        .medi-input::placeholder {
          color: var(--medi-muted);
        }

        .medi-send {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 5px;

          min-width: 48px;
          min-height: 48px;
          padding: 10px;

          border: none;
          border-radius: 12px;
          background: var(--medi-blue);
          color: white;
          font-size: 14px;
        }

        .medi-disclaimer {
          display: flex;
          align-items: flex-start;
          gap: 7px;

          margin: 10px 2px 0;
          font-size: 13px;
          line-height: 1.5;
          color: var(--medi-muted);
        }

        .medi-launcher {
          width: 66px;
          height: 66px;

          display: flex;
          align-items: center;
          justify-content: center;

          margin-inline-start: auto;

          background: var(--medi-blue);
          color: white;
          border: none;
          border-radius: 50%;
          box-shadow: 0 6px 20px rgba(36,86,166,0.38);
        }

        @media (max-width: 480px) {
          .medi-chat {
            bottom: 12px;
            inset-inline-end: 12px;
          }

          .medi-panel {
            width: calc(100vw - 24px);
            max-width: calc(100vw - 24px);
            max-height: calc(100dvh - 105px);
          }

          .medi-message {
            font-size: 17px;
          }
        }

      `}</style>

      {isOpen && (
        <section
          id="medi-chat-panel"
          className="medi-panel"
          aria-label={t(
            "MediMind assistant",
            "مساعد ميدي مايند"
          )}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              closeChat();
            }
          }}
        >

          {/* Header */}
          <div className="medi-header">

            <div className="medi-avatar">
              <Bot size={30} aria-hidden="true" />
            </div>

            <div className="medi-header-text">
              <div className="medi-header-title">
                {t("Medi", "ميدي")}
              </div>

              <div className="medi-header-subtitle">
                {t(
                  "Your MediMind assistant",
                  "مساعدك في ميدي مايند"
                )}
              </div>
            </div>

            <button
              type="button"
              className="medi-icon-button"
              onClick={clearConversation}
              disabled={loading}
              title={t(
                "Clear conversation",
                "مسح المحادثة"
              )}
              aria-label={t(
                "Clear conversation",
                "مسح المحادثة"
              )}
            >
              <RotateCcw size={20} />
            </button>

            <button
              type="button"
              className="medi-icon-button"
              onClick={closeChat}
              aria-label={t(
                "Close chat",
                "إغلاق المحادثة"
              )}
            >
              <X size={24} />
            </button>

          </div>


          {/* Conversation */}
          <div
            className="medi-body"
            ref={chatBodyRef}
            role="log"
            aria-live="polite"
          >

            {messages.length === 0 && (
              <>
                <div className="medi-welcome">
                  <strong>
                    {firstName
                      ? t(
                          `Hello, ${firstName}! 💙`,
                          `مرحبًا يا ${firstName}! 💙`
                        )
                      : t(
                          "Hello! 💙",
                          "مرحبًا! 💙"
                        )}
                  </strong>

                  <div style={{ marginTop: 8 }}>
                    {t(
                      "I'm Medi, your MediMind assistant. How can I help you today?",
                      "أنا ميدي، مساعدك في ميدي مايند. كيف يمكنني مساعدتك اليوم؟"
                    )}
                  </div>
                </div>

                <div className="medi-quick-title">
                  {t(
                    "Choose a question to get started",
                    "اختر سؤالًا للبدء"
                  )}
                </div>

                {quickQuestions.map((intent) => {
                  const option =
                    questionOptions[intent];

                  const Icon =
                    option.icon || CircleHelp;

                  const question =
                    getOptionQuestion(intent);

                  return (
                    <button
                      key={intent}
                      type="button"
                      className="medi-quick-button"
                      onClick={() =>
                        sendQuestion(question)
                      }
                      disabled={loading}
                    >
                      <Icon
                        size={23}
                        aria-hidden="true"
                        style={{ flexShrink: 0 }}
                      />

                      <span>{question}</span>

                      <ChevronRight
                        size={18}
                        aria-hidden="true"
                        style={{
                          transform: isArabic
                            ? "rotate(180deg)"
                            : "none",
                        }}
                      />
                    </button>
                  );
                })}
              </>
            )}


            {messages.map((item, index) => (
              <div
                key={index}
                className={
                  `medi-message medi-message-${item.sender}`
                }
              >
                <div dir="auto">
                  {item.text}
                </div>

                {/* Navigation assistance */}
                {item.navigation && (
                  <button
                    type="button"
                    className="medi-action"
                    onClick={() =>
                      openPage(item.navigation.path)
                    }
                  >
                    {item.navigation.label}
                    <ArrowRight size={18} />
                  </button>
                )}

                {/* Clarification assistance */}
                {item.clarification && (
                  <div style={{ marginTop: 12 }}>
                    <strong>
                      {item.clarification.label}
                    </strong>

                    <button
                      type="button"
                      className="medi-action"
                      disabled={loading}
                      onClick={() =>
                        sendQuestion(
                          item.clarification.question
                        )
                      }
                    >
                      {item.clarification.question}
                    </button>
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="medi-message medi-message-bot">
                {t(
                  "Medi is thinking...",
                  "ميدي يفكر..."
                )}
              </div>
            )}

          </div>


          {/* Message input and disclaimer */}
          <div className="medi-footer">

            <form
              className="medi-form"
              onSubmit={handleSubmit}
            >
              <input
                ref={inputRef}
                type="text"
                dir="auto"
                className="medi-input"
                value={message}
                maxLength={500}
                onChange={(event) =>
                  setMessage(event.target.value)
                }
                placeholder={t(
                  "Type your question...",
                  "اكتب سؤالك..."
                )}
                aria-label={t(
                  "Your question",
                  "سؤالك"
                )}
              />

              <button
                type="submit"
                className="medi-send"
                disabled={
                  loading || !message.trim()
                }
                aria-label={t("Send", "إرسال")}
              >
                <Send size={19} />
                {t("Send", "إرسال")}
              </button>
            </form>

            <div className="medi-disclaimer">
              <ShieldCheck
                size={19}
                style={{ flexShrink: 0 }}
                aria-hidden="true"
              />

              <span>
                {t(
                  "Medi helps you use MediMind. It does not provide medical advice or replace healthcare professionals.",
                  "يساعدك ميدي في استخدام ميدي مايند، ولا يقدم استشارات طبية أو يغني عن مراجعة المختصين الصحيين."
                )}
              </span>
            </div>

          </div>

        </section>
      )}


      {/* Floating chatbot button */}
      <button
        ref={launcherRef}
        type="button"
        className="medi-launcher"
        onClick={() => {
          if (isOpen) {
            closeChat();
          } else {
            setIsOpen(true);
          }
        }}
        title={t("Ask Medi", "اسأل ميدي")}
        aria-label={isOpen
          ? t("Close Medi", "إغلاق ميدي")
          : t("Ask Medi", "اسأل ميدي")}
        aria-expanded={isOpen}
        aria-controls="medi-chat-panel"
      >
        {isOpen
          ? <X size={30} />
          : <Bot size={34} />}
      </button>

    </div>
  );
};

export default FloatingChatbot;
