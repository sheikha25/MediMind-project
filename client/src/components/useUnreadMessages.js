import { useEffect, useState } from "react";
import axios from "axios";
import notificationSound from "../assets/soft_chime.wav";
import messageSound from "../assets/message_chime.mp3";

const playMessageSound = () => {
  const audio = new Audio(messageSound);
  audio.volume = 0.5;

  audio.play().catch((error) => {
    console.warn("Message sound blocked:", error);
  });
};

const useUnreadMessages = (userEmail, soundSettingKey) => {
  const email = userEmail?.trim().toLowerCase();

  const [data, setData] = useState({
    email: null,
    messages: [],
  });

  useEffect(() => {
    if (!email) return;

    let active = true;
    let fetching = false;
    let previousIds = null;

    const loadUnreadMessages = async () => {
      if (fetching) return;
      fetching = true;

      try {
        const response = await axios.get(
          `http://localhost:3002/messages/unread/${encodeURIComponent(email)}`
        );

        if (!active) return;

        const messages = response.data?.messages || [];

        const currentIds = new Set(
          messages.map((item) => String(item._id))
        );

        const hasNewMessage =
          previousIds !== null &&
          [...currentIds].some(
            (id) => !previousIds.has(id)
          );

        previousIds = currentIds;

        setData({
          email,
          messages,
        });

const soundEnabled =
  soundSettingKey === "medimindSoundMuted"
    ? localStorage.getItem(soundSettingKey) !== "true"
    : !soundSettingKey ||
      localStorage.getItem(soundSettingKey) !== "false";

if (hasNewMessage && soundEnabled) {
  playMessageSound();
}

      } catch (error) {
        console.error("Unread messages error:", error);
      } finally {
        fetching = false;
      }
    };

    loadUnreadMessages();

    const interval = setInterval(
      loadUnreadMessages,
      3000
    );

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [email, soundSettingKey]);

  const unreadMessages =
    data.email === email ? data.messages : [];

  const getUnreadCount = (senderEmail) =>
    unreadMessages.filter(
      (item) =>
        item.senderEmail === senderEmail?.trim().toLowerCase()
    ).length;

  return {
    unreadMessages,
    unreadCount: unreadMessages.length,
    getUnreadCount,
  };
};

export default useUnreadMessages;