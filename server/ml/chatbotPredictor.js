
import { readFileSync } from "node:fs";

import { transformTfIdf } from "./textFeatures.js";
import { predictProbabilities } from "./logisticRegression.js";

// Load our trained chatbot model.
const model = JSON.parse(
  readFileSync(
    new URL("./chatbotModel.json", import.meta.url),
    "utf8"
  )
);

export const predictChatbotIntent = (message) => {
  const input = String(message || "").trim();

  if (!input) {
    return {
      intent: "UNKNOWN",
      score: 0,
    };
  }

  const vector = transformTfIdf(
    input,
    model.processor
  );

  // Reject text with no known vocabulary overlap.
  const hasKnownFeatures = vector.some(
    (value) => value !== 0
  );

  if (!hasKnownFeatures) {
    return {
      intent: "UNKNOWN",
      score: 0,
    };
  }

  const probabilities = predictProbabilities(
    vector,
    model.classifier
  );

  const bestScore = Math.max(...probabilities);
  const bestIndex = probabilities.indexOf(bestScore);

  // Provisional confidence threshold.
  // Must be tested on unseen and irrelevant questions.
  if (bestScore < 0.5) {
    return {
      intent: "UNKNOWN",
      score: Number(bestScore.toFixed(4)),
    };
  }

  return {
    intent: model.intents[bestIndex],
    score: Number(bestScore.toFixed(4)),
  };
};
