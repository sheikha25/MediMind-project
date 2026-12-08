import DoseRecordModel from "../models/DoseRecordModel.js";
import CaregiverLinkModel from "../models/CaregiverLinks.js";

const daysBefore = (date, days) => {
  const result = new Date(`${date}T00:00:00Z`);
  result.setUTCDate(result.getUTCDate() - days);
  return result.toISOString().slice(0, 10);
};

export const getSmartBehaviorNotifications = async (
  userEmail,
  date
) => {
  const records = await DoseRecordModel.find({
    userEmail,
    scheduledDate: {
      $gte: daysBefore(date, 6),
      $lt: date,
    },
    status: { $in: ["Taken", "Missed"] },
  })
.select(
  "scheduledDate scheduledTime status medicationId medicationName"
)
    .lean();

  const threeDaysAgo = daysBefore(date, 3);

  const recentPeriod = records.filter(
    (record) => record.scheduledDate >= threeDaysAgo
  );

  const previousPeriod = records.filter(
    (record) => record.scheduledDate < threeDaysAgo
  );

  const missedCount = recentPeriod.filter(
    (record) => record.status === "Missed"
  ).length;

  // Analyze missed doses for each medication
const medicationPatterns = new Map();

for (const record of recentPeriod) {
  if (record.status !== "Missed") continue;

  if (!record.medicationId || !record.medicationName) {
    continue;
  }

  const key = String(record.medicationId);

  if (!medicationPatterns.has(key)) {
    medicationPatterns.set(key, {
      medicationId: record.medicationId,
      medicationName: record.medicationName,
      missedCount: 0,
      times: {},
    });
  }

  const medication = medicationPatterns.get(key);

  medication.missedCount += 1;

  if (record.scheduledTime) {
    medication.times[record.scheduledTime] =
      (medication.times[record.scheduledTime] || 0) + 1;
  }
}

const rankedMedications = [
  ...medicationPatterns.values(),
].sort((a, b) => b.missedCount - a.missedCount);

const mostMissedMedication =
  rankedMedications[0] || null;

const mostMissedTimeEntry = mostMissedMedication
  ? Object.entries(mostMissedMedication.times)
      .sort((a, b) => b[1] - a[1])[0]
  : null;

const mostMissedTime =
  mostMissedTimeEntry &&
  mostMissedTimeEntry[1] >= 2
    ? mostMissedTimeEntry[0]
    : null;

    const formatTime = (time, arabic = false) => {
  if (!time) return "";

  const [hour, minute] = time.split(":").map(Number);

  const period = arabic
    ? (hour >= 12 ? "م" : "ص")
    : (hour >= 12 ? "PM" : "AM");

  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${period}`;
};

const patternMessage = mostMissedMedication
  ? `Over the past 3 days, you missed ${mostMissedMedication.missedCount} scheduled dose(s) of ${mostMissedMedication.medicationName}.`
  : `Over the past 3 days, you missed ${missedCount} scheduled dose(s).`;

const patternMessageAr = mostMissedMedication
  ? `خلال الأيام الثلاثة الماضية، فاتتك جرعات من دواء ${mostMissedMedication.medicationName}، وعددها ${mostMissedMedication.missedCount}.`
  : `خلال الأيام الثلاثة الماضية، بلغ عدد جرعاتك الفائتة ${missedCount}.`;

const timeMessage = mostMissedTime
  ? ` You missed ${mostMissedTimeEntry[1]} of these doses at ${formatTime(mostMissedTime)}.`
  : "";

const timeMessageAr = mostMissedTime
  ? ` وقد فاتتك ${mostMissedTimeEntry[1]} من هذه الجرعات في الساعة ${formatTime(mostMissedTime, true)}.`
  : "";

  const adherenceRate = (items) => {
    if (!items.length) return 0;

    return items.filter(
      (record) => record.status === "Taken"
    ).length / items.length;
  };

  const previousAdherence = Math.round(
  adherenceRate(previousPeriod) * 100
);

const recentAdherence = Math.round(
  adherenceRate(recentPeriod) * 100
);

  const improved =
    recentPeriod.length >= 5 &&
    previousPeriod.length >= 5 &&
    adherenceRate(recentPeriod) -
      adherenceRate(previousPeriod) >= 0.15;

  // Caregiver support
  if (missedCount >= 3 && !improved) {
    const caregiver = await CaregiverLinkModel.exists({
      patientEmail: userEmail,
      status: "Accepted",
    });

    if (caregiver) {
      return [{
        id: "caregiver-support",
        type: "caregiver-support",
        source: "rule-based",

       title: "We've noticed a pattern",
titleAr: "لاحظنا نمطًا في جرعاتك الفائتة",

message:
  patternMessage +
  timeMessage +
  " Consider discussing any difficulties with your caregiver.",

messageAr:
  patternMessageAr +
  timeMessageAr +
  " يمكنك مناقشة الصعوبات التي تواجهها مع مقدم الرعاية.",
        cooldownDays: 3,
      }];
    }
  }

  // Positive reinforcement
  if (improved) {
    return [{
      id: "positive-reinforcement",
      type: "positive-reinforcement",
      source: "rule-based",

      title: "Look how far you've come!",
titleAr: "انظر إلى مدى تقدمك!",

message:
  "Your recorded medication adherence has improved over the last 3 days. Keep up the good work!",

messageAr:
  "تحسن التزامك المسجل بتناول الأدوية خلال الأيام الثلاثة الماضية. استمر في تقدمك!",

previousAdherence,
recentAdherence,
      cooldownDays: 3,
    }];
  }

  // Encouragement
  if (missedCount >= 2) {
    return [{
      id: "encouragement",
      type: "encouragement",
      source: "rule-based",

      title: "Every small step counts",
      titleAr: "كل خطوة صغيرة تصنع فرقًا",

     message:
  patternMessage +
  timeMessage +
  " Let's focus on your next scheduled dose.",

messageAr:
  patternMessageAr +
  timeMessageAr +
  " لنركز على جرعتك المجدولة القادمة.",
      cooldownDays: 2,
    }];
  }

  return [];
};