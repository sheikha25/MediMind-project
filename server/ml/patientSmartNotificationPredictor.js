
import { extractUpcomingDoseFeatures } from "./smartNotificationFeatures.js";

const sigmoid = (value) =>
  1 / (1 + Math.exp(-Math.max(-30, Math.min(30, value))));

export const predictPatientMissedDoseRisk = (
  dose,
  trainingResult
) => {
  if (!trainingResult?.ready) return null;

  const { model, evaluation } = trainingResult;

  // Only consider models that performed better
  // than the baseline during evaluation.
  if (
    !evaluation ||
    evaluation.testSamples < 10 ||
    evaluation.accuracy <= evaluation.baselineAccuracy
  ) {
    return null;
  }

  const features = extractUpcomingDoseFeatures(dose);

  if (!features) return null;

  if (
    !Array.isArray(model?.weights) ||
    model.weights.length !== features.length ||
    !model.weights.every(Number.isFinite) ||
    !Number.isFinite(model.bias)
  ) {
    return null;
  }

  const score = features.reduce(
    (sum, value, index) =>
      sum + value * model.weights[index],
    model.bias
  );

  const risk = sigmoid(score);

  return {
    missedRisk: Number(risk.toFixed(4)),
    riskLevel:
      risk >= 0.7
        ? "high"
        : risk >= 0.4
        ? "medium"
        : "low",
    model: "Patient Logistic Regression",
    experimental: true,
  };
};
