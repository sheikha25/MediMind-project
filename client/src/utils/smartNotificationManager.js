const PRIORITY = {
  "schedule-review": 1,
  "caregiver-support": 2,
  "positive-reinforcement": 3,
  "encouragement": 4,
};

const COOLDOWNS = {
  "schedule-review": 7,
  "caregiver-support": 3,
  "positive-reinforcement": 3,
  "encouragement": 2,
};

const getCooldownKey = (notification) => {
  if (notification.type === "schedule-review") {
    return `schedule-review:${notification.medicationId}`;
  }

  return notification.type;
};

export const manageSmartNotifications = (
  suggestions,
  userEmail,
  date
) => {
  if (!userEmail || !Array.isArray(suggestions)) {
    return [];
  }

  const storageKey =
    `medimindSmartNotifications:${userEmail.toLowerCase()}`;

  let history = {};

  try {
    history = JSON.parse(
      localStorage.getItem(storageKey) || "{}"
    ) || {};
  } catch {
    history = {};
  }

  const now = Date.now();

  // Keep only one notification for each unique ID.
  const unique = [
    ...new Map(
      suggestions
        .filter((item) => item?.id)
        .map((item) => [item.id, item])
    ).values(),
  ];

  // Dose-specific reminders remain separate.
  const advanceReminders = unique.filter(
    (item) =>
      item.type === "advance-reminder" ||
      item.type === "behavior-based"
  );

  const generalSuggestions = unique
    .filter((item) => PRIORITY[item.type])
    .sort(
      (a, b) =>
        PRIORITY[a.type] - PRIORITY[b.type]
    );

  history.lastShown = history.lastShown || {};

  // Keep today's selected notification visible
  // without generating another one.
  if (history.lastGeneralDate === date) {
    const existing = generalSuggestions.find(
      (item) => item.id === history.activeGeneralId
    );

    return existing
      ? [...advanceReminders, existing]
      : advanceReminders;
  }

  const eligible = generalSuggestions.find((item) => {
    const key = getCooldownKey(item);
    const lastShown = history.lastShown[key];

    const cooldown =
      COOLDOWNS[item.type] * 24 * 60 * 60 * 1000;

    return !lastShown ||
      now - lastShown >= cooldown;
  });

  if (eligible) {
    history.lastGeneralDate = date;
    history.activeGeneralId = eligible.id;

    history.lastShown[
      getCooldownKey(eligible)
    ] = now;

    localStorage.setItem(
      storageKey,
      JSON.stringify(history)
    );

    return [...advanceReminders, eligible];
  }

  return advanceReminders;
};

const getReadStorageKey = (userEmail) =>
  `medimindReadSmartNotifications:${userEmail.toLowerCase()}`;

const getReadHistory = (userEmail) => {
  try {
    return JSON.parse(
      localStorage.getItem(
        getReadStorageKey(userEmail)
      ) || "{}"
    ) || {};
  } catch {
    return {};
  }
};

export const dismissSmartNotification = (
  notification,
  userEmail
) => {
  if (!notification?.id || !userEmail) return;

  const now = Date.now();
  const history = getReadHistory(userEmail);

  // Remove expired entries.
  Object.keys(history).forEach((id) => {
    if (history[id] <= now) {
      delete history[id];
    }
  });

  const isDoseReminder =
    notification.type === "advance-reminder" ||
    notification.type === "behavior-based";

  history[notification.id] =
    now + (isDoseReminder ? 48 : 24) * 60 * 60 * 1000;

  localStorage.setItem(
    getReadStorageKey(userEmail),
    JSON.stringify(history)
  );
};

export const filterUnreadSmartNotifications = (
  notifications,
  userEmail
) => {
  if (!userEmail) return [];

  const history = getReadHistory(userEmail);
  const now = Date.now();

  return notifications.filter(
    (item) => !history[item.id] || history[item.id] <= now
  );
};