
import { predictMissedDoseRisk } from "./smartNotificationPredictor.js";

const startDate = new Date("2026-10-11T00:00:00Z");

let correct = 0;
let total = 0;
let actualMissed = 0;
let predictedMissed = 0;

for (let day = 40; day < 50; day++) {
  const date = new Date(startDate);
  date.setUTCDate(date.getUTCDate() + day - 40);

  const scheduledDate = date.toISOString().slice(0, 10);

  for (const scheduledTime of ["08:00", "14:00", "21:00"]) {
    const hour = Number(scheduledTime.slice(0, 2));

    let missed;

    if (hour === 8) {
      missed = day % 10 === 0;
    } else if (hour === 14) {
      missed = day % 4 === 0;
    } else {
      missed = day % 3 !== 0;
    }

    const prediction = predictMissedDoseRisk({
      scheduledDate,
      scheduledTime,
    });

    if (!prediction) {
      console.error("Prediction failed.");
      process.exit(1);
    }

    const predicted = prediction.missedRisk >= 0.5;
    const actual = missed;

    if (predicted === actual) correct++;
    if (actual) actualMissed++;
    if (predicted) predictedMissed++;

    total++;
  }
}

const accuracy = (correct / total) * 100;

console.log("\nMediMind — Held-Out Synthetic Evaluation");
console.log("--------------------------------------");
console.log(`Test samples: ${total}`);
console.log(`Actual missed: ${actualMissed}`);
console.log(`Predicted missed: ${predictedMissed}`);
console.log(`Accuracy: ${accuracy.toFixed(1)}%`);

const baselineAccuracy =
  (Math.max(actualMissed, total - actualMissed) / total) * 100;

console.log(
  `Majority-class baseline: ${baselineAccuracy.toFixed(1)}%`
);