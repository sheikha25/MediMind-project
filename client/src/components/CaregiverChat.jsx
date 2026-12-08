import { useEffect, useState, useRef } from "react";
import axios from "axios";
import {
  Modal,
  ModalHeader,
  ModalBody,
  ModalFooter,
  Input,
  Button,
  Alert,
} from "reactstrap";

const API = "http://localhost:3002";

const CaregiverChat = ({
  isOpen,
  toggle,
  userEmail,
  otherEmail,
  otherName,
  isArabic = false,
  theme = "light",
  initialMessage = "",
}) => {
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const bottomRef = useRef(null);

  const t = (en, ar) => (isArabic ? ar : en);
  const isDark = theme === "dark";

  // Load and refresh conversation
  useEffect(() => {
    setMessages([]);
    setMessage(isOpen ? initialMessage : "");
    setError("");

    if (!isOpen || !userEmail || !otherEmail) return;

    let active = true;
    let fetching = false;

    const loadMessages = async () => {
      if (fetching) return;
      fetching = true;

      try {
        const response = await axios.get(
          `${API}/messages/conversation`,
          {
            params: { userEmail, otherEmail },
          }
        );

        if (!active) return;

        const received = response.data?.messages || [];

        setMessages(received);
        setError("");

        const hasUnread = received.some(
          (item) =>
            item.receiverEmail === userEmail &&
            !item.isRead
        );

        if (hasUnread) {
          await axios.put(`${API}/messages/read`, {
            userEmail,
            otherEmail,
          });
        }

      } catch (err) {
        if (!active) return;

        if (err.response?.status === 403) {
          setMessages([]);
        }

        setError(
          err.response?.data?.message ||
          "Unable to load messages."
        );
      } finally {
        fetching = false;
      }
    };

    loadMessages();

    const interval = setInterval(loadMessages, 3000);

    return () => {
      active = false;
      clearInterval(interval);
    };
 }, [isOpen, userEmail, otherEmail, initialMessage]);

  // Scroll to latest message
  useEffect(() => {
    if (isOpen) {
      bottomRef.current?.scrollIntoView({
        behavior: "smooth",
      });
    }
  }, [messages.length, isOpen]);

  // Send message
  const sendMessage = async () => {
    if (
      !message.trim() ||
      sending ||
      !isOpen ||
      !userEmail ||
      !otherEmail
    ) return;

    try {
      setSending(true);
      setError("");

      await axios.post(`${API}/messages/send`, {
        senderEmail: userEmail,
        receiverEmail: otherEmail,
        message: message.trim(),
      });

      setMessage("");

    } catch (err) {
      setError(
        err.response?.data?.message ||
        t(
          "Unable to send message.",
          "تعذر إرسال الرسالة."
        )
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      toggle={toggle}
      centered
      dir={isArabic ? "rtl" : "ltr"}
    >
      <ModalHeader
        toggle={toggle}
        style={{
          background: isDark ? "#1e293b" : "#ffffff",
          color: isDark ? "#ffffff" : "#1e293b",
        }}
      >
        {otherName || t("Messages", "الرسائل")}
      </ModalHeader>

      <ModalBody
        style={{
          height: "380px",
          overflowY: "auto",
          background: isDark ? "#0f172a" : "#f5f7fb",
          color: isDark ? "#ffffff" : "#334155",
        }}
      >
        {error && (
          <Alert color="danger">
            {error}
          </Alert>
        )}

        {messages.length === 0 && !error && (
          <div
            className="text-center py-5"
            style={{ opacity: 0.7 }}
          >
            <div style={{ fontSize: "36px" }}>
              💬
            </div>

            <h6 className="mt-3">
              {t(
                "Start a conversation",
                "ابدأ محادثة"
              )}
            </h6>

            <small>
              {t(
                "Send your first message.",
                "أرسل رسالتك الأولى."
              )}
            </small>
          </div>
        )}

        {messages.map((item) => {
          const isMine =
            item.senderEmail === userEmail;

          return (
            <div
              key={item._id}
              style={{
                display: "flex",
                justifyContent: isMine
                  ? "flex-end"
                  : "flex-start",
                marginBottom: "12px",
              }}
            >
              <div
                style={{
                  maxWidth: "82%",
                  padding: "10px 14px",
                  borderRadius: "16px",
                  background: isMine
                    ? "#2563eb"
                    : isDark
                      ? "#334155"
                      : "#ffffff",
                  color: isMine || isDark
                    ? "#ffffff"
                    : "#334155",
                  overflowWrap: "anywhere",
                  whiteSpace: "pre-wrap",
                  boxShadow:
                    "0 2px 6px rgba(0,0,0,0.06)",
                }}
              >
                <div>{item.message}</div>

                <div
                  style={{
                    fontSize: "10px",
                    opacity: 0.75,
                    marginTop: "5px",
                    textAlign: "end",
                  }}
                >
                  {new Date(item.createdAt)
                    .toLocaleTimeString(
                      isArabic ? "ar-OM" : "en-OM",
                      {
                        hour: "2-digit",
                        minute: "2-digit",
                        timeZone: "Asia/Muscat",
                      }
                    )}

                  {isMine &&
                    (item.isRead ? " ✓✓" : " ✓")}
                </div>
              </div>
            </div>
          );
        })}

        <div ref={bottomRef} />
      </ModalBody>

      <ModalFooter
        style={{
          display: "flex",
          flexWrap: "nowrap",
          background: isDark ? "#1e293b" : "#ffffff",
          gap: "8px",
        }}
      >
        <Input
          value={message}
          maxLength={1000}
          placeholder={t(
            "Type your message...",
            "اكتب رسالتك..."
          )}
          onChange={(e) => setMessage(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              sendMessage();
            }
          }}
          style={{
            borderRadius: "24px",
            background: isDark ? "#334155" : "#ffffff",
            color: isDark ? "#ffffff" : "#334155",
          }}
        />

        <Button
          color="primary"
          onClick={sendMessage}
          disabled={!message.trim() || sending}
          style={{
            borderRadius: "24px",
            minWidth: "75px",
          }}
        >
          {sending
            ? "..."
            : t("Send", "إرسال")}
        </Button>
      </ModalFooter>
    </Modal>
  );
};

export default CaregiverChat;