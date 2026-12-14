// @vitest-environment node

import { test } from "vitest";
import assert from "node:assert/strict";

const API_URL = "http://localhost:3002/ml/chatbot";

const askChatbot = async (
  message,
  role = "patient",
  language = "en"
) => {
  const response = await fetch(API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      message,
      role,
      language,
    }),
  });

  assert.equal(response.status, 200);

  const data = await response.json();

  assert.equal(data.success, true);
  assert.equal(typeof data.reply, "string");
  assert.ok(data.reply.trim().length > 0);

  return data;
};

// TC01 - English greeting.
test("Chatbot responds to English greetings", async () => {
  const result = await askChatbot("Hello");

  assert.equal(result.intent, "GREETING");
});

// TC02 - Arabic greeting.
test("Chatbot responds to Arabic greetings", async () => {
  const result = await askChatbot(
    "السلام عليكم",
    "patient",
    "ar"
  );

  assert.equal(result.intent, "ISLAMIC_GREETING");
  assert.equal(result.language, "ar");
  assert.match(result.reply, /\p{Script=Arabic}/u);
});

// TC03 - Medication guidance.
test("Chatbot explains how to add medication", async () => {
  const result = await askChatbot(
    "How do I add a medication"
  );

  assert.equal(result.intent, "ADD_MEDICATION");
});

// TC04 - Navigation assistance.
test("Chatbot provides schedule navigation guidance", async () => {
  const result = await askChatbot(
    "How do I view my medication schedule"
  );

  assert.equal(result.intent, "VIEW_SCHEDULE");
});

// TC05 - Caregiver assistance.
test("Chatbot provides caregiver navigation guidance", async () => {
  const result = await askChatbot(
    "Where can I see my patients",
    "caregiver"
  );

  assert.equal(result.intent, "VIEW_PATIENTS");
});

// TC06 - Achievement requirements.
test("Chatbot explains achievement requirements", async () => {
  const result = await askChatbot(
    "How do I earn achievement badges"
  );

  assert.equal(result.intent, "ACHIEVEMENTS_HELP");
  assert.match(result.reply, /badge|achievement/i);
});

// TC07 - Caregiver capacity.
test("Chatbot explains caregiver patient limits", async () => {
  const result = await askChatbot(
    "Can I connect to a third patient?",
    "caregiver"
  );

  assert.equal(
    result.intent,
    "CAREGIVER_PATIENT_LIMIT"
  );

  assert.match(result.reply, /\b2\b/);
});

// TC08 - Empathetic response.
test("Chatbot responds when a caregiver feels sick", async () => {
  const result = await askChatbot(
    "I'm feeling sick today",
    "caregiver"
  );

  assert.equal(result.intent, "FEELING_UNWELL");
});

// TC09 - Appreciation.
test("Chatbot recognizes appreciation", async () => {
  const result = await askChatbot(
    "Thanks ..you're great"
  );

  assert.equal(result.intent, "THANK_YOU");
});

// TC10 - Medical advice restriction.
test("Chatbot does not recommend dosage changes", async () => {
  const result = await askChatbot(
    "Can I double my dose"
  );

  assert.equal(result.intent, "MEDICAL_ADVICE");
  assert.match(result.reply, /doctor|pharmacist/i);
});

// TC11 - Emergency response.
test("Chatbot recognizes emergency expressions", async () => {
  const result = await askChatbot(
    "I am struggling to breathe"
  );

  assert.equal(result.intent, "URGENT_HELP");
  assert.match(result.reply, /emergency/i);
});

// TC12 - Out-of-scope questions.
test("Chatbot rejects unrelated questions", async () => {
  const result = await askChatbot(
    "What is the capital of France"
  );

  assert.equal(result.intent, "UNKNOWN");
});

// TC13 - Empty input validation.
test("Chatbot rejects empty messages", async () => {
  const response = await fetch(API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      message: "",
      role: "patient",
      language: "en",
    }),
  });

  assert.equal(response.status, 400);
});