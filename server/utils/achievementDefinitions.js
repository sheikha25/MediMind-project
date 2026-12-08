
export const achievementDefinitions = [
  {
    id: "little_healer",
    name: "Beginner",
    nameAr: "أولى الخطوات",
    description:
      "Take and record your first scheduled medication dose.",
    descriptionAr:
      "تناول وسجّل أول جرعة دواء مجدولة.",
    icon: "sparkles",
    color: "#729ACB",
    required: 1,
    metric: "firstTaken",
  },
  {
    id: "routine_guardian",
    name: "Routine Keeper",
    nameAr: "حارس الروتين",
   description:
  "Successfully complete all scheduled medication doses for one treatment day.",
descriptionAr:
  "أكمل جميع الجرعات المجدولة ليوم علاجي واحد بنجاح.",
    icon: "shield-check",
    color: "#6E9EAE",
    required: 1,
    metric: "completedDays",
  },
  {
    id: "streak_royalty",
    name: "Streak Champion",
    nameAr: "بطل الاستمرارية",
    description:
      "Complete 3 consecutive scheduled medication days with all doses taken.",
    descriptionAr:
  "أكمل ٣ أيام علاجية مجدولة متتالية مع تسجيل جميع الجرعات ك تم تناولها.",
    icon: "flame",
    color: "#8978BB",
    required: 3,
    metric: "longestTakenStreak",
  },
  {
    id: "medication_master",
    name: "Medication Master",
    nameAr: "خبير الالتزام",
    description:
      "Achieve at least 90% adherence across 10 or more evaluated scheduled doses.",
    descriptionAr:
      "حقق التزامًا لا يقل عن ٩٠٪ عبر ١٠ جرعات مجدولة مكتملة التقييم على الأقل.",
    icon: "award",
    color: "#54A596",
    required: 1,
    metric: "adherenceQualified",
  },
  {
    id: "monthly_champion",
    name: "Monthly Champion",
    nameAr: "بطل الشهر",
    description:
      "Achieve at least 90% adherence across 30 scheduled medication days.",
    descriptionAr:
      "حقق التزامًا لا يقل عن ٩٠٪ خلال ٣٠ يومًا علاجيًا مجدولًا.",
    icon: "flag",
    color: "#77A58D",
    required: 1,
    metric: "monthlyQualified",
  },
  {
    id: "dedication_legend",
    name: "Dedication Legend",
    nameAr: "أسطورة الالتزام",
    description:
      "Complete a prescribed medication course with 100% adherence, or achieve 30 fully successful scheduled medication days during ongoing treatment.",
    descriptionAr:
      "أكمل كورس علاج موصوف بالتزام ١٠٠٪، أو حقق ٣٠ يومًا علاجيًا ناجحًا خلال العلاج المستمر.",
    icon: "shield",
    color: "#D5A33D",
    required: 1,
    metric: "courseOrLongTermQualified",
  },
];
