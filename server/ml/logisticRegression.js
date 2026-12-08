
/**
 * MediMind — Multi-label Logistic Regression
 *
 * Implements:
 * 1. Sigmoid activation
 * 2. Binary cross-entropy loss
 * 3. Gradient descent
 * 4. Multi-label prediction
 *
 * No external machine-learning library required.
 */

// Convert a numerical score into a probability.
const sigmoid = (value) => {
  if (value >= 0) {
    const exp = Math.exp(-value);
    return 1 / (1 + exp);
  }

  const exp = Math.exp(value);
  return exp / (1 + exp);
};

// Calculate the dot product of two vectors.
const dotProduct = (first, second) =>
  first.reduce(
    (sum, value, index) =>
      sum + value * second[index],
    0
  );

// Train one binary classifier for each label.
export const trainLogisticRegression = (
  features,
  targets,
  {
    learningRate = 0.1,
    epochs = 1000,
    regularization = 0.001,
  } = {}
) => {
  if (!features.length || !targets.length) {
    throw new Error("Training data cannot be empty.");
  }

  if (features.length !== targets.length) {
    throw new Error("Features and targets must have equal lengths.");
  }

  const featureCount = features[0].length;
  const labelCount = targets[0].length;

  if (
    !featureCount ||
    !labelCount ||
    features.some(
      (row) => row.length !== featureCount
    ) ||
    targets.some(
      (row) => row.length !== labelCount
    )
  ) {
    throw new Error("Invalid training matrix dimensions.");
  }

  // weights[label][feature]
  const weights = Array.from(
    { length: labelCount },
    () => Array(featureCount).fill(0)
  );

  const biases = Array(labelCount).fill(0);

  const sampleCount = features.length;

  for (let epoch = 0; epoch < epochs; epoch++) {
    const weightGradients = Array.from(
      { length: labelCount },
      () => Array(featureCount).fill(0)
    );

    const biasGradients = Array(labelCount).fill(0);

    for (let i = 0; i < sampleCount; i++) {
      for (let label = 0; label < labelCount; label++) {
        const score =
          dotProduct(weights[label], features[i]) +
          biases[label];

        const prediction = sigmoid(score);
        const error = prediction - targets[i][label];

        for (let feature = 0; feature < featureCount; feature++) {
          weightGradients[label][feature] +=
            error * features[i][feature];
        }

        biasGradients[label] += error;
      }
    }

    // Apply average gradient and L2 regularization.
    for (let label = 0; label < labelCount; label++) {
      for (let feature = 0; feature < featureCount; feature++) {
        const gradient =
          weightGradients[label][feature] / sampleCount +
          regularization * weights[label][feature];

        weights[label][feature] -=
          learningRate * gradient;
      }

      biases[label] -=
        learningRate *
        (biasGradients[label] / sampleCount);
    }
  }

  return {
    weights,
    biases,
    featureCount,
    labelCount,
  };
};

// Predict probability for every label.
export const predictProbabilities = (
  vector,
  model
) => {
  if (vector.length !== model.featureCount) {
    throw new Error("Feature vector size does not match the model.");
  }

  return model.weights.map(
    (weights, label) =>
      sigmoid(
        dotProduct(weights, vector) +
        model.biases[label]
      )
  );
};

// Convert probabilities into predicted labels.
export const predictLabels = (
  vector,
  model,
  labelNames,
  threshold = 0.5
) => {
  if (labelNames.length !== model.labelCount) {
    throw new Error("Label names do not match the model.");
  }

  const probabilities = predictProbabilities(
    vector,
    model
  );

  
const medicalLabels = labelNames.filter(
  (label) => label !== "OTHER"
);

const predictedMedicalLabels = medicalLabels.filter(
  (label) =>
    probabilities[labelNames.indexOf(label)] >= threshold
);

const finalLabels =
  predictedMedicalLabels.length > 0
    ? predictedMedicalLabels
    : ["OTHER"];

return {
  labels: finalLabels,
  probabilities: Object.fromEntries(
    labelNames.map((label, index) => [
      label,
      Number(probabilities[index].toFixed(4)),
    ])
  ),
};

};
