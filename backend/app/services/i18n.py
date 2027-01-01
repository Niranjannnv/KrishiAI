"""Fixed, human-checked English and Malayalam strings for the farmer UI (AI never translates doses)."""

FARMER_TEXT = {
    "en": {
        "disclaimer": "This advice is automatic. Show it to your Krishi Bhavan before you buy or spray.",
        "blur_error": "The photo is too blurry. Please take a clearer photo in good daylight.",
        "pending_officer": "We have sent your photo to an Agriculture Officer for a closer look. You will see the answer here once reviewed.",
        "not_confirmed": "{problem} (not confirmed yet)",
        "ask_krishi_bhavan": "Please ask your Krishi Bhavan for the exact treatment.",
        "healthy_msg": "Your plant looks healthy. No medicine is needed.",
    },
    "ml": {
        "disclaimer": "ഈ നിർദ്ദേശം സ്വയം തയ്യാറാക്കിയതാണ്. മരുന്ന് വാങ്ങുന്നതിനോ തളിക്കുന്നതിനോ മുമ്പ് കൃഷിഭവനിൽ കാണിക്കുക.",
        "blur_error": "ഫോട്ടോ വ്യക്തമല്ല. നല്ല വെളിച്ചത്തിൽ വ്യക്തമായ ഒരു ഫോട്ടോ എടുക്കുക.",
        "pending_officer": "നിങ്ങളുടെ ഫോട്ടോ കൃഷി ഓഫീസറുടെ പരിശോധനയ്ക്കായി അയച്ചിട്ടുണ്ട്. പരിശോധിച്ച ശേഷം മറുപടി ഇവിടെ കാണാം.",
        "not_confirmed": "{problem} (ഇതുവരെ സ്ഥിരീകരിച്ചിട്ടില്ല)",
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
