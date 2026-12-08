
import fs from "node:fs";
import { prepareDoseTrainingData } from "./smartNotificationFeatures.js";

const sigmoid = (value) =>
  1 / (1 + Math.exp(-Math.max(-30, Math.min(30, value))));

const trainLogisticRegression = (features, labels) => {
  const weights = [0, 0, 0, 0];
  let bias = 0;

  const learningRate = 0.1;
  const epochs = 500;

  for (let epoch = 0; epoch < epochs; epoch++) {
    const gradients = [0, 0, 0, 0];
    let biasGradient = 0;

    for (let i = 0; i < features.length; i++) {
      const input = features[i];

      const score = input.reduce(
        (sum, value, index) =>
          sum + value * weights[index],
        bias
      );

      const prediction = sigmoid(score);
      const error = prediction - labels[i];

      input.forEach((value, index) => {
        gradients[index] += error * value;
      });

      biasGradient += error;
    }

    const count = features.length;

    weights.forEach((_, index) => {
      weights[index] -=
        (learningRate * gradients[index]) / count;
    });

    bias -= (learningRate * biasGradient) / count;
  }

  return { weights, bias };
};

// This script accepts a local, de-identified JSON
// dataset instead of accessing production records.
const filePath = "./ml/smartNotificationTrainingData.json";

if (!fs.existsSync(filePath)) {
  console.log(
    "Training data not found. Create smartNotificationTrainingData.json first."
  );
  process.exit(1);
}

const records = JSON.parse(
  fs.readFileSync(filePath, "utf8")
);

const {
  features,
  labels,
  totalSamples,
  missedSamples,
  takenSamples,
} = prepareDoseTrainingData(records);

if (
  totalSamples < 30 ||
  missedSamples < 5 ||
  takenSamples < 5
) {
  console.log(
    "Not enough balanced historical dose records to train a model."
  );
  process.exit(1);
}

const model = trainLogisticRegression(features, labels);

fs.writeFileSync(
  "./ml/smartNotificationModel.json",
  JSON.stringify(
    {
      algorithm: "Logistic Regression",
      ...model,
      trainingSamples: totalSamples,
    },
    null,
    2
  )
);

console.log("Smart Notification ML model trained.");
console.log(`Training samples: ${totalSamples}`);
console.log(`Taken: ${takenSamples}, Missed: ${missedSamples}`);
console.log("Saved: ml/smartNotificationModel.json");