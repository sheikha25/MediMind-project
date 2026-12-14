
import { readFileSync, writeFileSync } from "node:fs";

import {
  fitTfIdf,
  transformMany,
  transformTfIdf,
} from "./chatbotTextFeatures.js";

import {
  trainLogisticRegression,
  predictProbabilities,
} from "./logisticRegression.js";

// 1. Load our chatbot training examples.
const data = JSON.parse(
  readFileSync(
    new URL("./chatbotTrainingData.json", import.meta.url),
    "utf8"
  )
);

// 2. Get all the intent categories.
const intents = [...new Set(
  data.map((item) => item.intent)
)].sort();

// 3. Prepare text features.
const processor = fitTfIdf(
  data.map((item) => item.text)
);

const features = transformMany(
  data.map((item) => item.text),
  processor
);

// 4. Convert each intent into a binary target.
// Example: ADD_MEDICATION => [1, 0, 0, 0, 0]
const targets = data.map((item) =>
  intents.map((intent) =>
    item.intent === intent ? 1 : 0
  )
);

// 5. Train our own Logistic Regression model.
const classifier = trainLogisticRegression(
  features,
  targets,
  {
    learningRate: 0.3,
    epochs: 1000,
    regularization: 0.001,
  }
);

// 6. Check predictions on the training examples.
// This is a sanity check, NOT an accuracy evaluation.
let correct = 0;

console.log("\nMediMind Chatbot — Training Check");
console.log("--------------------------------");

for (const example of data) {
  const vector = transformTfIdf(
    example.text,
    processor
  );

  const probabilities = predictProbabilities(
    vector,
    classifier
  );

  const bestIndex = probabilities.indexOf(
    Math.max(...probabilities)
  );

  const predicted = intents[bestIndex];

  if (predicted === example.intent) {
    correct++;
  }

  console.log(
    `${predicted === example.intent ? "PASS" : "FAIL"} |`,
    example.text,
    "| Predicted:",
    predicted
  );
}

// 7. Save the trained model.
writeFileSync(
  new URL("./chatbotModel.json", import.meta.url),
  JSON.stringify(
    {
      algorithm: "TF-IDF + Logistic Regression",
      intents,
      processor,
      classifier,
    },
    null,
    2
  ),
  "utf8"
);

console.log("\nTraining examples:", data.length);
console.log("Correct on training examples:", correct);
console.log("Model saved: ml/chatbotModel.json");
