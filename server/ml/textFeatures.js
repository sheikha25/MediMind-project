
/**
 * MediMind — Text Feature Extraction
 *
 * Converts prescription sentences into numeric vectors.
 * Implements tokenization, vocabulary building,
 * Term Frequency (TF), and Inverse Document Frequency (IDF).
 *
 * Written without an external machine-learning library.
 */

// Convert text into normalized words.



export const tokenize = (text = "") => {
  const words = String(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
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




// Build a vocabulary and IDF values using
// TRAINING documents only.
export const fitTfIdf = (texts = []) => {
  if (!texts.length) {
    throw new Error("Training texts are required.");
  }

  const documents = texts.map(tokenize);

  const vocabulary = [
    ...new Set(documents.flat()),
  ].sort();

  const documentFrequency = {};

  // Count how many documents contain each word.
  documents.forEach((tokens) => {
    const uniqueWords = new Set(tokens);

    uniqueWords.forEach((word) => {
      documentFrequency[word] =
        (documentFrequency[word] || 0) + 1;
    });
  });

  const totalDocuments = documents.length;

  // Smoothed IDF avoids division by zero.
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

// Transform text into a TF-IDF numeric vector
// using the fitted training vocabulary.
export const transformTfIdf = (text, fitted) => {
  const tokens = tokenize(text);

  const counts = {};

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

  // L2 normalization keeps vectors comparable.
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

// Convert multiple texts using the same vocabulary.
export const transformMany = (texts, fitted) =>
  texts.map((text) =>
    transformTfIdf(text, fitted)
  );
