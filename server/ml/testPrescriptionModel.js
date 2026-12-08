
import { readFileSync } from "node:fs";

import { transformTfIdf } from "./textFeatures.js";
import { predictLabels } from "./logisticRegression.js";

// Load our previously trained model.
const model = JSON.parse(
  readFileSync(
    new URL("./prescriptionModel.json", import.meta.url),
    "utf8"
  )
);

// New examples to evaluate the existing model.
const testCases = [
  {
    text: "Tablet Fexofenadine 180mg",
    expected: ["MEDICATION_HEADER"],
  },
  {
    text: "Capsule Pregabalin 75mg",
    expected: ["MEDICATION_HEADER"],
  },
  {
    text: "Take two capsules each morning for twelve days",
    expected: ["SCHEDULE", "DURATION"],
  },
  {
    text: "Administer 5 ml at night",
    expected: ["SCHEDULE"],
  },
  {
    text: "Use one tablet when required",
    expected: ["SCHEDULE"],
  },
  {
    text: "Continue medication for 9 days",
    expected: ["DURATION"],
  },
  {
    text: "Complete the course in 6 days",
    expected: ["DURATION"],
  },
  {
    text: "Never exceed the maximum daily dosage",
    expected: ["WARNING"],
  },
  {
    text: "Do not use more than three doses per day",
    expected: ["WARNING"],
  },
  {
    text: "Swallow after your evening meal",
    expected: ["FOOD_INSTRUCTION"],
  },
  {
    text: "Consume on an empty stomach",
    expected: ["FOOD_INSTRUCTION"],
  },
  {
    text: "Reference number 583920",
    expected: ["OTHER"],
  },
  {
    text: "Pharmacy department",
    expected: ["OTHER"],
  },
  {
    text: "Take 1 tablet twice daily for 8 days",
    expected: ["SCHEDULE", "DURATION"],
  },
  {
    text: "Do not exceed 2 tablets every 6 hours",
    expected: ["WARNING"],
  },
];

let tp = 0;
let fp = 0;
let fn = 0;
let exactMatches = 0;

for (const test of testCases) {
  const vector = transformTfIdf(
    test.text,
    model.textProcessor
  );

  const result = predictLabels(
    vector,
    model.classifier,
    model.labelNames,
    model.threshold
  );

  const correct =
    test.expected.length === result.labels.length &&
    test.expected.every((label) =>
      result.labels.includes(label)
    );

  if (correct) exactMatches++;

  console.log("\nText:", test.text);
  console.log("Expected:", test.expected);
  console.log("Predicted:", result.labels);
  console.log("Correct:", correct ? "YES" : "NO");

  for (const label of model.labelNames) {
    const expected = test.expected.includes(label);
    const predicted = result.labels.includes(label);

    if (expected && predicted) tp++;
    if (!expected && predicted) fp++;
    if (expected && !predicted) fn++;
  }
}

const precision = tp / (tp + fp || 1);
const recall = tp / (tp + fn || 1);

const f1 =
  precision + recall === 0
    ? 0
    : (2 * precision * recall) /
      (precision + recall);

console.log("\nIndependent Test Results");
console.log("------------------------");
console.log("Test cases:", testCases.length);
console.log("Exact matches:", exactMatches);
console.log("Precision:", precision.toFixed(3));
console.log("Recall:", recall.toFixed(3));
console.log("Micro F1:", f1.toFixed(3));
