
import { achievementDefinitions } from "./achievementDefinitions.js";

export const calculateAchievementProgress = (
  doseRecords = [],
  today = new Date().toISOString().slice(0, 10),
  medications = []
) => {
  const getDate = (value) => {
    if (typeof value === "string") {
      return /^\d{4}-\d{2}-\d{2}/.test(value)
        ? value.slice(0, 10)
        : null;
    }

    if (value instanceof Date && !Number.isNaN(value.getTime())) {
      return value.toISOString().slice(0, 10);
    }

    return null;
  };

  const addDays = (date, days) => {
    const result = new Date(`${date}T00:00:00Z`);
    result.setUTCDate(result.getUTCDate() + days);
    return result.toISOString().slice(0, 10);
  };

  const normalizeTime = (value) => {
    const text = String(value || "").trim();
    const match = text.match(
      /^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?$/i
    );

    if (!match) return null;

    let hour = Number(match[1]);
    const minute = Number(match[2]);
    const period = match[3]?.toUpperCase();

    if (minute > 59) return null;

    if (period) {
      if (hour < 1 || hour > 12) return null;
      hour = (hour % 12) + (period === "PM" ? 12 : 0);
    } else if (hour > 23) {
      return null;
    }

    return `${String(hour).padStart(2, "0")}:${String(
      minute
    ).padStart(2, "0")}`;
  };

  const medicationById = new Map(
    medications.map((medication) => [
      String(medication._id),
      medication,
    ])
  );

  const records = doseRecords
    .map((dose) => ({
      ...dose,
      achievementDate: getDate(dose.scheduledDate),
      medicationKey: String(dose.medicationId || ""),
      timeKey: normalizeTime(dose.scheduledTime),
    }))
    .filter(
      (dose) =>
        dose.achievementDate &&
        dose.achievementDate <= today
    );

  // PRN doses are optional and are not counted
  // as mandatory scheduled adherence.
  const isPrn = (medication) =>
    /\bprn\b|as needed|when needed/i.test(
      String(medication?.frequency || "")
    );

  const adherenceRecords = records.filter((dose) => {
    const medication = medicationById.get(dose.medicationKey);
    return !medication || !isPrn(medication);
  });

  const takenDoses = adherenceRecords.filter(
    (dose) => dose.status === "Taken"
  ).length;

  // Exclude the current day because some doses
  // may not be due yet.
  const completedRecords = adherenceRecords.filter(
    (dose) => dose.achievementDate < today
  );

  const scheduledDoses = completedRecords.length;

  const completedTakenDoses = completedRecords.filter(
    (dose) => dose.status === "Taken"
  ).length;

  const adherencePercent =
    scheduledDoses > 0
      ? (completedTakenDoses / scheduledDoses) * 100
      : 0;

  const groupedDays = {};

  completedRecords.forEach((dose) => {
    const date = dose.achievementDate;

    if (!groupedDays[date]) {
      groupedDays[date] = [];
    }

    groupedDays[date].push(dose);
  });

  const scheduledDates = Object.keys(groupedDays).sort();

  const completedDates = scheduledDates.filter((date) =>
    groupedDays[date].every(
      (dose) => dose.status === "Taken"
    )
  );

  // Consecutive successful scheduled days.
  // Medication-free days do not add to the count.
  let longestTakenStreak = 0;
  let currentStreak = 0;

  scheduledDates.forEach((date) => {
    const allTaken = groupedDays[date].every(
      (dose) => dose.status === "Taken"
    );

    if (allTaken) {
      currentStreak += 1;
      longestTakenStreak = Math.max(
        longestTakenStreak,
        currentStreak
      );
    } else {
      currentStreak = 0;
    }
  });

  const windowAdherence = (dates) => {
    const doses = dates.flatMap(
      (date) => groupedDays[date] || []
    );

    if (!doses.length) return 0;

    const taken = doses.filter(
      (dose) => dose.status === "Taken"
    ).length;

    return (taken / doses.length) * 100;
  };

  const hasQualifyingWindow = (days, target = 90) => {
    if (scheduledDates.length < days) return false;

    for (
      let index = 0;
      index <= scheduledDates.length - days;
      index++
    ) {
      const dates = scheduledDates.slice(
        index,
        index + days
      );

      if (windowAdherence(dates) >= target) {
        return true;
      }
    }

    return false;
  };

  // Build expected dose slots from supported schedules.
  // Unsupported or uncertain schedules do NOT qualify
  // for Golden Shield automatically.
  const getExpectedSlots = (medication, endDate) => {
    const start = getDate(medication.startDate);

    if (!start || start > endDate) return null;

    const frequency = String(
      medication.frequency || ""
    ).toLowerCase();

    if (
      isPrn(medication) ||
      /custom|interval|hourly|every\s+\d+\s*(hour|day)/i.test(
        frequency
      )
    ) {
      return null;
    }

    const isWeekly = /weekly|once a week/.test(frequency);

    const isDaily =
      !isWeekly &&
      /daily|once|twice|thrice|three times|two times/.test(
        frequency
      );

    if (!isWeekly && !isDaily) return null;

    const times = (medication.reminderTimes || [])
      .map(normalizeTime);

    if (
      !times.length ||
      times.some((time) => !time) ||
      new Set(times).size !== times.length
    ) {
      return null;
    }

    const weeklyDays = new Set(
      (medication.weeklyDay || []).map((day) =>
        String(day).toLowerCase()
      )
    );

    if (isWeekly && !weeklyDays.size) return null;

    const weekdayNames = [
      "sunday",
      "monday",
      "tuesday",
      "wednesday",
      "thursday",
      "friday",
      "saturday",
    ];

    const slots = [];
    let date = start;

    // A conservative limit to prevent processing
    // unrealistic or corrupt treatment periods.
    let iterations = 0;

    while (date <= endDate && iterations < 3660) {
      const weekday = weekdayNames[
        new Date(`${date}T00:00:00Z`).getUTCDay()
      ];

      if (!isWeekly || weeklyDays.has(weekday)) {
        times.forEach((time) => {
          slots.push({
            date,
            time,
          });
        });
      }

      date = addDays(date, 1);
      iterations++;
    }

    if (date <= endDate) return null;

    return slots;
  };

  // Verify each expected dose against the actual records.
  const verifyMedicationSchedule = (
    medication,
    endDate
  ) => {
    const expectedSlots = getExpectedSlots(
      medication,
      endDate
    );

    if (!expectedSlots || !expectedSlots.length) {
      return null;
    }

    const medicationRecords = adherenceRecords.filter(
      (dose) =>
        dose.medicationKey === String(medication._id) &&
        dose.achievementDate <= endDate
    );

    const recordMap = new Map();

    for (const dose of medicationRecords) {
      if (!dose.timeKey) return null;

      const key = `${dose.achievementDate}|${dose.timeKey}`;

      if (recordMap.has(key)) return null;

      recordMap.set(key, dose);
    }

    const expectedKeys = new Set(
      expectedSlots.map(
        (slot) => `${slot.date}|${slot.time}`
      )
    );

    // Unexpected extra scheduled records require review.
    if (
      medicationRecords.some(
        (dose) =>
          !expectedKeys.has(
            `${dose.achievementDate}|${dose.timeKey}`
          )
      )
    ) {
      return null;
    }

    const successfulDays = new Set();
    const scheduledDays = new Set();

    let allTaken = true;

    expectedSlots.forEach((slot) => {
      const key = `${slot.date}|${slot.time}`;
      const dose = recordMap.get(key);

      scheduledDays.add(slot.date);

      if (!dose || dose.status !== "Taken") {
        allTaken = false;
      }
    });

    for (const date of scheduledDays) {
      const daySlots = expectedSlots.filter(
        (slot) => slot.date === date
      );

      if (
        daySlots.every(
          (slot) =>
            recordMap.get(
              `${slot.date}|${slot.time}`
            )?.status === "Taken"
        )
      ) {
        successfulDays.add(date);
      }
    }


return {
  allTaken,
  scheduledDays: scheduledDays.size,
  successfulDays: successfulDays.size,
  successfulDayDates: [...successfulDays].sort(),
};
  };

 let completedCourseQualified = false;
let completedCourseCount = 0;
let longTermQualified = false;
const completedCourseEndDates = [];
const longTermSuccessDates = [];

 
for (const medication of medications) {
  const startDate = getDate(medication.startDate);
  const endDate = getDate(medication.endDate);

  if (!startDate || startDate >= today) continue;

  // Completed treatment course
  if (endDate && endDate < today) {
    const result = verifyMedicationSchedule(
      medication,
      endDate
    );

    if (
      result?.allTaken &&
      result.scheduledDays >= 2
    ) {
      completedCourseQualified = true;
      completedCourseCount += 1;
      completedCourseEndDates.push(endDate);
    }
  }

  // Active ongoing treatment
  const ongoing =
    medication.isActive &&
    (!endDate || endDate >= today);

  if (ongoing) {
    const yesterday = addDays(today, -1);

    const result = verifyMedicationSchedule(
      medication,
      yesterday
    );

    if (result?.successfulDays >= 30) {
      longTermQualified = true;

      longTermSuccessDates.push(
        ...result.successfulDayDates
      );
    }
  }
}

  const metrics = {
    takenDoses,
    completedDays: completedDates.length,
    longestTakenStreak,
    currentTakenStreak: currentStreak,
    scheduledDoses,
    completedTakenDoses,
    adherencePercent:
      Math.round(adherencePercent * 100) / 100,

    firstTaken: takenDoses >= 1 ? 1 : 0,


adherenceQualified:
  (
    (scheduledDoses >= 10 && adherencePercent >= 90) ||
    completedCourseQualified
  )
    ? 1
    : 0,

    monthlyQualified:
      hasQualifyingWindow(30) ? 1 : 0,

    completedCourseQualified:
      completedCourseQualified ? 1 : 0,

    longTermQualified:
      longTermQualified ? 1 : 0,


courseOrLongTermQualified:
  completedCourseCount >= 2 || longTermQualified
    ? 1
    : 0,

    
goldenMilestoneDates: [
  ...new Set([
    // A completed course counts only when
    // at least two qualifying courses exist.
    ...(completedCourseCount >= 2
      ? completedCourseEndDates
      : []),

    // Successful days from qualifying
    // ongoing long-term treatment.
    ...(longTermQualified
      ? longTermSuccessDates
      : []),
  ]),
].sort(),

    // Legacy fields retained for compatibility.
    recordedDoses: records.filter((dose) =>
      ["Taken", "Missed", "Skipped"].includes(dose.status)
    ).length,

    trackedDays: scheduledDates.filter((date) =>
      groupedDays[date].every((dose) =>
        ["Taken", "Missed", "Skipped"].includes(
          dose.status
        )
      )
    ).length,

    longestStreak: longestTakenStreak,
  };

  const achievements = achievementDefinitions.map(
    (badge) => {
      const progress = metrics[badge.metric] ?? 0;

      return {
        ...badge,
        progress,
        unlocked: progress >= badge.required,
      };
    }
  );

  return {
    metrics,
    earnedBadges: achievements.filter(
      (badge) => badge.unlocked
    ).length,
    totalBadges: achievements.length,
    achievements,
  };
};
