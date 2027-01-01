// Sample data for the demo page. Nothing here talks to the server or to an AI.
// It follows the same rules as the real app: see backend/app/routers/checks.py and officer.py.

const RICE_ANSWERS = [
  "Healthy", "Blast", "Bacterial Leaf Blight", "Brown Spot", "Tungro", "Not on our list", "Photo not clear",
];

const BLAST_ADVICE = {
  reason: "The leaf has spindle-shaped spots with pale centres and brown edges. Damp weather helps them spread.",
  remedies: [
    "Remove badly affected leaves and keep them away from the field.",
    "Avoid adding extra nitrogen fertilizer for now.",
    "Keep enough space between plants so the leaves dry faster.",
  ],
};

export const SAMPLES = [
  {
    id: "brown-spot",
    title: "Leaf with dark spots",
    image: "/demo/brown-spot.jpg",
    suggestion: "Blast",
    expertLabel: "Brown Spot",
    ...BLAST_ADVICE,
  },
  {
    id: "blast",
    title: "Leaf with long spots",
    image: "/demo/blast.jpg",
    suggestion: "Blast",
    expertLabel: "Blast",
    ...BLAST_ADVICE,
  },
  {
    id: "healthy",
    title: "Green plants",
    image: "/demo/healthy.jpg",
    suggestion: "Healthy",
    expertLabel: "Healthy",
    reason: "The leaves are evenly green, with no visible spots.",
    remedies: ["Keep up regular watering.", "Look at the leaves once a week for early spots."],
  },
];

export function createCheck(sample) {
  return {
    id: `demo-${sample.id}`,
    crop: "Rice (Paddy)",
    district: "Alappuzha",
    image_url: sample.image,
    status: "pending_officer",
    problem: `${sample.suggestion} (not confirmed yet)`,
    gemini_pred: sample.suggestion,
    choices: RICE_ANSWERS,
    reason: sample.reason,
    remedies: sample.remedies,
    treatment: {
      type: "pending_officer",
      message:
        "We have sent your photo to an Agriculture Officer for a closer look. You will see the answer here once reviewed.",
    },
    weather_advice: "Rain is expected in your area (70% chance). Wait before you spray.",
    safety_note: "This is a sample from the KrishiAI demo, not advice for a real farm.",
    created_at: new Date().toISOString(),
  };
}

export function answerCheck(check, answer) {
  const sameAsAi = answer === check.gemini_pred;
  return {
    ...check,
    status: "officer_resolved",
    problem: answer,
    // The AI's advice was written for its own guess, so a different answer removes it
    reason: sameAsAi ? check.reason : "",
    remedies: sameAsAi ? check.remedies : [],
    treatment:
      answer === "Healthy"
        ? { type: "healthy", message: "Your plant looks healthy. No medicine is needed." }
        : { type: "ai_remedy", message: "Please ask your Krishi Bhavan for the exact treatment." },
  };
}

export function explain(sample, answer) {
  if (answer !== sample.expertLabel) {
    return `The experts who made this photo set labelled this leaf ${sample.expertLabel}. In the real app, the farmer sees the officer's answer.`;
  }
  if (answer !== sample.suggestion) {
    return `The AI was wrong here. It suggested ${sample.suggestion}. Your answer replaced it, and the AI's advice was removed because it was for a different problem.`;
  }
  return "You agreed with the AI, so the farmer now sees a confirmed answer.";
}
