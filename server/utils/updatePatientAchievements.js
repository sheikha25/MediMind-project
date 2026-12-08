
import UserModel from "../models/Users.js";
import DoseRecordModel from "../models/DoseRecordModel.js";
import MedicationModel from "../models/Medications.js";
import AchievementModel from "../models/AchievementModel.js";
import { calculateAchievementProgress } from "./calculateAchievementProgress.js";

// Get today's date in Oman.
const getOmanDate = () => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Muscat",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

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
  }).select("_id");

  if (!patient) {
    throw new Error("Patient not found.");
  }


  // Read medication history, including the medication IDs
  // needed to calculate treatment completion.
  const doses = await DoseRecordModel.find({
    userEmail: patientEmail,
  })
    .select(
      "medicationId scheduledDate scheduledTime status"
    )
    .lean();

  // Retrieve medication plans for course-based achievements.
  const medications = await MedicationModel.find({
    userEmail: patientEmail,
  })
    .select(
      "_id medicationName startDate endDate isActive frequency weeklyDay reminderTimes"
    )
    .lean();

  // Calculate progress using Oman local date.
  const progress = calculateAchievementProgress(
    doses,
    getOmanDate(),
    medications
  );




  // Check achievements already saved before awarding new ones.
const previouslySaved = await AchievementModel.find({
  patientId: patient._id,
})
  .select("badgeId unlockedAt")
  .lean();

const previousBadgeIds = new Set(
  previouslySaved.map((badge) => badge.badgeId)
);


const medicationMasterRecord = previouslySaved.find(
  (badge) => badge.badgeId === "medication_master"
);

const medicationMasterUnlockedAt =
  medicationMasterRecord?.unlockedAt || null;

  
const getOmanDateFromTimestamp = (value) => {
  if (!value) return null;

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Muscat",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const part = (type) =>
    parts.find((item) => item.type === type)?.value;

  return `${part("year")}-${part("month")}-${part("day")}`;
};

const masterUnlockDate = getOmanDateFromTimestamp(
  medicationMasterUnlockedAt
);

const hasNewGoldenMilestone =
  Boolean(masterUnlockDate) &&
  (progress.metrics.goldenMilestoneDates || []).some(
    (date) => date > masterUnlockDate
  );

const unlocked = progress.achievements.filter((badge) => {
  if (!badge.unlocked) return false;

  // Golden Shield requires Medication Master
  // to have been saved in an earlier evaluation.

if (badge.id === "dedication_legend") {
  return (
    hadMedicationMaster &&
    hasNewGoldenMilestone
  );
}

  return true;
});

  if (unlocked.length > 0) {
    await AchievementModel.bulkWrite(
      unlocked.map((badge) => ({
        updateOne: {
          filter: {
            patientId: patient._id,
            badgeId: badge.id,
          },
          update: {
            $setOnInsert: {
              patientId: patient._id,
              badgeId: badge.id,
              unlockedAt: new Date(),
            },
          },
          upsert: true,
        },
      }))
    );
  }

  // Previously earned badges remain unlocked.
  const savedBadges = await AchievementModel.find({
    patientId: patient._id,
  }).lean();

  const savedBadgeIds = new Set(
    savedBadges.map((badge) => badge.badgeId)
  );

  const achievements = progress.achievements.map(
    (badge) => {
      const saved = savedBadges.find(
        (item) => item.badgeId === badge.id
      );

      return {
        ...badge,
        unlocked: savedBadgeIds.has(badge.id),
        unlockedAt: saved?.unlockedAt || null,
      };
    }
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
