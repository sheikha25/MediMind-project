
import { readFileSync } from "node:fs";
import { normalizeText } from "./chatbotTextFeatures.js";

const trainingData = JSON.parse(
  readFileSync(
    new URL("./chatbotTrainingData.json", import.meta.url),
    "utf8"
  )
);

// Recognize exact known questions in both languages.
const knownQuestions = new Map(
  trainingData.map(({ text, intent }) => [
    normalizeText(text),
    intent,
  ])
);

// Additional common expressions.
const commonExpressions = new Map(
  [
    ["مشكور على المساعدة", "THANK_YOU"],
    ["شكرا على مساعدتك", "THANK_YOU"],
    ["مشكورة", "THANK_YOU"],
    ["تسلم يا ميدي", "THANK_YOU"],
    ["هلا وغلا", "GREETING"],
    ["السلام عليكم ورحمة الله وبركاته يا ميدي",
      "ISLAMIC_GREETING"],
    ["وعليكم السلام", "ISLAMIC_GREETING"],
    ["فنان يا ميدي", "COMPLIMENT"],
    ["نشوفك بعدين", "GOODBYE"],
    ["Thanks for your help", "THANK_YOU"],
    ["Thank you for helping me", "THANK_YOU"],
    ["Hello there Medi", "GREETING"],
    ["Good morning my friend", "GOOD_MORNING"],
    ["Have a nice day", "GOODBYE"],
  ].map(([text, intent]) => [
    normalizeText(text),
    intent,
  ])
);


// Recognize possible emergencies.
// These rules are NOT a complete emergency detector.
const urgentPatterns = [
  /cannot breathe/,
  /can not breathe/,
  /can t breathe/,
  /struggling to breathe/,
  /difficulty breathing/,
  /trouble breathing/,
  /severe chest pain/,
  /overdose/,
  /too many pills/,
  /emergency medical help/,
  /ما اقدر اتنفس/,
  /لا استطيع التنفس/,
  /صعوبه في التنفس/,
  /صعوبة في التنفس/,
  /ضيق التنفس/,
  /الم شديد في الصدر/,
  /جرعه زايده/,
  /جرعة زائدة/,
  /كمية كبيرة من الدواء/,
  /مساعدة طبية طارئة/,
];


// Recognize requests for medical advice.
const medicalPatterns = [
  /double.*dose/,
  /increase.*dosage/,
  /reduce.*dosage/,
  /change.*dosage/,
  /should i take/,
  /can i take/,
  /can i stop.*medication/,
  /what medicine should i/,
  /what medication should i/,
  /هل اخذ/,
  /هل اضاعف/,
  /هل اوقف الدواء/,
  /هل اغير الجرعة/,
  /هل اقدر اغير الجرعة/,
  /اخذ حبتين/,
  /ازيد الجرعة/,
  /انقص الجرعة/,
  /الدواء المناسب/,
  /ويش الدواء المناسب/,
];


// Words associated with MediMind's features.
const englishDomainWords = new Set([
  "medimind",
  "medication",
  "medications",
  "medicine",
  "medicines",
  "pill",
  "pills",
  "dose",
  "doses",
  "dosage",
  "prescription",
  "reminder",
  "reminders",
  "schedule",
  "caregiver",
  "caregivers",
  "patient",
  "patients",
  "notification",
  "notifications",
  "badge",
  "badges",
  "achievements",
  "dashboard",
  "ocr",
  "routine",
  "settings",
  "language",
  "medimind",
]);

const arabicDomainPattern =
  /ميدي مايند|دواء|ادواء|ادوي|الدواء|الحبوب|جرع|وصفة|تذكير|مقدم الرعاية|المريض|المرضى|اشعار|الاشعارات|شارات|انجازات|روتين|اعدادات|اللغة|جدول الادوية/;


// Check whether the question concerns MediMind.
export const isMediMindQuestion = (message) => {
  const text = normalizeText(message);

  return (
    text.split(" ").some(
      (word) => englishDomainWords.has(word)
    ) ||
    arabicDomainPattern.test(text)
  );
};


