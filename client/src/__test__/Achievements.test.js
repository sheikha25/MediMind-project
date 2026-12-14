// @vitest-environment node

import {
  describe,
  test,
  expect,
  vi,
  beforeEach,
  afterEach,
} from "vitest";

import { calculateAchievementProgress } from "../../../server/utils/calculateAchievementProgress.js";

import { updatePatientAchievements } from "../../../server/utils/updatePatientAchievements.js";

import UserModel from "../../../server/models/Users.js";
import DoseRecordModel from "../../../server/models/DoseRecordModel.js";
import MedicationModel from "../../../server/models/Medications.js";
import AchievementModel from "../../../server/models/AchievementModel.js";

// Mock database models to protect actual patient data.
vi.mock("../../../server/models/Users.js", () => ({
  default: { findOne: vi.fn() },
}));

vi.mock("../../../server/models/DoseRecordModel.js", () => ({
  default: { find: vi.fn() },
}));

vi.mock("../../../server/models/Medications.js", () => ({
  default: { find: vi.fn() },
}));

vi.mock("../../../server/models/AchievementModel.js", () => ({
  default: {
    find: vi.fn(),
    bulkWrite: vi.fn(),
  },
}));

const TODAY = "2026-12-01";
const EMAIL = "test@example.com";

const medication = {
  _id: "med1",
  medicationName: "Test Medication",
  frequency: "Once Daily",
  startDate: "2026-11-01",
  endDate: null,
  isActive: true,
  reminderTimes: ["08:00"],
  weeklyDay: [],
};

// Generate fictional scheduled dose records.
const generateDoses = (days, missed = 0) =>
  Array.from({ length: days }, (_, index) => ({
    medicationId: "med1",
    scheduledDate: `2026-11-${String(index + 1).padStart(2, "0")}`,
    scheduledTime: "08:00",
    status: index < missed ? "Missed" : "Taken",
  }));

const getBadge = (result, id) =>
  result.achievements.find((badge) => badge.id === id);

const mockQuery = (data) => ({
  select: () => ({
    lean: async () => data,
  }),
});

describe("MediMind Achievement Progress", () => {

  // TC01
  test("No badges are unlocked without medication records", () => {
    const result = calculateAchievementProgress([], TODAY);

    expect(result.earnedBadges).toBe(0);
    expect(result.totalBadges).toBe(6);
  });

  // TC02
  test("Beginner unlocks after the first scheduled dose", () => {
    const result = calculateAchievementProgress(
      generateDoses(1),
      TODAY
    );

    expect(getBadge(result, "little_healer").unlocked)
      .toBe(true);
  });

  // TC03
  test("Routine Keeper unlocks after one successful day", () => {
    const result = calculateAchievementProgress(
      generateDoses(1),
      TODAY
    );

    expect(result.metrics.completedDays).toBe(1);

    expect(getBadge(result, "routine_guardian").unlocked)
      .toBe(true);
  });

  // TC04
  test("Routine Keeper remains locked after a missed dose", () => {
    const result = calculateAchievementProgress(
      generateDoses(1, 1),
      TODAY
    );

    expect(getBadge(result, "routine_guardian").unlocked)
      .toBe(false);
  });

  // TC05
  test("Streak Champion unlocks after three successful days", () => {
    const result = calculateAchievementProgress(
      generateDoses(3),
      TODAY
    );

    expect(result.metrics.longestTakenStreak).toBe(3);

    expect(getBadge(result, "streak_royalty").unlocked)
      .toBe(true);
  });

  // TC06
  test("Streak Champion remains locked after only two days", () => {
    const result = calculateAchievementProgress(
      generateDoses(2),
      TODAY
    );

    expect(getBadge(result, "streak_royalty").unlocked)
      .toBe(false);
  });

  // TC07
  test("Medication Master unlocks at 90% adherence", () => {
    const result = calculateAchievementProgress(
      generateDoses(10, 1),
      TODAY
    );

    expect(result.metrics.adherencePercent).toBe(90);

    expect(getBadge(result, "medication_master").unlocked)
      .toBe(true);
  });

  // TC08
  test("Medication Master remains locked below 90% adherence", () => {
    const result = calculateAchievementProgress(
      generateDoses(10, 2),
      TODAY
    );

    expect(result.metrics.adherencePercent).toBe(80);

    expect(getBadge(result, "medication_master").unlocked)
      .toBe(false);
  });

  // TC09
  test("Medication Master remains locked with fewer than ten doses and no completed course", () => {
    const result = calculateAchievementProgress(
      generateDoses(9),
      TODAY
    );

    expect(getBadge(result, "medication_master").unlocked)
      .toBe(false);
  });

  // TC10
  test("Monthly Champion unlocks after 30 days with 90% adherence", () => {
    const result = calculateAchievementProgress(
      generateDoses(30, 3),
      TODAY
    );

    expect(result.metrics.adherencePercent).toBe(90);

    expect(getBadge(result, "monthly_champion").unlocked)
      .toBe(true);
  });

  // TC11
  test("Monthly Champion remains locked before 30 scheduled days", () => {
    const result = calculateAchievementProgress(
      generateDoses(29),
      TODAY
    );

    expect(getBadge(result, "monthly_champion").unlocked)
      .toBe(false);
  });

  // TC12
  test("PRN medications do not contribute to scheduled achievements", () => {
    const result = calculateAchievementProgress(
      generateDoses(10),
      TODAY,
      [{ ...medication, frequency: "PRN" }]
    );

    expect(result.metrics.takenDoses).toBe(0);
    expect(result.earnedBadges).toBe(0);
  });

  // TC13
  test("Future medication records are excluded", () => {
    const result = calculateAchievementProgress(
      [{
        medicationId: "med1",
        scheduledDate: "2026-12-02",
        scheduledTime: "08:00",
        status: "Taken",
      }],
      TODAY
    );

    expect(result.metrics.takenDoses).toBe(0);
    expect(result.earnedBadges).toBe(0);
  });
});

