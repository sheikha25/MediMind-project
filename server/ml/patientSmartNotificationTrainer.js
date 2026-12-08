
import { prepareDoseTrainingData } from "./smartNotificationFeatures.js";

const sigmoid = (value) =>
  1 / (1 + Math.exp(-Math.max(-30, Math.min(30, value))));

export const trainPatientSmartNotificationModel = (records = []) => {
  // Sort historical records chronologically.
  const ordered = [...records].sort(
    (a, b) =>
      `${a.scheduledDate} ${a.scheduledTime}`.localeCompare(
        `${b.scheduledDate} ${b.scheduledTime}`
      )
  );

  const data = prepareDoseTrainingData(ordered);

  // Dosent train on insufficient history.
  if (
    data.totalSamples < 30 ||
    data.missedSamples < 5 ||
    data.takenSamples < 5
  ) {
    return {
      ready: false,
      reason: "Not enough historical Taken and Missed records.",
      totalSamples: data.totalSamples,
    };
  }

  // Chronological split prevents future records
  // from appearing in the training set.
  const split = Math.floor(data.totalSamples * 0.8);

  const trainX = data.features.slice(0, split);
  const trainY = data.labels.slice(0, split);
  const testX = data.features.slice(split);
  const testY = data.labels.slice(split);

  if (
    !trainY.includes(0) ||
    !trainY.includes(1)
  ) {
    return {
      ready: false,
      reason: "Training history needs both Taken and Missed examples.",
      totalSamples: data.totalSamples,
    };
  }

  const weights = Array(4).fill(0);
  let bias = 0;

  for (let epoch = 0; epoch < 500; epoch++) {
    const gradients = Array(4).fill(0);
    let biasGradient = 0;

    trainX.forEach((features, i) => {
      const score = features.reduce(
        (sum, value, j) => sum + value * weights[j],
        bias
      );

      const error = sigmoid(score) - trainY[i];

      features.forEach((value, j) => {
        gradients[j] += error * value;
      });

      biasGradient += error;
    });

    weights.forEach((_, j) => {
      weights[j] -= 0.1 * gradients[j] / trainX.length;
    });

    bias -= 0.1 * biasGradient / trainX.length;
  }

  const predictions = testX.map((features) => {
    const score = features.reduce(
      (sum, value, j) => sum + value * weights[j],
      bias
    );

    return sigmoid(score) >= 0.5 ? 1 : 0;
  });

  const correct = predictions.filter(
    (prediction, i) => prediction === testY[i]
  ).length;

  const accuracy = correct / testY.length;

  const majority = trainY.filter((label) => label === 1).length >
    trainY.length / 2 ? 1 : 0;

  const baselineAccuracy =
    testY.filter((label) => label === majority).length /
    testY.length;

  return {
    ready: true,
    model: { weights, bias },
    evaluation: {
      trainingSamples: trainX.length,
      testSamples: testX.length,
      accuracy: Number(accuracy.toFixed(4)),
      baselineAccuracy: Number(baselineAccuracy.toFixed(4)),
    },
  };
};
