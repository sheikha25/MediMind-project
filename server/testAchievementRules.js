
import { calculateAchievementProgress } from "./utils/calculateAchievementProgress.js";

const medication = {
  _id: "test-med-1",
  startDate: "2026-11-10",
  endDate: "2026-11-12",
  frequency: "Once daily",
  reminderTimes: ["08:00"],
  isActive: false,
};

const doses = [10, 11, 12].map((day) => ({
  medicationId: "test-med-1",
  scheduledDate: `2026-11-${day}`,
  scheduledTime: "08:00",
  status: "Taken",
}));

const result = calculateAchievementProgress(
  doses,
  "2026-12-01",
  [medication]
);

const expected = {
  little_healer: true,
  routine_guardian: true,
  streak_royalty: true,
  medication_master: true,
  monthly_champion: false,
  dedication_legend: false,
};

let passed = true;

for (const badge of result.achievements) {
  const correct = badge.unlocked === expected[badge.id];

  console.log(
    `${correct ? "PASS" : "FAIL"} | ${badge.name} | Unlocked: ${badge.unlocked}`
  );

  if (!correct) passed = false;
}

console.log(
  passed
    ? "\nAll achievement rule tests passed!"
    : "\nSome achievement rules failed."
);

if (!passed) process.exitCode = 1;



const secondMedication = {
  _id: "test-med-2",
  startDate: "2026-11-15",
  endDate: "2026-11-16",
  frequency: "Once daily",
  reminderTimes: ["08:00"],
  isActive: false,
};

const secondDoses = [15, 16].map((day) => ({
  medicationId: "test-med-2",
  scheduledDate: `2026-11-${day}`,
  scheduledTime: "08:00",
  status: "Taken",
}));

const goldenResult = calculateAchievementProgress(
  [...doses, ...secondDoses],
  "2026-12-01",
  [medication, secondMedication]
);

const goldenBadge = goldenResult.achievements.find(
  (badge) => badge.id === "dedication_legend"
);

console.log("\nGolden Shield Calculation Test");
console.log(
  goldenBadge?.unlocked
    ? "PASS | Golden Shield qualification detected"
    : "FAIL | Golden Shield qualification not detected"
);

if (!goldenBadge?.unlocked) process.exitCode = 1;