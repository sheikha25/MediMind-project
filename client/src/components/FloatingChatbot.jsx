
import { useEffect, useState } from "react";
import axios from "axios";
import { useSelector } from "react-redux";
import { useLocation } from "react-router-dom";
import { MessageCircleMore, X, Send } from "lucide-react";

const FloatingChatbot = () => {
  const location = useLocation();

  const user = useSelector((state) => state.user.user);

  const [isOpen, setIsOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);

  const [language, setLanguage] = useState(
    () => localStorage.getItem("medimindLanguage") || "en"
  );

  const isArabic = language === "ar";
  const t = (en, ar) => (isArabic ? ar : en);

  const isCaregiverPage = [
    "/caregiver-home",
    "/caregiver-reports",
    "/caregiver-analytics",
    "/caregiver-settings",
    "/caregiver-link-patient",
  ].some(
    (path) =>
      location.pathname === path ||
      location.pathname.startsWith(`${path}/`)
  );

  const role =
    user?.role?.toLowerCase() === "caregiver" ||
    isCaregiverPage
      ? "caregiver"
      : "patient";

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
    window.addEventListener(
      "medimindLanguageChanged",
      syncLanguage
    );
    window.addEventListener("storage", syncLanguage);

    return () => {
      window.removeEventListener(
        "medimind-language-change",
        syncLanguage
      );
      window.removeEventListener(
        "medimindLanguageChanged",
        syncLanguage
      );
      window.removeEventListener("storage", syncLanguage);
    };
  }, []);

  const sendMessage = async (event) => {
    event.preventDefault();

    const question = message.trim();

    if (!question || loading) return;

    setMessages((current) => [
      ...current,
      { sender: "user", text: question },
    ]);

    setMessage("");
    setLoading(true);

    try {
      const response = await axios.post(
        "http://localhost:3002/ml/chatbot",
        {
          message: question,
          language,
          role,
        }
      );

      setMessages((current) => [
        ...current,
        {
          sender: "bot",
          text: response.data.reply,
        },
      ]);
    } catch (error) {
      console.error("Chatbot request error:", error);

      setMessages((current) => [
        ...current,
        {
          sender: "bot",
          text: t(
            "Sorry, I couldn't process your question. Please try again.",
            "عذرًا، تعذر معالجة سؤالك. يرجى المحاولة مرة أخرى."
          ),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        position: "fixed",
        bottom: "25px",
        right: "25px",
        zIndex: 2000,
      }}
    >
      {isOpen && (
        <div
          dir={isArabic ? "rtl" : "ltr"}
          style={{
            width: "350px",
            maxWidth: "calc(100vw - 40px)",
            height: "440px",
            maxHeight: "65vh",
            marginBottom: "12px",
            background: "var(--bs-body-bg, #fff)",
            color: "var(--bs-body-color, #212529)",
            border: "1px solid #dce6f5",
            borderRadius: "16px",
            boxShadow: "0 8px 30px rgba(0,0,0,0.18)",
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
          }}
        >
          <div
            style={{
              background: "#1769E8",
              color: "#fff",
              padding: "15px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <strong>
              {t(
                "MediMind AI Assistant",
                "مساعد ميدي مايند الذكي"
              )}
            </strong>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label={t("Close chat", "إغلاق المحادثة")}
              style={{
                background: "transparent",
                border: "none",
                color: "#fff",
                cursor: "pointer",
              }}
            >
              <X size={22} />
            </button>
          </div>

          <div
            aria-live="polite"
            style={{
              padding: "15px",
              flex: 1,
              overflowY: "auto",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
            }}
          >
            {messages.length === 0 && (
              <p style={{ opacity: 0.75, fontSize: "14px" }}>
                {t(
                  "Hello! Ask me how to use MediMind.",
                  "مرحبًا! اسألني عن كيفية استخدام ميدي مايند."
                )}
              </p>
            )}

            {messages.map((item, index) => (
              <div
                key={index}
                style={{
                  alignSelf:
                    item.sender === "user"
                      ? "flex-end"
                      : "flex-start",
                  background:
                    item.sender === "user"
                      ? "#1769E8"
                      : "rgba(120,145,180,0.15)",
                  color:
                    item.sender === "user"
                      ? "#fff"
                      : "inherit",
                  padding: "10px 12px",
                  borderRadius: "12px",
                  maxWidth: "90%",
                  overflowWrap: "anywhere",
                  whiteSpace: "pre-wrap",
                  fontSize: "14px",
                }}
              >
                {item.text}
              </div>
            ))}

            {loading && (
              <span style={{ opacity: 0.7, fontSize: "13px" }}>
                {t("Thinking...", "جارٍ المعالجة...")}
              </span>
            )}
          </div>

          <form
            onSubmit={sendMessage}
            style={{
              display: "flex",
              gap: "8px",
              padding: "12px",
              borderTop: "1px solid #dce6f5",
            }}
          >
            <input
              type="text"
              value={message}
              onChange={(event) =>
                setMessage(event.target.value)
              }
              maxLength={500}
              placeholder={t(
                "Ask about MediMind...",
                "اسأل عن ميدي مايند..."
              )}
              aria-label={t("Your question", "سؤالك")}
              style={{
                flex: 1,
                minWidth: 0,
                padding: "9px 10px",
                borderRadius: "9px",
                border: "1px solid #ccd8e8",
                background: "var(--bs-body-bg, #fff)",
                color: "var(--bs-body-color, #212529)",
              }}
            />

            <button
              type="submit"
              disabled={loading || !message.trim()}
              aria-label={t("Send", "إرسال")}
              style={{
                background: "#1769E8",
                color: "white",
                border: "none",
                borderRadius: "9px",
                width: "42px",
                cursor: "pointer",
                opacity: loading ? 0.6 : 1,
              }}
            >
              <Send size={18} />
            </button>
          </form>
        </div>
      )}

      <button
        type="button"
        onClick={() => setIsOpen((current) => !current)}
        title={t(
          "MediMind AI Assistant",
          "مساعد ميدي مايند الذكي"
        )}
        aria-label={t(
          "Open AI Assistant",
          "فتح المساعد الذكي"
        )}
        aria-expanded={isOpen}
        style={{
          width: "62px",
          height: "62px",
          borderRadius: "50%",
          border: "none",
          background: "#1769E8",
          color: "#fff",
          cursor: "pointer",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          boxShadow: "0 5px 18px rgba(23,105,232,0.35)",
          marginLeft: "auto",
        }}
      >
        {isOpen
          ? <X size={28} />
          : <MessageCircleMore size={30} />}
      </button>
    </div>
  );
};

export default FloatingChatbot;
