import DoseRecordModel from "../models/DoseRecordModel.js";
import MedicationModel from "../models/Medications.js";

const getHistoryDays = (frequency) => {
  if (frequency === "Weekly") return 90;

  const match = String(frequency || "").match(
    /^Every (\d+) (days?|weeks?)$/i
  );

  if (match) {
    const interval = Number(match[1]);
    const days = match[2].toLowerCase().startsWith("week")
      ? interval * 7
      : interval;

    return Math.min(3650, Math.max(30, days * 8));
  }

  return 30;
};

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);

  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
};

export const getSmartScheduleRecommendations = async (
  userEmail,
  date
) => {
  const suggestions = [];

  const medications = await MedicationModel.find({
    userEmail,
    isActive: true,
  }).lean();

  for (const medication of medications) {
    if (
      !medication.frequency ||
      medication.frequency === "As needed"
    ) continue;

    if (
      medication.endDate &&
      new Date(medication.endDate)
        .toISOString().slice(0, 10) < date
    ) continue;

    const startDate = new Date(`${date}T00:00:00Z`);

    startDate.setUTCDate(
      startDate.getUTCDate() -
      getHistoryDays(medication.frequency)
    );

    const records = await DoseRecordModel.find({
      userEmail,
      medicationId: medication._id,
      status: "Taken",
      takenAt: { $ne: null },
      scheduledDate: {
        $gte: startDate.toISOString().slice(0, 10),
        $lte: date,
      },
    })
      .select("scheduledDate scheduledTime takenAt")
      .lean();

    const groups = new Map();

    for (const record of records) {
      if (
        !medication.reminderTimes?.includes(
          record.scheduledTime
        )
      ) continue;

      // Scheduled times represent Oman local time.
      const scheduledAt = new Date(
        `${record.scheduledDate}T${record.scheduledTime}:00+04:00`
      ).getTime();

      const recordedAt = new Date(record.takenAt).getTime();

      const delayMinutes =
        (recordedAt - scheduledAt) / 60000;

      if (
        !Number.isFinite(delayMinutes) ||
        recordedAt > Date.now() ||
        delayMinutes < 15 ||
        delayMinutes >= 720
      ) continue;

      if (!groups.has(record.scheduledTime)) {
        groups.set(record.scheduledTime, []);
      }

      groups.get(record.scheduledTime).push(delayMinutes);
    }

    const patterns = [];

    for (const [scheduledTime, delays] of groups) {
      if (delays.length < 5) continue;

      const typicalDelay = median(delays);

      const consistentDelays = delays.filter(
        (delay) => Math.abs(delay - typicalDelay) <= 30
      );

      if (
        consistentDelays.length < 5 ||
        consistentDelays.length / delays.length < 0.7
      ) continue;

      const [hour, minute] =
        scheduledTime.split(":").map(Number);

      const observedMinutes =
        hour * 60 + minute +
        Math.round(median(consistentDelays));

      const normalizedMinutes = observedMinutes % 1440;

      const observedTime =
        `${String(Math.floor(normalizedMinutes / 60))
          .padStart(2, "0")}:` +
        `${String(normalizedMinutes % 60)
          .padStart(2, "0")}`;

      patterns.push({
        scheduledTime,
        observedTime,
        nextDay: observedMinutes >= 1440,
        observations: consistentDelays.length,
      });
    }

    patterns.sort(
      (a, b) => b.observations - a.observations
    );

    // Only one recommendation per medication.
    if (!patterns.length) continue;

    const pattern = patterns[0];

    suggestions.push({
      id: `schedule-review:${medication._id}:${pattern.scheduledTime}`,
      type: "schedule-review",
      source: "behavioral-analysis",

      medicationId: medication._id,
      medicationName: medication.medicationName,
      frequency: medication.frequency,

      scheduledTime: pattern.scheduledTime,
      observedTime: pattern.observedTime,
      nextDay: pattern.nextDay,
      observations: pattern.observations,

      title: "Smart Schedule Recommendation",
      titleAr: "اقتراح ذكي لمراجعة مواعيد الدواء",

      message:
        "We've noticed that you frequently record this dose late. Consider reviewing your medication schedule with your doctor or pharmacist.",

      messageAr:
        "لاحظنا أنك تسجل تناول هذه الجرعة متأخرًا بشكل متكرر. ننصحك بمراجعة مواعيد الدواء مع طبيبك أو الصيدلي.",

      disclaimer:
        "Recorded times may differ from actual medication-taking times. Your medication schedule will not be changed automatically.",

      disclaimerAr:
        "قد يختلف وقت تسجيل الجرعة عن وقت تناولها الفعلي. لن يتم تغيير مواعيد دوائك تلقائيًا.",
    });
  }

  return suggestions;
};