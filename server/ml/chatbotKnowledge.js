import {
  achievementDefinitions,
} from "../utils/achievementDefinitions.js";

// Retrieve badge requirements from the actual system.
const badgeRequirements = (language) =>
  achievementDefinitions
    .map((badge, index) => {
      const name =
        language === "ar"
          ? badge.nameAr
          : badge.name;

      const description =
        language === "ar"
          ? badge.descriptionAr
          : badge.description;

      return `${index + 1}. ${name}: ${description}`;
    })
    .join("\n\n");

export const systemKnowledgeAnswers = {

  ACHIEVEMENTS_HELP: {
    roles: ["patient"],

    en: `You can earn six achievement badges in MediMind! 💙

${badgeRequirements("en")}

Open Achievements from the navigation bar and select any badge to view its requirements and your progress.

Always follow your prescribed medication schedule. Never take extra medication to earn a badge.`,

    ar: `يمكنك الحصول على ست شارات إنجاز في ميدي مايند! 💙

${badgeRequirements("ar")}

افتح صفحة الإنجازات من شريط التنقل واضغط على أي شارة لعرض شروط الحصول عليها وتقدمك.

التزم بجدول العلاج الموصوف ولا تتناول جرعات إضافية للحصول على شارة.`,
  },

  ACHIEVEMENTS_SETTINGS: {
    roles: ["patient"],

    en: "Joining the Achievement Journey is optional. You can enable or disable it from Settings. Your medication reminders and dose tracking will continue normally.",

    ar: "المشاركة في رحلة الإنجازات اختيارية. يمكنك تفعيلها أو إيقافها من الإعدادات، وستستمر تذكيرات الأدوية وتسجيل الجرعات بشكل طبيعي.",
  },

  MEMORY_TRICKS: {
    roles: ["patient"],

    en: "Open Achievements and select Memory Tricks to explore tips that may help you remember your medication routine.",

    ar: "افتح صفحة الإنجازات واضغط على حيل للتذكر للاطلاع على نصائح تساعدك على تذكر روتين أدويتك.",
  },

  SNOOZE_HELP: {
    roles: ["patient"],

    en: "You can snooze an eligible medication reminder for 5 minutes, up to two times. Snoozing cannot extend beyond the 15-minute missed-dose deadline.",

    ar: "يمكنك تأجيل تذكير الجرعة المؤهلة لمدة خمس دقائق، وبحد أقصى مرتين، دون تجاوز مهلة الجرعة الفائتة البالغة 15 دقيقة.",
  },

  DELETE_MEDICATION_HELP: {
    roles: ["patient"],

    en: "Open Medications and deactivate the medication before deleting its record. Previously recorded medication history is retained. Deactivating a medication in MediMind does not mean you should stop your prescribed treatment. Consult your healthcare professional first.",

    ar: "افتح صفحة الأدوية وأوقف تفعيل سجل الدواء قبل حذفه. يتم الاحتفاظ بسجل الجرعات السابقة. إيقاف تفعيل الدواء في النظام لا يعني إيقاف العلاج الموصوف، لذا استشر المختص الصحي أولًا.",
  },

  CAREGIVER_PERMISSION_HELP: {
    roles: ["patient", "caregiver"],

    en: "An accepted caregiver can monitor their linked patient's medication information. Medication management requires additional permission from the patient.",

    ar: "يمكن لمقدم الرعاية المرتبط بالمريض متابعة معلومات أدويته. وتتطلب إدارة الأدوية إذنًا إضافيًا من المريض.",
  },

  PATIENT_CAREGIVER_LIMIT: {
    roles: ["patient", "caregiver"],

    en: "A patient can have only one active caregiver at a time.",

    ar: "يمكن للمريض الارتباط بمقدم رعاية نشط واحد فقط في الوقت نفسه.",
  },

  SMART_SCHEDULE_HELP: {
    roles: ["patient", "caregiver"],

    en: "MediMind may identify patterns in recorded medication times and display a schedule recommendation. It never automatically changes prescribed medication times. Consult your doctor or pharmacist before changing your schedule.",

    ar: "قد يتعرف ميدي مايند على الأنماط في أوقات تسجيل الجرعات ويعرض توصية بشأن الجدول. لا يغير النظام مواعيد الأدوية الموصوفة تلقائيًا. استشر الطبيب أو الصيدلي قبل تغيير مواعيد العلاج.",
  },

  ANALYTICS_HELP: {
    roles: ["patient"],

    en: "Open Analytics from the navigation bar. You can view your adherence trend, daily medication pattern, dose status distribution and missed-dose patterns.",

    ar: "افتح التحليلات من شريط التنقل لعرض اتجاه الالتزام والنمط اليومي وحالات الجرعات وأنماط الجرعات الفائتة.",
  },

  THEME_HELP: {
    roles: ["patient", "caregiver"],

    en: "Open Settings to change your appearance preference between light and dark mode.",

    ar: "افتح الإعدادات لتغيير مظهر النظام بين الوضع الفاتح والداكن.",
  },

};