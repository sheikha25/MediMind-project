
import fs from "node:fs";
import { extractUpcomingDoseFeatures } from "./smartNotificationFeatures.js";

const MODEL_PATH = new URL(
  "./smartNotificationModel.json",
  import.meta.url
);

const sigmoid = (value) =>
  1 / (1 + Math.exp(-Math.max(-30, Math.min(30, value))));

export const predictMissedDoseRisk = (dose) => {
  if (!fs.existsSync(MODEL_PATH)) {
    return null;
  }

  // The existing feature extractor needs a known
  // outcome for training. We supply a temporary
  // status only to calculate time-based features.
  // This is NOT stored or used as a real outcome.

const features = extractUpcomingDoseFeatures(dose);

if (!features) return null;

  const model = JSON.parse(
    fs.readFileSync(MODEL_PATH, "utf8")
  );

  if (
    !Array.isArray(model.weights) ||
    model.weights.length !== features.length ||
    !Number.isFinite(model.bias)
  ) {
    return null;
  }

  const score = features.reduce(
    (total, value, index) =>
      total + value * model.weights[index],
    model.bias
  );

  const probability = sigmoid(score);

  return {
    missedRisk: Number(probability.toFixed(4)),
    riskLevel:
      probability >= 0.7
        ? "high"
        : probability >= 0.4
        ? "medium"
        : "low",
    model: "Logistic Regression",
    experimental: true,
  };
};