describe("Achievement Awarding and Persistence", () => {
  let savedBadges;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-01T08:00:00Z"));

    savedBadges = [];

    UserModel.findOne.mockReturnValue(
      mockQuery({ _id: "patient1" })
    );

    DoseRecordModel.find.mockReturnValue(
      mockQuery(generateDoses(30))
    );

    MedicationModel.find.mockReturnValue(
      mockQuery([medication])
    );

    AchievementModel.find.mockImplementation(() =>
      mockQuery([...savedBadges])
    );

    AchievementModel.bulkWrite.mockImplementation(
      async (operations) => {
        for (const operation of operations) {
          const badge =
            operation.updateOne.update.$setOnInsert;

          if (
            !savedBadges.some(
              (item) => item.badgeId === badge.badgeId
            )
          ) {
            savedBadges.push(badge);
          }
        }
      }
    );
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // TC14
  test("Previously earned badges are not awarded twice", async () => {
    await updatePatientAchievements(EMAIL);

    AchievementModel.bulkWrite.mockClear();

    const result = await updatePatientAchievements(EMAIL);

    expect(result.newlyUnlocked).toHaveLength(0);
    expect(AchievementModel.bulkWrite).not.toHaveBeenCalled();
  });

  // TC15
  test("Previously earned badges remain unlocked", async () => {
    savedBadges.push({
      badgeId: "little_healer",
      unlockedAt: new Date("2026-11-01"),
    });

    DoseRecordModel.find.mockReturnValue(mockQuery([]));

    const result = await updatePatientAchievements(EMAIL);

    expect(getBadge(result, "little_healer").unlocked)
      .toBe(true);
  });

  // TC16
  test("Dedication Legend requires previously earned Medication Master", async () => {
    const result = await updatePatientAchievements(EMAIL);

    expect(getBadge(result, "medication_master").unlocked)
      .toBe(true);

    expect(getBadge(result, "dedication_legend").unlocked)
      .toBe(false);
  });

  // TC17
  test("Dedication Legend unlocks after a qualifying milestone following Medication Master", async () => {
    savedBadges.push({
      badgeId: "medication_master",
      unlockedAt: new Date("2026-11-10"),
    });

    const result = await updatePatientAchievements(EMAIL);

    expect(getBadge(result, "dedication_legend").unlocked)
      .toBe(true);
  });

  // TC18
  test("Dedication Legend remains locked without a later milestone", async () => {
    savedBadges.push({
      badgeId: "medication_master",
      unlockedAt: new Date("2026-11-30T08:00:00Z"),
    });

    const result = await updatePatientAchievements(EMAIL);

    expect(getBadge(result, "dedication_legend").unlocked)
      .toBe(false);
  });

  // TC19
  test("Achievement updates reject nonexistent patients", async () => {
    UserModel.findOne.mockReturnValue(mockQuery(null));

    await expect(
      updatePatientAchievements(EMAIL)
    ).rejects.toThrow("Patient not found.");
  });
});