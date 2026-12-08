
import { readFileSync, writeFileSync } from "node:fs";

import {
  fitTfIdf,
  transformMany,
  transformTfIdf,
} from "./textFeatures.js";

import {
  trainLogisticRegression,
  predictLabels,
} from "./logisticRegression.js";

// 1. Load our labeled training examples.
const data = JSON.parse(
  readFileSync(
    new URL("./prescriptionTrainingData.json", import.meta.url),
    "utf8"
  )
);

const labelNames = [
  "SCHEDULE",
  "DURATION",
  "WARNING",
  "FOOD_INSTRUCTION",
  "MEDICATION_HEADER",
  "OTHER",
];


const validationIndexes = new Set([1, 9, 13, 18, 23, 26]);

const trainingData = data.filter(
  (_, index) => !validationIndexes.has(index)
);

const testData = data.filter(
  (_, index) => validationIndexes.has(index)
);

if (trainingData.length === 0 || testData.length === 0) {
  throw new Error("Training and test sets must not be empty.");
}

for (const label of labelNames) {
  if (!trainingData.some((item) => item.labels.includes(label))) {
    throw new Error(`Missing training examples for ${label}`);
  }
}

console.log("MediMind ML Training");
console.log("--------------------");
console.log("Training examples:", trainingData.length);
console.log("Test examples:", testData.length);

// 3. Fit TF-IDF using only the training examples.
const textProcessor = fitTfIdf(
  trainingData.map((item) => item.text)
);

// 4. Convert training sentences into numerical vectors.
const features = transformMany(
  trainingData.map((item) => item.text),
  textProcessor
);

// 5. Convert labels into binary targets.
// Example: ["SCHEDULE", "DURATION"] => [1, 1, 0, 0, 0, 0]
const targets = trainingData.map((item) =>
  labelNames.map((label) =>
    item.labels.includes(label) ? 1 : 0
  )
);

// 6. Train our Logistic Regression algorithm.
const classifier = trainLogisticRegression(
  features,
  targets,
  {
    learningRate: 0.3,
    epochs: 2000,
    regularization: 0.001,
  }
);

// 7. Evaluate predictions on held-out examples.
let truePositives = 0;
let falsePositives = 0;
let falseNegatives = 0;

console.log("\nTesting on unseen examples:");

for (const example of testData) {
  const vector = transformTfIdf(
    example.text,
    textProcessor
  );

  const result = predictLabels(
    vector,
    classifier,
    labelNames,
    0.5
  );

  console.log("\nText:", example.text);
  console.log("Expected:", example.labels);
  console.log("Predicted:", result.labels);
console.log("Confidence scores:", result.probabilities);

  for (const label of labelNames) {
    const expected = example.labels.includes(label);
    const predicted = result.labels.includes(label);

    if (expected && predicted) truePositives++;
    if (!expected && predicted) falsePositives++;
    if (expected && !predicted) falseNegatives++;
  }
}

const precision =
  truePositives + falsePositives === 0
    ? 0
    : truePositives / (truePositives + falsePositives);

const recall =
  truePositives + falseNegatives === 0
    ? 0
    : truePositives / (truePositives + falseNegatives);

const f1 =
  precision + recall === 0
    ? 0
    : (2 * precision * recall) / (precision + recall);

console.log("\nEvaluation Results");
console.log("--------------------");
console.log("Micro Precision:", precision.toFixed(3));
console.log("Micro Recall:", recall.toFixed(3));
console.log("Micro F1 Score:", f1.toFixed(3));

// 8. Save learned parameters for later prediction.
// The model can be loaded without retraining each time.
const savedModel = {
  version: 1,
  algorithm: "Multi-label Logistic Regression",
  featureMethod: "TF-IDF",
  labelNames,
  textProcessor,
  classifier,
  threshold: 0.5,
};

writeFileSync(
  new URL("./prescriptionModel.json", import.meta.url),
  JSON.stringify(savedModel, null, 2),
  "utf8"
);

console.log("\nModel saved to ml/prescriptionModel.json");
