
import fs from "node:fs";
import DoseRecordModel from "../models/DoseRecordModel.js";
import { getPatientSmartPrediction } from "./patientSmartNotificationService.js";

const records = JSON.parse(
  fs.readFileSync(
    new URL("./smartNotificationTrainingData.json", import.meta.url),
    "utf8"
  )
);

// Simulate MongoDB without connecting to the database.
let databaseQueryCount = 0;

DoseRecordModel.find = () => {
  databaseQueryCount++;

  return {
    select() {
      return this;
    },
    sort() {
      return this;
    },
    async lean() {
      return records;
    },
  };
};

const upcomingDose = {
  scheduledDate: "2026-12-02",
  scheduledTime: "21:00",
  status: "Upcoming",
};

console.log("\nMediMind — Patient ML Service Test");
console.log("---------------------------------");

// First request: train and cache the model.
const result = await getPatientSmartPrediction(
  "test-patient@example.com",
  upcomingDose
);

console.log("Model ready:", result.ready);
console.log("Historical samples:", result.historicalSamples);
console.log("Evaluation:", result.evaluation || "Unavailable");
console.log("Prediction:", result.prediction || "Fallback");

// Second request: should reuse the cached model.
const secondResult = await getPatientSmartPrediction(
  "test-patient@example.com",
  upcomingDose
);

console.log("\nMediMind — Cache Test");
console.log("---------------------");
console.log("Database queries:", databaseQueryCount);

if (
  databaseQueryCount === 1 &&
  result.ready &&
  secondResult.ready &&
  secondResult.prediction?.missedRisk ===
    result.prediction?.missedRisk
) {
  console.log("PASS | Cached model reused successfully");
} else {
  console.log("FAIL | Cache was not reused correctly");
  process.exitCode = 1;
}


console.log("\nMediMind — New Patient Fallback Test");
console.log("----------------------------------");

// Simulate a new patient with insufficient records.
DoseRecordModel.find = () => ({
  select() {
    return this;
  },
  sort() {
    return this;
  },
  async lean() {
    return records.slice(0, 5);
  },
});

const newPatientResult = await getPatientSmartPrediction(
  "new-patient@example.com",
  upcomingDose
);

if (
  newPatientResult.ready === false &&
  newPatientResult.prediction === null
) {
  console.log("PASS | New patient uses regular reminders");
} else {
  console.log("FAIL | Unexpected AI prediction for new patient");
  process.exitCode = 1;
}
