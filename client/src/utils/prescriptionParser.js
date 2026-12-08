const normalize = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();



const extractDuration = (text) => {
  const value = String(text || "");

  // Recognize:
  // 10 Days
  // *10 Days
  // 10 Davs (OCR mistake)
  // for 7 days
  // Duration: 14 days

  const match = value.match(
    /(?:\b(?:for|duration)\s*:?\s*|\*\s*|\b)(\d{1,3})\s*(days?|davs?)\b/i
  );

  if (!match) return "";

  const days = Number(match[1]);

  if (
    !Number.isInteger(days) ||
    days < 1 ||
    days > 365
  ) {
    return "";
  }

  return `${days} days`;
};



const detectDoseNotation = (text) => {
  const lines = String(text || "").split(/\r?\n/);

  for (const line of lines) {
    // Find notation that looks like 1-1, l-l, 1-1-1, etc.
    const match = line.match(
      /(?:^|[\s:])([0-9lI])\s*[-–]\s*([0-9lI])(?:\s*[-–]\s*([0-9lI]))?(?=\s|$|[.,;])/ 
    );

    if (!match) continue;

    const amounts = match.slice(1, 4)
      .filter((value) => value !== undefined)
      .map((value) =>
        /^[lI]$/.test(value) ? 1 : Number(value)
      );

    return {
      notation: match[0].trim(),
      amounts,
      frequency:
        amounts.length === 2
          ? "Twice daily"
          : "Three times daily",
      needsConfirmation: /[lI]/.test(match[0]),
    };
  }

  return null;
};

const extractFrequency = (text) => {
  const value = String(text || "").toLowerCase();

  const candidates = new Set();

  // Recognize custom hourly, daily and weekly intervals.
  const intervalPattern =
    /\bevery\s+(\d+)\s*(hours?|hrs?|days?|weeks?)\b/gi;

  for (const match of value.matchAll(intervalPattern)) {
    const interval = Number(match[1]);
    const rawUnit = match[2].toLowerCase();

    if (!Number.isSafeInteger(interval) || interval < 1) {
      return "";
    }

    const unit = rawUnit.startsWith("h")
      ? "hour"
      : rawUnit.startsWith("d")
        ? "day"
        : "week";

    // The existing scheduler supports hourly intervals
    // that divide evenly into 24 hours.
    if (unit === "hour" && 24 % interval !== 0) {
      return "";
    }

    candidates.add(
      `Every ${interval} ${unit}${interval === 1 ? "" : "s"}`
    );
  }

  if (/\b(?:three times daily|3 times (?:a |per )?day|tid|tds)\b/.test(value))
    candidates.add("Three times daily");

  if (/\b(?:twice daily|two times daily|2 times (?:a |per )?day|bid|bd)\b/.test(value))
    candidates.add("Twice daily");

  if (/\b(?:once daily|one time daily|1 time (?:a |per )?day|every day|od)\b/.test(value))
    candidates.add("Once daily");

  if (/\b(?:once weekly|every week)\b/.test(value))
    candidates.add("Weekly");

  if (/\b(?:as needed|prn|if necessary|if needed|when necessary)\b/.test(value))
    candidates.add("As needed");

  // Recognize dose notation without counting zero doses.
  const notation = detectDoseNotation(text);

  if (notation && !notation.needsConfirmation) {
    const count = notation.amounts.filter(
      (amount) => amount > 0
    ).length;

    const frequencyMap = {
      1: "Once daily",
      2: "Twice daily",
      3: "Three times daily",
    };

    if (frequencyMap[count]) {
      candidates.add(frequencyMap[count]);
    }
  }

  // Do not guess when instructions conflict.
  return candidates.size === 1
    ? [...candidates][0]
    : "";
};

const extractTiming = (text) => {
  const value = text.toLowerCase();

  if (/\b(?:after meals?|after food|with food completed)\b/.test(value))
    return "After Meal";

  if (/\b(?:before meals?|before food|empty stomach)\b/.test(value))
    return "Before Meal";

  if (/\b(?:with meals?|with food)\b/.test(value))
    return "With Meal";

  if (/\b(?:at bedtime|before sleep)\b/.test(value))
    return "Before Sleep";

  if (/\b(?:on waking|upon waking)\b/.test(value))
    return "At Wake Time";

  return "";
};

const extractDosage = (text) => {
  const match = text.match(
    /\b(?:take|use|apply|instill)\s+(\d+(?:\.\d+)?)\s*(tablets?|capsules?|pills?|drops?|puffs?|patches?|ml|units?)\b/i
  );

  if (!match) {
    return { dosageAmount: "", dosageUnit: "" };
  }

  return {
    dosageAmount: match[1],
    dosageUnit: match[2].toLowerCase(),
  };
};

const extractReminderTimes = (text) => {
  const times = [];
  const regex = /\b([01]?\d|2[0-3]):([0-5]\d)\s*(AM|PM)?\b/gi;

  for (const match of text.matchAll(regex)) {
    let hour = Number(match[1]);
    const minute = match[2];
    const period = match[3]?.toUpperCase();

    if (period === "PM" && hour < 12) hour += 12;
    if (period === "AM" && hour === 12) hour = 0;

    times.push(
      `${String(hour).padStart(2, "0")}:${minute}`
    );
  }

  return [...new Set(times)];
};

