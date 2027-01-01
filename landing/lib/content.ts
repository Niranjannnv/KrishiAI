/** Every word, link and picture title on the page. Edit them here. */
const APP = "https://krishi-ai-gold.vercel.app";

export const content = {
  brand: "KrishiAI",
  // The accent word stays in the pixel font. It must be part of one line.
  headline: ["Protect your", "crops with", "instant AI care"],
  accent: "AI",
  subtext: "Snap a photo of any crop leaf, and get the problem, reason, and safe remedies.",
  button: { text: "Get Started", href: APP },
  login: { text: "Sign in", href: APP },
  links: [
    { text: "How It Works", href: "#how-it-works" },
    { text: "About & Plan", href: `${APP}/#about-plan` },
    { text: "GitHub", href: "https://github.com/Niranjannnv/KrishiAI" },
  ],
  second: "See how it works",
  // The middle step comes in first, in yellow
  steps: [
    { title: "Scan a leaf", text: "Take a live photo or upload one from your phone." },
    { title: "AI checks it", text: "The AI looks at your photo and names the likely problem." },
    { title: "Get your answer", text: "See the reason and simple steps to try first." },
    { title: "Plan for weather", text: "Rain and wind advice before you spray." },
    { title: "Keep the report", text: "Save every check as a PDF or an image." },
  ],
  // One title for each of public/cards/01.jpg to 12.jpg
  cards: [
    "Leaf scan",
    "Coconut palms",
    "Rice blast",
    "Healthy rice",
    "Paddy field",
    "Brown spot",
    "Banana leaf",
    "Young paddy",
    "Field path",
    "Rice leaf",
    "On the farm",
    "Close look",
  ],
};
