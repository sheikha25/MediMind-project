import axios from "axios";

const cache = new Map();
const pendingRequests = new Map();

const normalizeEmail = (email) =>
  email?.trim().toLowerCase();

export const getCachedAchievements = (email) => {
  return cache.get(normalizeEmail(email)) || null;
};

export const fetchAchievements = async (email) => {
  const key = normalizeEmail(email);

  if (!key) return null;

  // Reuse an existing request instead of requesting twice.
  if (pendingRequests.has(key)) {
    return pendingRequests.get(key);
  }

  const request = axios
    .get(
      `http://localhost:3002/patient/achievements/${encodeURIComponent(key)}`
    )
    .then((response) => {
      const data = response.data;

      if (!Array.isArray(data?.achievements)) {
        throw new Error("Invalid achievement response.");
      }

      cache.set(key, data);

      return data;
    })
    .finally(() => {
      pendingRequests.delete(key);
    });

  pendingRequests.set(key, request);

  return request;
};