const extractStrength = (text) => {
  const match = text.match(
    /\b(\d+(?:\.\d+)?)\s*(mcg|mg|g|ml|iu)\b/i
  );

  return match ? `${match[1]} ${match[2]}` : "";
};

const extractMedicationForm = (text) => {
  const value = text.toLowerCase();

  if (/\b(?:eye drops?|ophthalmic)\b/.test(value))
    return "Eye Drops";
  if (/\b(?:ear drops?|otic)\b/.test(value))
    return "Ear Drops";
  if (/\b(?:capsules?|caps)\b/.test(value))
    return "Capsule";
  if (/\b(?:tablets?|tabs)\b/.test(value))
    return "Tablet";
  if (/\b(?:syrup|oral solution|liquid)\b/.test(value))
    return "Liquid/Syrup";
  if (/\b(?:cream|ointment)\b/.test(value))
    return "Cream/Ointment";
  if (/\b(?:inhaler)\b/.test(value))
    return "Inhaler";
  if (/\b(?:injection|injectable)\b/.test(value))
    return "Injection";
  if (/\b(?:patch)\b/.test(value))
    return "Patch";
  if (/\b(?:suppository)\b/.test(value))
    return "Suppository";

  return "";
};

const parseBlock = (text, medication = null) => {
  const dosage = extractDosage(text);

  return {
    id: `ocr-${Math.random().toString(36).slice(2)}`,
    medicationName: medication?.name || "",
    medicationCatalogId: medication?.id || "",
    matchedMedication: medication,
    strength: extractStrength(text),
    medicationForm: extractMedicationForm(text),
    dosageAmount: dosage.dosageAmount,
    dosageUnit: dosage.dosageUnit,
    frequency: extractFrequency(text),
    timing: extractTiming(text),
    reminderTimes: extractReminderTimes(text),
    duration: extractDuration(text),
    startDate: "",
    endDate: "",
    instructions: text.trim(),
    sourceText: text.trim(),
  };
};

const parsePrescription = (
  ocrText,
  medicationOptions = []
) => {
  const lines = String(ocrText || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (!lines.length) return [];

  // Match medication headings against the Oman catalog.
  const catalog = medicationOptions
    .filter((medication) =>
      normalize(medication.name).length >= 5
    )
    .sort(
      (a, b) =>
        normalize(b.name).length -
        normalize(a.name).length
    );

  const blocks = [];
  let current = null;

  for (const line of lines) {
    const normalizedLine = ` ${normalize(line)} `;

    const medication = catalog.find((item) => {
      const cleanName = normalize(item.name);
      return normalizedLine.includes(` ${cleanName} `);
    });

    if (medication) {
      if (current) blocks.push(current);

      current = {
        medication,
        lines: [line],
      };
    } else if (current) {
      current.lines.push(line);
    }
  }

  if (current) blocks.push(current);

  // If no catalog match is found, still show the OCR text
  // for manual review instead of guessing a medicine.


if (!blocks.length) {
  const fullText = lines.join("\n");

  // Example: Tablet Ibuprofen 400Mg
  const nameMatch = fullText.match(
    /\b(?:Tablet|Capsule)\s+([A-Za-z][A-Za-z-]*(?:\s+[A-Za-z][A-Za-z-]*){0,2}?)\s+\d+(?:\.\d+)?\s*(?:mg|mcg|g)\b/i
  );

  const extracted = parseBlock(fullText);

  const genericName = nameMatch?.[1]?.trim() || "";
  const strength = extracted.strength;

  const normalizeName = (value) =>
    String(value || "")
      .toLowerCase()
      .replace(/\b\d+(?:\.\d+)?\s*(mg|mcg|g)\b/g, "")
      .replace(/[^a-z]/g, "");

  const normalizeStrength = (value) => {
    const match = String(value || "").match(
      /(\d+(?:\.\d+)?)\s*(mg|mcg|g)\b/i
    );

    return match
      ? `${Number(match[1])}${match[2].toLowerCase()}`
      : "";
  };

  const expectedStrength = normalizeStrength(strength);

  const ingredientMatches = medicationOptions.filter(
    (medication) => {
      const ingredients = [
        medication.activeIngredient1,
        medication.activeIngredient2,
      ];

      const matchingIngredient = ingredients.some(
        (ingredient) =>
          normalizeName(ingredient) === normalizeName(genericName) &&
          normalizeStrength(ingredient) === expectedStrength
      );

      const matchingStrength =
        normalizeStrength(medication.strength) ===
        expectedStrength;

      const matchingForm =
        extracted.medicationForm === "Tablet"
          ? /tablet/i.test(medication.form || "")
          : extracted.medicationForm === "Capsule"
            ? /capsule/i.test(medication.form || "")
            : false;

      return (
        genericName &&
        expectedStrength &&
        matchingIngredient &&
        matchingStrength &&
        matchingForm
      );
    }
  );

  // Keep the prescribed generic name.
  // Do not silently replace it with a brand name.
  const verifiedName =
    ingredientMatches.length > 0
      ? `${genericName} ${strength}`
      : genericName;

  return [
    {
      ...extracted,
      medicationName: verifiedName,
      matchedMedication: null,
      medicationCatalogId: "",
    },
  ];
}



  return blocks.map((block) =>
    parseBlock(
      block.lines.join("\n"),
      block.medication
    )
  );
};

export { parsePrescription };