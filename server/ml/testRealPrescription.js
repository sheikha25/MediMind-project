
import { readFileSync } from "node:fs";

import { transformTfIdf } from "./textFeatures.js";
import { predictLabels } from "./logisticRegression.js";

// Load our saved trained model.
const model = JSON.parse(
  readFileSync(
    new URL("./prescriptionModel_baseline.json", import.meta.url),
    "utf8"
  )
);

// Anonymized examples from a real OCR result.
const prescriptionLines = [
  "Tablet Paracetamol 500Mg/1Tablet(30 Tablet)",
  "Take 2 Tablet 4 times a day*4 Days",
  "For Pain & Fever, take it after food",
  "Do not take more than 2 tablet every 6 hrs",
  "Emergency Clinic",
];


const splitPrescriptionInstructions = (lines) => {
  return lines.flatMap((line) =>
    line
      .split(
        /\s*\*\s*(?=\d{1,3}\s+(?:days?|davs?|weeks?|months?)\b)/i
      )
      .map((part) => part.trim())
      .filter(Boolean)
  );
};

const processedLines =
  splitPrescriptionInstructions(prescriptionLines);

console.log("MediMind — Real OCR Classification");
console.log("---------------------------------");

for (const line of processedLines) {
  const features = transformTfIdf(
    line,
    model.textProcessor
  );

  const prediction = predictLabels(
    features,
    model.classifier,
    model.labelNames,
    model.threshold
  );

  console.log("\nOCR Text:", line);
  console.log("Predicted Labels:", prediction.labels);
  console.log("Scores:", prediction.probabilities);
}
