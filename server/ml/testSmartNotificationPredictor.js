
import { predictMissedDoseRisk } from "./smartNotificationPredictor.js";

const testDoses = [
  {
    name: "Morning Dose",
    scheduledDate: "2026-12-02",
    scheduledTime: "08:00",
  },
  {
    name: "Afternoon Dose",
    scheduledDate: "2026-12-02",
    scheduledTime: "14:00",
  },
  {
    name: "Evening Dose",
    scheduledDate: "2026-12-02",
    scheduledTime: "21:00",
  },
];

console.log("\nMediMind — AI Smart Notification Test");
console.log("------------------------------------");

for (const dose of testDoses) {
  const prediction = predictMissedDoseRisk(dose);

  if (!prediction) {
    console.log(`FAIL | ${dose.name} | No prediction`);
    process.exitCode = 1;
    continue;
  }

  console.log(
    `${dose.name} | Risk: ${(
      prediction.missedRisk * 100
    ).toFixed(1)}% | Level: ${prediction.riskLevel}`
  );
}

console.log("\nTest completed.");