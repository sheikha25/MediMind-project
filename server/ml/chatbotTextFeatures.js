
/**
 * MediMind — Bilingual Chatbot Text Features
 *
 * Supports Arabic and English normalization,
 * tokenization, bigrams, TF-IDF and L2 normalization.
 *
 * Written without external machine-learning libraries.
 */

export const normalizeText = (text = "") => {
  return String(text)
    .normalize("NFKC")
    .toLowerCase()

    // Remove Arabic diacritics.
    .replace(/[\u064B-\u065F\u0670]/g, "")

    // Remove Arabic elongation.
    .replace(/\u0640/g, "")

    // Normalize Arabic Alef variations.
    .replace(/[أإآٱ]/g, "ا")

    // Normalize Alef Maqsura.
    .replace(/ى/g, "ي")

    // Convert Arabic numbers to English numbers.
    .replace(/[٠-٩]/g, (digit) =>
      String("٠١٢٣٤٥٦٧٨٩".indexOf(digit))
    )

    // Convert Eastern Arabic numbers.
    .replace(/[۰-۹]/g, (digit) =>
      String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit))
    )

    // Preserve letters and numbers in both languages.
    .replace(/[^\p{L}\p{N}]+/gu, " ")

    .replace(/\s+/g, " ")
    .trim();
};


// Convert normalized text into words and bigrams.
export const tokenize = (text = "") => {
  const words = normalizeText(text)
    .split(/\s+/)
    .filter(Boolean);

  const bigrams = [];

  for (let i = 0; i < words.length - 1; i++) {
    bigrams.push(
      `${words[i]}_${words[i + 1]}`
    );
  }

  return [...words, ...bigrams];
};


// Build vocabulary and IDF values.
export const fitTfIdf = (texts = []) => {
  if (!texts.length) {
    throw new Error("Training texts are required.");
  }

  const documents = texts.map(tokenize);

  const vocabulary = [
    ...new Set(documents.flat()),
  ].sort();

  const documentFrequency = Object.create(null);

  documents.forEach((tokens) => {
    const uniqueWords = new Set(tokens);

    uniqueWords.forEach((word) => {
      documentFrequency[word] =
        (documentFrequency[word] || 0) + 1;
    });
  });

  const totalDocuments = documents.length;

  const idf = vocabulary.map((word) =>
    Math.log(
      (totalDocuments + 1) /
      ((documentFrequency[word] || 0) + 1)
    ) + 1
  );

  return {
    vocabulary,
    idf,
  };
};


// Convert text into a TF-IDF vector.
export const transformTfIdf = (text, fitted) => {
  const tokens = tokenize(text);

  const counts = Object.create(null);

  tokens.forEach((word) => {
    counts[word] = (counts[word] || 0) + 1;
  });

  const totalWords = tokens.length || 1;

  const vector = fitted.vocabulary.map(
    (word, index) => {
      const tf = (counts[word] || 0) / totalWords;

      return tf * fitted.idf[index];
    }
  );

  // L2 normalization.
  const magnitude = Math.sqrt(
    vector.reduce(
      (sum, value) => sum + value * value,
      0
    )
  );

  if (magnitude === 0) {
    return vector;
  }

  return vector.map(
    (value) => value / magnitude
  );
};


// Transform multiple training examples.
export const transformMany = (texts, fitted) =>
  texts.map((text) =>
    transformTfIdf(text, fitted)
  );