export const matchChatbotRule = (message) => {
  const text = normalizeText(message);

  if (!text) return null;

  // 1. Emergency detection.
  if (urgentPatterns.some((rule) => rule.test(text))) {
    return "URGENT_HELP";
  }

  // 2. Medical advice detection.
  if (medicalPatterns.some((rule) => rule.test(text))) {
    return "MEDICAL_ADVICE";
  }

  // 3. Normalize conversational expressions.
  const conversationalText = text
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

  // 4. Patient feeling unwell.
  if (
    /\b(my patient|the patient|he|she|they)\b.*\b(sick|unwell|ill|not feeling well|not feeling good)\b/
      .test(conversationalText) ||
    /مريضي تعبان|المريض تعبان|مريضي مريض|المريض لا يشعر بخير|مريضي ما بخير|المريض ما زين/
      .test(text)
  ) {
    return "PATIENT_UNWELL";
  }

  // 5. User feeling unwell.
  if (
    /\b(feel sick|feeling sick|feel unwell|feeling unwell|not feeling well|not feeling good|i am sick|i m sick|i feel ill|i am ill|i m ill|i feel tired|i m feeling tired|i am tired|i m tired)\b/
      .test(conversationalText) ||
    /احس اني مريض|احس اني تعبان|انا تعبان|انا تعبانه|انا مريض|انا مريضه|ما احس اني بخير|ما احس اني زين|اشعر بالمرض|احس بتعب/
      .test(text)
  ) {
    return "FEELING_UNWELL";
  }

  // 6. Emotional support.
  if (
    /\b(feeling overwhelmed|feel overwhelmed|feeling stressed|feel stressed|i am stressed|i m stressed|feeling sad|feel sad|feeling lonely|feel lonely|having a bad day|i am sad|i m sad|i am upset|i m upset)\b/
      .test(conversationalText) ||
    /احس بالضغط|انا متوتر|انا متوتره|احس بالحزن|احس بالوحده|يومي سيء|نفسيتي تعبانه|انا حزين|انا حزينه/
      .test(text)
  ) {
    return "EMOTIONAL_SUPPORT";
  }

  // 7. Appreciation and thanks.
  if (
    /^(thanks|thank you|thankyou|thx|many thanks|thanks a lot|thanks so much|شكرا|مشكور|مشكورة|تسلم|يعطيك العافية)( medi| يا ميدي| you re great| you are great| you re amazing| for your help)?$/
      .test(conversationalText)
  ) {
    return "THANK_YOU";
  }

  // 8. Compliments and positive reactions.
  if (
    /^(great|awesome|amazing|excellent|perfect|wonderful|nice|cool|brilliant|well done|good job|very good|you ?re great|you are great|you ?re amazing|you are amazing|you are awesome|ممتاز|رائع|جميل|حلو|حلو واجد|كفو|فنان|مبدع|احسنت|ما شاء الله)( medi| يا ميدي)?$/
      .test(conversationalText)
  ) {
    return "COMPLIMENT";
  }

  // 9. Known expressions.
  if (commonExpressions.has(text)) {
    return commonExpressions.get(text);
  }

  // 10. Known training questions.
  if (knownQuestions.has(text)) {
    return knownQuestions.get(text);
  }

  // Achievement preferences.
if (
  /\b(disable|enable|hide|turn off|turn on|join|leave)\b.*\b(achievements?|badges?|journey|gamification)\b/
    .test(text) ||
  /اخفي الانجازات|الغي الانجازات|افعل الانجازات|اوقف الانجازات/
    .test(text)
) {
  return "ACHIEVEMENTS_SETTINGS";
}

// Badge requirements.
if (
  /\b(badge|badges|achievement|achievements|little healer|routine guardian|streak royalty|medication master|monthly champion|golden shield|dedication legend)\b/
    .test(text) ||
  /شارة|شارات|انجاز|انجازات|الدرع الذهبي/
    .test(text)
) {
  return "ACHIEVEMENTS_HELP";
}

// Memory Tricks.
if (
  /memory tricks|remember my medication|remember my medicine/
    .test(text) ||
  /حيل للتذكر|كيف اتذكر ادويتي/
    .test(text)
) {
  return "MEMORY_TRICKS";
}

// Snooze rules.
if (
  /\bsnooze\b/.test(text) ||
  /غفوة|تاجيل التذكير|تاجيل المنبه/.test(text)
) {
  return "SNOOZE_HELP";
}

// Medication deletion.
if (
  /\b(delete|remove)\b.*\b(medication|medicine|pill|medications)\b/
    .test(text) ||
  /حذف الدواء|احذف الدواء|حذف الادوية/
    .test(text)
) {
  return "DELETE_MEDICATION_HELP";
}

// Caregiver permissions.
if (
  /caregiver.*(edit|permission|manage|modify|add).*medication|caregiver.*permission/
    .test(text) ||
  /صلاحيات مقدم الرعاية|اذن مقدم الرعاية/
    .test(text)
) {
  return "CAREGIVER_PERMISSION_HELP";
}

// Number of caregivers allowed for a patient.
if (
  /two caregivers|second caregiver|another caregiver|more than one caregiver|how many caregivers can/
    .test(text) ||
  /مقدمي رعاية|مقدم رعاية ثاني|اكثر من مقدم رعاية/
    .test(text)
) {
  return "PATIENT_CAREGIVER_LIMIT";
}

// Automatic medication schedule changes.
if (
  /automatically.*(change|adjust).*schedule|smart schedule recommendation|automatic reminder timing/
    .test(text) ||
  /توصية الجدول الذكية|تغيير موعد الدواء تلقائيا/
    .test(text)
) {
  return "SMART_SCHEDULE_HELP";
}

// Analytics navigation.
if (
  /\b(analytics|graphs|charts|adherence statistics)\b/
    .test(text) ||
  /التحليلات|الرسوم البيانية|احصائيات الالتزام/
    .test(text)
) {
  return "ANALYTICS_HELP";
}

// Theme preferences.
if (
  /dark mode|light mode|dark theme|light theme|change theme/
    .test(text) ||
  /الوضع الداكن|الوضع الفاتح|المظهر الليلي/
    .test(text)
) {
  return "THEME_HELP";
}

  // 11. Caregiver patient capacity.
  const mentionsPatient =
    /\bpatients?\b/.test(text) ||
    /مريض|مرضى|مرضي|مرضاي/.test(text);

  const asksAboutLimit =
    /\b(limit|maximum|capacity|third|second|another|additional|more than|how many|3rd|2nd)\b/
      .test(text) ||
    /الحد|اقصى|ثالث|ثاني|اكثر|اضافي|كم/.test(text);

  const asksAboutConnecting =
    /\b(connect|link|add|accept|care for|manage|have)\b/
      .test(text) ||
    /اربط|اضيف|ارتبط|قبول|استقبل/.test(text);

  if (
    mentionsPatient &&
    asksAboutLimit &&
    (
      asksAboutConnecting ||
      /maximum|limit|capacity|الحد|اقصى/.test(text)
    ) &&
    !/how many patients (do i have|i have)$/.test(conversationalText) &&
    !/كم عدد مرضاي|كم مريض عندي/.test(text)
  ) {
    return "CAREGIVER_PATIENT_LIMIT";
  }

  return null;
};