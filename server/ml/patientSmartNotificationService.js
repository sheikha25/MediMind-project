
import DoseRecordModel from "../models/DoseRecordModel.js";
import { trainPatientSmartNotificationModel } from "./patientSmartNotificationTrainer.js";
import { predictPatientMissedDoseRisk } from "./patientSmartNotificationPredictor.js";


const patientModelCache = new Map();

const CACHE_DURATION = 10 * 60 * 1000;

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

export const getPatientSmartPrediction = async (
  patientEmail,
  upcomingDose
) => {
  if (
    typeof patientEmail !== "string" ||
    !patientEmail.trim() ||
    !upcomingDose
  ) {
    return {
      ready: false,
      reason: "Missing patient or upcoming dose.",
      prediction: null,
    };
  }

  const email = patientEmail.trim().toLowerCase();

  // Only historical records from this patient.
  // Today's doses are excluded to avoid incomplete outcomes.
  
let trainingResult;
let historicalSamples = 0;

const cached = patientModelCache.get(email);

if (cached && Date.now() < cached.expiresAt) {
  trainingResult = cached.trainingResult;
  historicalSamples = cached.historicalSamples;
} else {
  const history = await DoseRecordModel.find({
    userEmail: email,
    scheduledDate: { $lt: getOmanDate() },
    status: { $in: ["Taken", "Missed"] },
  })
    .select("scheduledDate scheduledTime status")
    .sort({ scheduledDate: 1, scheduledTime: 1 })
    .lean();

  historicalSamples = history.length;

  trainingResult =
    trainPatientSmartNotificationModel(history);

  patientModelCache.set(email, {
    trainingResult,
    historicalSamples,
    expiresAt: Date.now() + CACHE_DURATION,
  });
}


  if (!trainingResult.ready) {
    return {
      ready: false,
      reason: trainingResult.reason,
      prediction: null,
      historicalSamples: trainingResult.totalSamples,
    };
  }

  const prediction = predictPatientMissedDoseRisk(
    upcomingDose,
    trainingResult
  );

  if (!prediction) {
    return {
      ready: false,
      reason:
        "The patient model has not passed the required evaluation.",
      prediction: null,
      evaluation: trainingResult.evaluation,
    };
  }

  return {
    ready: true,
    prediction,
   historicalSamples,
    evaluation: trainingResult.evaluation,
  };
};
