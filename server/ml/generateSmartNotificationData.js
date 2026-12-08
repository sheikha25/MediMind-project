
import fs from "node:fs";

const records = [];

const startDate = new Date("2026-09-01T00:00:00Z");

for (let day = 0; day < 40; day++) {
  const date = new Date(startDate);
  date.setUTCDate(date.getUTCDate() + day);

  const scheduledDate = date.toISOString().slice(0, 10);

  // Synthetic examples at three times each day.
  const schedules = ["08:00", "14:00", "21:00"];

  schedules.forEach((scheduledTime) => {
    const hour = Number(scheduledTime.slice(0, 2));

    // Artificial patterns for testing the ML pipeline:
    // Morning doses are mostly Taken.
    // Evening doses are more frequently Missed.
    let missed;

    if (hour === 8) {
      missed = day % 10 === 0;
    } else if (hour === 14) {
      missed = day % 4 === 0;
    } else {
      missed = day % 3 !== 0;
    }

    records.push({
      scheduledDate,
      scheduledTime,
      status: missed ? "Missed" : "Taken",
    });
  });
}

fs.writeFileSync(
  "./ml/smartNotificationTrainingData.json",
  JSON.stringify(records, null, 2)
);

console.log("Synthetic training dataset created.");
console.log(`Total records: ${records.length}`);
console.log(
  `Taken: ${records.filter((r) => r.status === "Taken").length}`
);
console.log(
  `Missed: ${records.filter((r) => r.status === "Missed").length}`
);
console.log("Saved: ml/smartNotificationTrainingData.json");