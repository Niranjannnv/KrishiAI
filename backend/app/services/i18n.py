"""Fixed, human-checked English and Malayalam strings for the farmer UI (AI never translates doses)."""

FARMER_TEXT = {
    "en": {
        "disclaimer": "This advice is automatic. Show it to your Krishi Bhavan before you buy or spray.",
        "blur_error": "The photo is too blurry. Please take a clearer photo in good daylight.",
        "likely": "{problem} (likely)",
        "likely_msg": "This is the AI's answer from your photo. It can be wrong. Start with the simple steps. If the plant is not better in a few days, take a new photo.",
        "likely_healthy_msg": "The AI sees no problem in this photo. It can be wrong, so look at the plant again in a few days.",
        "unclear": "Not clear from this photo",
        "unclear_msg": "The AI could not tell the problem. Please take a new photo of one sick leaf, close up and in daylight.",
        "simple_steps": [
            "Remove the worst leaves and keep them away from the field.",
            "Do not let water stand around the roots, and give the plants space and light.",
        ],
        "ask_krishi_bhavan": "Please ask your Krishi Bhavan for the exact treatment.",
        "healthy_msg": "Your plant looks healthy. No medicine is needed.",
    },
    "ml": {
        "disclaimer": "ഈ നിർദ്ദേശം സ്വയം തയ്യാറാക്കിയതാണ്. മരുന്ന് വാങ്ങുന്നതിനോ തളിക്കുന്നതിനോ മുമ്പ് കൃഷിഭവനിൽ കാണിക്കുക.",
        "blur_error": "ഫോട്ടോ വ്യക്തമല്ല. നല്ല വെളിച്ചത്തിൽ വ്യക്തമായ ഒരു ഫോട്ടോ എടുക്കുക.",
        "likely": "{problem} (സാധ്യത)",
        "likely_msg": "നിങ്ങളുടെ ഫോട്ടോ നോക്കി AI നൽകിയ ഉത്തരമാണിത്. ഇത് തെറ്റാകാം. ആദ്യം ലളിതമായ കാര്യങ്ങൾ ചെയ്യുക. കുറച്ച് ദിവസത്തിനുള്ളിൽ ചെടി മെച്ചപ്പെട്ടില്ലെങ്കിൽ പുതിയ ഫോട്ടോ എടുക്കുക.",
        "likely_healthy_msg": "ഈ ഫോട്ടോയിൽ AI ഒരു പ്രശ്നവും കാണുന്നില്ല. ഇത് തെറ്റാകാം, അതിനാൽ കുറച്ച് ദിവസം കഴിഞ്ഞ് ചെടി വീണ്ടും നോക്കുക.",
        "unclear": "ഈ ഫോട്ടോയിൽ നിന്ന് വ്യക്തമല്ല",
        "unclear_msg": "പ്രശ്നം എന്താണെന്ന് AI-ക്ക് മനസ്സിലായില്ല. രോഗമുള്ള ഒരു ഇലയുടെ പുതിയ ഫോട്ടോ പകൽ വെളിച്ചത്തിൽ അടുത്തുനിന്ന് എടുക്കുക.",
        "simple_steps": [
            "കൂടുതൽ കേടുവന്ന ഇലകൾ നീക്കി വയലിൽ നിന്ന് അകലെ മാറ്റുക.",
            "ചുവട്ടിൽ വെള്ളം കെട്ടിനിൽക്കാൻ അനുവദിക്കരുത്. ചെടികൾക്ക് അകലവും വെളിച്ചവും നൽകുക.",
        ],
        "ask_krishi_bhavan": "കൃത്യമായ ചികിത്സയ്ക്കായി ദയവായി നിങ്ങളുടെ കൃഷിഭവനുമായി ബന്ധപ്പെടുക.",
        "healthy_msg": "നിങ്ങളുടെ ചെടി ആരോഗ്യമുള്ളതായി കാണപ്പെടുന്നു. മരുന്ന് ആവശ്യമില്ല.",
    },
}

CROP_LABELS_ML = {
    "rice": "നെല്ല് (Rice)",
    "banana": "വാഴ (Banana)",
    "coconut": "തെങ്ങ് (Coconut)",
}

DISEASE_LABELS_ML = {
    "Healthy": "ആരോഗ്യമുള്ളത് (Healthy)",
    "Blast": "കുലവാട്ടം (Blast)",
    "Bacterial Leaf Blight": "ബാക്ടീരിയൽ ഇലകരിച്ചിൽ (Bacterial Leaf Blight)",
    "Brown Spot": "തവിട്ടുപുള്ളി രോഗം (Brown Spot)",
    "Tungro": "ടുങ്ഗ്രോ വൈറസ് (Tungro)",
    "Sigatoka Leaf Spot": "സിഗറ്റോക്ക ഇലപ്പുള്ളി (Sigatoka Leaf Spot)",
    "Panama Wilt": "പനാമ വാട്ടം (Panama Wilt)",
    "Cordana Leaf Spot": "കോർഡാന ഇലപ്പുള്ളി (Cordana Leaf Spot)",
    "Bud Rot": "കൂമ്പുചീയൽ (Bud Rot)",
    "Leaf Blight": "ഇലകരിച്ചിൽ (Leaf Blight)",
    "Root Wilt": "വേരുചീയൽ / കാറ്റുവീഴ്ച (Root Wilt)",
    "Stem Bleeding": "തടിയിൽ നിന്നുള്ള സ്രവം (Stem Bleeding)",
}


def get_farmer_strings(lang: str) -> dict:
    return FARMER_TEXT.get(lang, FARMER_TEXT["en"])
