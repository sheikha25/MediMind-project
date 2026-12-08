import { getSmartScheduleRecommendations } from "./smartScheduleRecommendations.js";
import { getSmartBehaviorNotifications } from "./smartBehaviorNotifications.js";

const cache = new Map();

const CACHE_DURATION = 5 * 60 * 1000;
const MAX_CACHE_SIZE = 500;

export const getCachedSmartNotifications = async (
  userEmail,
  date
) => {
  const key = `${userEmail.toLowerCase()}:${date}`;
  const now = Date.now();

  const existing = cache.get(key);

  if (existing && now < existing.expiresAt) {
    return existing.suggestions;
  }

  const [schedule, behavior] = await Promise.all([
    getSmartScheduleRecommendations(userEmail, date),
    getSmartBehaviorNotifications(userEmail, date),
  ]);

  const suggestions = [...schedule, ...behavior];

  // Remove expired entries.
  for (const [cacheKey, value] of cache) {
    if (value.expiresAt <= now) {
      cache.delete(cacheKey);
    }
  }

  // Prevent unlimited cache growth.
  if (cache.size >= MAX_CACHE_SIZE) {
    cache.delete(cache.keys().next().value);
  }

  cache.set(key, {
    suggestions,
    expiresAt: Date.now() + CACHE_DURATION,
  });

  return suggestions;
};