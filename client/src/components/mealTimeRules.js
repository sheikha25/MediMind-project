export const MEAL_TIME_RULES = {
  breakfast: {
    min: "06:00",
    max: "09:00",
    label: "6:00 AM – 9:00 AM",
    labelAr: "6:00 ص – 9:00 ص",
  },

  lunch: {
    min: "12:00",
    max: "14:00",
    label: "12:00 PM – 2:00 PM",
    labelAr: "12:00 م – 2:00 م",
  },

  dinner: {
    min: "18:00",
    max: "20:00",
    label: "6:00 PM – 8:00 PM",
    labelAr: "6:00 م – 8:00 م",
  },
};

export const isWithinMealRange = (meal, time) => {
  const rule = MEAL_TIME_RULES[meal];

  if (!rule || !time) return true;

  return time >= rule.min && time <= rule.max;
};

export const ROUTINE_GAP_RULES = [
  {
    from: "wake",
    to: "breakfast",
    minMinutes: 15,
  },
  {
    from: "breakfast",
    to: "lunch",
    minMinutes: 180,
  },
  {
    from: "lunch",
    to: "dinner",
    minMinutes: 180,
  },
  {
    from: "dinner",
    to: "sleep",
    minMinutes: 120,
  },
];

export const getRoutineGapWarnings = (routine) => {
  const toMinutes = (time) => {
    const [hours, minutes] = time.split(":").map(Number);
    return hours * 60 + minutes;
  };

  const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

  return ROUTINE_GAP_RULES.flatMap((rule) => {
    const start = routine[rule.from];
    const end = routine[rule.to];

    if (!timePattern.test(start) || !timePattern.test(end)) {
      return [];
    }

    let gap = toMinutes(end) - toMinutes(start);

    // Support bedtime after midnight.
    if (rule.to === "sleep" && gap < 0) {
      gap += 1440;
    }

    if (gap <= 0 || gap >= rule.minMinutes) {
      return [];
    }

    return [{ ...rule, actualMinutes: gap }];
  });
};