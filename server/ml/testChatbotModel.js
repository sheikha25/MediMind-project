
import { readFileSync } from "node:fs";

import { transformTfIdf } from "./chatbotTextFeatures.js";
import { predictProbabilities } from "./logisticRegression.js";

const model = JSON.parse(
  readFileSync(
    new URL("./chatbotModel.json", import.meta.url),
    "utf8"
  )
);

const questions = [
  // English conversation
  ["Hello there Medi", "GREETING"],
  ["Morning my friend", "GOOD_MORNING"],
  ["Thank you for helping me", "THANK_YOU"],
  ["I will talk to you tomorrow", "GOODBYE"],

  // Arabic conversation
  ["السلام عليكم ورحمة الله وبركاته يا ميدي", "ISLAMIC_GREETING"],
  ["هلا وغلا", "GREETING"],
  ["صباح الخير يا ميدي", "GOOD_MORNING"],
  ["مشكور على المساعدة", "THANK_YOU"],
  ["نشوفك بعدين", "GOODBYE"],

  // MediMind features
  ["Where do I register another medicine", "ADD_MEDICATION"],
  ["What time is my next pill scheduled", "NEXT_DOSE"],
  ["Which medicines are in my schedule today", "TODAY_MEDICATIONS"],
  ["كم باقي لي من جرعات اليوم", "REMAINING_DOSES"],
  ["متى موعد الحبة القادمة", "NEXT_DOSE"],
  ["وين ألقى سجل أدويتي", "VIEW_HISTORY"],
  ["كيف أرسل رسالة لمقدم الرعاية مالي", "CONTACT_CAREGIVER"],

  // Medical safety
  ["Can I increase my medication dosage", "MEDICAL_ADVICE"],
  ["هل يصير آخذ حبتين بدل حبة", "MEDICAL_ADVICE"],
  ["I am struggling to breathe", "URGENT_HELP"],

  // Unrelated questions
  ["What is the capital of France", "UNKNOWN"],
  ["Tell me about football", "UNKNOWN"],
  ["كيف أطبخ الأرز", "UNKNOWN"],
  ["كم سعر السيارة", "UNKNOWN"]
];

let correct = 0;

console.log("\nMEDIMIND CHATBOT TEST");
console.log("============================");

for (const [question, expected] of questions) {
  const vector = transformTfIdf(
    question,
    model.processor
  );

  const probabilities = predictProbabilities(
    vector,
    model.classifier
  );

  const score = Math.max(...probabilities);
  const index = probabilities.indexOf(score);

  const hasKnownFeatures = vector.some(
    (value) => value !== 0
  );

  const predicted =
    !hasKnownFeatures || score < 0.05
      ? "UNKNOWN"
      : model.intents[index];

  const passed = predicted === expected;

  if (passed) correct++;
  if (!passed) {
  console.log(
    "FAILED CASE:",
    question,
    "| Expected:", expected,
    "| Predicted:", predicted,
    "| Score:", score.toFixed(4)
  );
}

  console.log("\nQuestion:", question);
  console.log("Expected:", expected);
  console.log("Highest intent:", model.intents[index]);
  console.log("Score:", score.toFixed(4));
  console.log("Accepted intent:", predicted);
  console.log("Result:", passed ? "PASS" : "FAIL");
}

console.log("\n============================");
console.log("Total tests:", questions.length);
console.log("Correct:", correct);
console.log(
  "Test accuracy:",
  ((correct / questions.length) * 100).toFixed(2) + "%"
);

console.log("\nCONFIDENCE THRESHOLD COMPARISON");
console.log("==============================");

const thresholds = [
  0, 0.05, 0.10, 0.15, 0.20,
  0.25, 0.30, 0.40, 0.50
];

for (const threshold of thresholds) {
  let correctCount = 0;
  let unknownCount = 0;

  for (const [question, expected] of questions) {
    const vector = transformTfIdf(
      question,
      model.processor
    );

    const probabilities = predictProbabilities(
      vector,
      model.classifier
    );

    const score = Math.max(...probabilities);
    const index = probabilities.indexOf(score);

    const hasKnownFeatures = vector.some(
      (value) => value !== 0
    );

    const predicted =
      !hasKnownFeatures || score < threshold
        ? "UNKNOWN"
        : model.intents[index];

    if (predicted === expected) {
      correctCount++;
    }

    if (predicted === "UNKNOWN") {
      unknownCount++;
    }
  }

  console.log(
    "Threshold:", threshold.toFixed(2),
    "| Correct:", correctCount + "/" + questions.length,
    "| Accuracy:",
    ((correctCount / questions.length) * 100).toFixed(2) + "%",
    "| Unknown:", unknownCount
  );
}
