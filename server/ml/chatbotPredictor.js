
import { readFileSync } from "node:fs";

import {
  transformTfIdf,
} from "./chatbotTextFeatures.js";

import {
  predictProbabilities,
} from "./logisticRegression.js";

import {
  matchChatbotRule,
  isMediMindQuestion,
} from "./chatbotRules.js";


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
      source: "fallback",
    };
  }

  // 1. Rule-based recognition.
  const ruleIntent = matchChatbotRule(input);

  if (ruleIntent) {
    return {
      intent: ruleIntent,
      score: null,
      source: "rule",
    };
  }

  // 2. Reject questions outside MediMind's scope.
  if (!isMediMindQuestion(input)) {
    return {
      intent: "UNKNOWN",
      score: 0,
      source: "scope_filter",
    };
  }

  // 3. Machine-learning classification.
  const vector = transformTfIdf(
    input,
    model.processor
  );

  const hasKnownFeatures = vector.some(
    (value) => value !== 0
  );

  if (!hasKnownFeatures) {
    return {
      intent: "UNKNOWN",
      score: 0,
      source: "fallback",
    };
  }

  const probabilities = predictProbabilities(
    vector,
    model.classifier
  );

  const bestScore = Math.max(...probabilities);
  const bestIndex = probabilities.indexOf(bestScore);

  const predictedIntent = model.intents[bestIndex];

  // 4. Safety-related predictions receive
  // protective responses, not medical advice.
  if (
    bestScore >= 0.05 &&
    ["URGENT_HELP", "MEDICAL_ADVICE"]
      .includes(predictedIntent)
  ) {
    return {
      intent: predictedIntent,
      score: Number(bestScore.toFixed(4)),
      source: "ml",
    };
  }

  // 5. Tentative predictions require confirmation.
  // Never retrieve personal records based on a guess.
  if (bestScore >= 0.05) {
    return {
      intent: "UNKNOWN",
      suggestedIntent: predictedIntent,
      needsConfirmation: true,
      score: Number(bestScore.toFixed(4)),
      source: "ml",
    };
  }

  return {
    intent: "UNKNOWN",
    score: Number(bestScore.toFixed(4)),
    source: "fallback",
  };
};
