
import fs from "node:fs";
import { trainPatientSmartNotificationModel } from "./patientSmartNotificationTrainer.js";

const records = JSON.parse(
  fs.readFileSync(
    new URL("./smartNotificationTrainingData.json", import.meta.url),
    "utf8"
  )
);

console.log("\nMediMind — Patient ML Training Test");
console.log("----------------------------------");

// Test 1: Insufficient history
const insufficient = trainPatientSmartNotificationModel(
  records.slice(0, 5)
);

console.log(
  !insufficient.ready
    ? "PASS | Insufficient history uses fallback"
    : "FAIL | Insufficient history was accepted"
);

// Test 2: Train and evaluate with sufficient history
const result = trainPatientSmartNotificationModel(records);

if (!result.ready) {
  console.log("FAIL | Model could not train");
  console.log("Reason:", result.reason);
  process.exitCode = 1;
} else {
  console.log("PASS | Patient ML model trained");
  console.log(
    "Training samples:",
    result.evaluation.trainingSamples
  );
  console.log(
    "Test samples:",
    result.evaluation.testSamples
  );
  console.log(
    "Accuracy:",
    (result.evaluation.accuracy * 100).toFixed(1) + "%"
  );
  console.log(
    "Baseline:",
    (result.evaluation.baselineAccuracy * 100).toFixed(1) + "%"
  );

  console.log(
    "Beats baseline:",
    result.evaluation.accuracy >
    result.evaluation.baselineAccuracy
      ? "YES"
      : "NO"
  );
}
