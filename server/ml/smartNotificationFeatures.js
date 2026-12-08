
/**
 * MediMind — Smart Notification ML Features
 *
 * Converts historical dose records into
 * numerical features for machine learning.
 *
 * No external ML library required.
 */



export const extractUpcomingDoseFeatures = (dose) => {
  if (!dose) return null;

  // Reuse the existing feature extractor.
  // The temporary status is only used in memory
  // and never changes a saved dose record.
  const sample = extractDoseFeatures({
    ...dose,
    status: "Taken",
  });

  return sample?.features || null;
};
// Convert one historical dose into training data.
export const extractDoseFeatures = (dose) => {
  if (!dose) return null;

  // Train only on doses with known outcomes.
  // Upcoming and Skipped are excluded.
  if (!["Taken", "Missed"].includes(dose.status)) {
    return null;
  }

  const dateText = String(dose.scheduledDate || "");
  const timeText = String(dose.scheduledTime || "");

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(dateText) ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(timeText)
  ) {
    return null;
  }

  // UTC is used only for consistent calendar calculations.
  // scheduledDate and scheduledTime represent Oman local time.
  const date = new Date(`${dateText}T00:00:00Z`);

  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== dateText
  ) {
    return null;
  }

  const [hour, minute] = timeText.split(":").map(Number);

  const minutesOfDay = hour * 60 + minute;
  const dayOfWeek = date.getUTCDay();

  // Cyclical encoding:
  // 23:59 and 00:00 should be close to each other.
  const timeAngle =
    (2 * Math.PI * minutesOfDay) / 1440;

  const dayAngle =
    (2 * Math.PI * dayOfWeek) / 7;

  const features = [
    Math.sin(timeAngle),
    Math.cos(timeAngle),
    Math.sin(dayAngle),
    Math.cos(dayAngle),
  ];

  // 1 = Missed, 0 = Taken
  const label = dose.status === "Missed" ? 1 : 0;

  return {
    features,
    label,
  };
};

// Prepare all historical records.
export const prepareDoseTrainingData = (records = []) => {
  const samples = records
    .map(extractDoseFeatures)
    .filter(Boolean);

  return {
    features: samples.map((sample) => sample.features),
    labels: samples.map((sample) => sample.label),

    totalSamples: samples.length,
    missedSamples: samples.filter(
      (sample) => sample.label === 1
    ).length,
    takenSamples: samples.filter(
      (sample) => sample.label === 0
    ).length,
  };
};
