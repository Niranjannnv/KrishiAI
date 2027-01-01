/** Every word, link and picture title on the page. Edit them here. */
export const content = {
  brand: "KrishiAI",
  // The accent stays in the pixel font. It must be part of one line.
  headline: ["Protect your", "crops with", "instant AI care"],
  accent: "AI care",
  subtext: "Snap a photo of any crop leaf, and get the problem, reason, and safe remedies.",
  button: "Get Started",
  login: "Sign in",
  links: [
    { text: "How It Works", href: "#how-it-works" },
    { text: "Crops", href: "#crops" },
    { text: "About & Plan", href: "#about-plan" },
    { text: "Questions", href: "#questions" },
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
  scan: {
    title: ["One photo.", "Three answers."],
    note: "An example. This rice leaf has blast.",
    answers: [
      { question: "What is the problem?", text: "Rice blast (likely)" },
      { question: "Why did it happen?", text: "A fungus. It spreads when leaves stay wet for long." },
      { question: "What can I do first?", text: "Remove the badly damaged leaves and keep them away from the field." },
    ],
  },
  crops: {
    title: "From paddy to papaya.",
    text: "Take a clear photo of one leaf. The AI names the crop first, and asks for a new photo if it is not sure.",
    // Files are in public/home. Tall is 3:4, the others are 4:3.
    photos: [
      { file: "rice", name: "Rice", tall: true },
      { file: "coconut", name: "Coconut", tall: false },
      { file: "banana", name: "Banana", tall: true },
      { file: "tea", name: "Tea", tall: false },
      { file: "jackfruit", name: "Jackfruit", tall: true },
      { file: "chilli", name: "Chilli", tall: false },
      { file: "tomato", name: "Tomato", tall: true },
      { file: "mango", name: "Mango", tall: false },
      { file: "papaya", name: "Papaya", tall: true },
    ],
  },
  promise:
    "Simple steps come first. If an AI tip names a chemical or a dose, we hide it. A medicine appears only after an expert has checked it against the official list.",
  weather: {
    title: "Know before you spray.",
    text: "Rain washes spray away, and wind carries it off. KrishiAI reads the forecast for your place and tells you when to wait.",
  },
  languages: {
    title: "Your answer, in your language.",
    text: "Change between English and Malayalam at any time. Your reports change with it.",
    cards: [
      {
        lang: "en",
        name: "English",
        lines: [
          ["Problem", "Rice blast (likely)"],
          ["Reason", "A fungus. It spreads when leaves stay wet for long."],
          ["First step", "Remove the badly damaged leaves."],
        ],
      },
      {
        lang: "ml",
        name: "മലയാളം",
        lines: [
          ["പ്രശ്നം", "നെല്ലിലെ ബ്ലാസ്റ്റ് രോഗം (സാധ്യത)"],
          ["കാരണം", "ഒരു കുമിൾ രോഗം. ഇലകൾ ഏറെനേരം നനഞ്ഞിരുന്നാൽ ഇത് പടരും."],
          ["ആദ്യ പടി", "കൂടുതൽ കേടായ ഇലകൾ നീക്കം ചെയ്യുക."],
        ],
      },
    ],
  },
  questions: {
    title: "Good questions.",
    list: [
      ["Which crops can I check?", "Any crop leaf. One clear photo of one leaf works best. If the AI is not sure which crop it is, it asks you for a clearer photo."],
      ["Is the answer always right?", "No. The AI can be wrong. Start with the simple steps, and take a new photo if the plant is not better in a few days. Show the report to your Krishi Bhavan before you buy or spray anything."],
      ["Why do you ask for my location?", "To match your district and its weather. Without it, we cannot tell you if rain or wind is coming."],
      ["Do I need to install an app?", "No. KrishiAI opens in the browser on your phone or laptop."],
      ["Can I keep my reports?", "Yes. Your past checks stay in your account, and you can save each one as a PDF or an image."],
      ["Can I delete my checks?", "Yes. Press Delete my data on your page, and your past checks are removed."],
    ],
  },
  ending: {
    title: "Start with one leaf.",
    text: "Sign in, take a photo, and read your answer.",
  },
  about: {
    title: "Safe, transparent plant health guidance built for Kerala.",
    text: [
      "KrishiAI bridges modern vision AI and responsible agricultural practices. Farmers get immediate answers in plain English or Malayalam, while chemical recommendations remain strictly gated by official CIB&RC lists and Kerala/India pesticide bans.",
      "Snap a photo of any crop leaf, lock your GPS district, and get the exact crop name, problem, reason, safe remedies, 30-day weather precautions, and downloadable PDF or PNG reports.",
    ],
    points: [
      "GPS-matched District & Weather",
      "Live Camera & Photo Upload",
      "PDF & PNG Crop Reports",
      "Farmer-owned Data Deletion",
    ],
  },
  // One title for each of public/cards/01.webp to 24.webp. Phones show the first 12.
  cards: [
    "Leaf scan",
    "Green coconuts",
    "Rice blast",
    "Rice terraces",
    "Green tomato",
    "Coconut palms",
    "Chillies",
    "Brown spot",
    "Tea hills",
    "Jackfruit",
    "On the farm",
    "Rice seedlings",
    "Banana flower",
    "Paddy field",
    "Ginger",
    "Healthy rice",
    "Papaya flower",
    "Golden paddy",
    "Ripe tomato",
    "Banana leaf",
    "Mangoes",
    "Green fields",
    "Banana farm",
    "Ripening rice",
  ],
};
