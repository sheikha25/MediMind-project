import UserModel from "../models/Users.js";
import DoseRecordModel from "../models/DoseRecordModel.js";
import MedicationModel from "../models/Medications.js";
import AchievementModel from "../models/AchievementModel.js";
import { calculateAchievementProgress } from "./calculateAchievementProgress.js";

const omanDateFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Muscat",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const getOmanDateFromTimestamp = (value) => {
  if (!value) return null;

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return null;

  const parts = omanDateFormatter.formatToParts(date);

  const get = (type) =>
    parts.find((part) => part.type === type)?.value;

  return `${get("year")}-${get("month")}-${get("day")}`;
};

export const updatePatientAchievements = async (
  patientEmail
) => {
  const patient = await UserModel.findOne({
    email: patientEmail,
    role: "patient",
  })
    .select("_id")
    .lean();

  if (!patient) {
    throw new Error("Patient not found.");
  }

  // Run independent database queries together.
  const [doses, medications, previouslySaved] =
    await Promise.all([
      DoseRecordModel.find({
        userEmail: patientEmail,
      })
        .select(
          "medicationId scheduledDate scheduledTime status"
        )
        .lean(),

      MedicationModel.find({
        userEmail: patientEmail,
      })
        .select(
          "_id medicationName startDate endDate isActive frequency weeklyDay reminderTimes"
        )
        .lean(),

      AchievementModel.find({
        patientId: patient._id,
      })
        .select("badgeId unlockedAt")
        .lean(),
    ]);

  // Calculate achievement progress using Oman local date.
  const progress = calculateAchievementProgress(
    doses,
    getOmanDateFromTimestamp(new Date()),
    medications
  );

  const previousBadgeIds = new Set(
    previouslySaved.map((badge) => badge.badgeId)
  );

  // Check whether Medication Master was previously earned.
  const hadMedicationMaster =
    previousBadgeIds.has("medication_master");

  const medicationMasterRecord = previouslySaved.find(
    (badge) => badge.badgeId === "medication_master"
  );

  const masterUnlockDate = getOmanDateFromTimestamp(
    medicationMasterRecord?.unlockedAt
  );

  const hasNewGoldenMilestone =
    Boolean(masterUnlockDate) &&
    (progress.metrics.goldenMilestoneDates || []).some(
      (date) => date > masterUnlockDate
    );

  // Award only badges that have not already been saved.
  const toAward = progress.achievements.filter(
    (badge) => {
      if (
        !badge.unlocked ||
        previousBadgeIds.has(badge.id)
      ) {
        return false;
      }

      // Preserve Golden Shield requirements.
      if (badge.id === "dedication_legend") {
        return (
          hadMedicationMaster &&
          hasNewGoldenMilestone
        );
      }

      return true;
    }
  );

  let savedBadges = previouslySaved;

  // Write to the database only when new badges are earned.
  if (toAward.length > 0) {
    const unlockedAt = new Date();

    await AchievementModel.bulkWrite(
      toAward.map((badge) => ({
        updateOne: {
          filter: {
            patientId: patient._id,
            badgeId: badge.id,
          },
          update: {
            $setOnInsert: {
              patientId: patient._id,
              badgeId: badge.id,
              unlockedAt,
            },
          },
          upsert: true,
        },
      }))
    );

    savedBadges = await AchievementModel.find({
      patientId: patient._id,
    })
      .select("badgeId unlockedAt")
      .lean();
  }

  const savedById = new Map(
    savedBadges.map((badge) => [
      badge.badgeId,
      badge,
    ])
  );

  // Previously earned badges remain unlocked.
  const achievements = progress.achievements.map(
    (badge) => ({
      ...badge,
      unlocked: savedById.has(badge.id),
      unlockedAt:
        savedById.get(badge.id)?.unlockedAt || null,
    })
  );

  const newlyUnlocked = achievements.filter(
    (badge) =>
      badge.unlocked &&
      !previousBadgeIds.has(badge.id)
  );

  return {
    metrics: progress.metrics,

    earnedBadges: achievements.filter(
      (badge) => badge.unlocked
    ).length,

    totalBadges: achievements.length,

    achievements,

    newlyUnlocked,
  };
};