
import { readFileSync } from "node:fs";

import { transformTfIdf } from "./textFeatures.js";
import { predictLabels } from "./logisticRegression.js";

// Load our trained model once when the server starts.
const model = JSON.parse(
  readFileSync(
    new URL("./prescriptionModel_baseline.json", import.meta.url),
    "utf8"
  )
);

// Separate schedule instructions from durations.
const splitPrescriptionInstructions = (text) => {
  return String(text || "")
    .split(/\r?\n/)
    .flatMap((line) =>
      line.split(
        /\s*\*\s*(?=\d{1,3}\s+(?:days?|davs?|weeks?|months?)\b)/i
      )
    )
    .map((line) => line.trim())
    .filter(Boolean);
};

// Classify each prescription segment.
export const classifyPrescriptionText = (ocrText) => {
  const segments = splitPrescriptionInstructions(ocrText);

  return segments.map((segment) => {
    const vector = transformTfIdf(
      segment,
      model.textProcessor
    );

    const prediction = predictLabels(
      vector,
      model.classifier,
      model.labelNames,
      model.threshold
    );

    return {
      text: segment,
      labels: prediction.labels,
      scores: prediction.probabilities,
    };
  });
};
