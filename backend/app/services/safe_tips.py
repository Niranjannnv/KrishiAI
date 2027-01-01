"""Keep chemical names and doses out of the AI's tips. No person checks them before the farmer does.

A tip that may be safe but looks like a chemical is dropped too. Losing a good tip is better than
showing a wrong spray.
"""

import logging
import re

from app.services.i18n import get_farmer_strings

logger = logging.getLogger(__name__)

# Names of pesticides: endings that whole families share, then single names and brands.
_NAMES = re.compile(
    r"""
    \w+(?:azoles?|strobin|phos|fos|thrin|cloprid|amiprid|oxam|mycin|cycline|mectin|thion|carb|laxyl|
         dazim|ozeb|maneb|zineb|propineb|diamide|iprole|pyrad|quat|uron|sulfan|sulphan|phosate|chlor|furan|ate-methyl)\b
    |\b(?:maneb|zineb|ziram|thiram|captan|captafol|dinocap|carboxin|carbofuran|phorate|acephate|dimethoate|
         methomyl|carbaryl|fipronil|buprofezin|benomyl|edifenphos|iprodione|cymoxanil|dimethomorph|aldrin|
         vitavax|tridemorph|isoprothiolane|phosphonate|dieldrin|endrin|lindane|ddt|bhc|dichlorvos|dicofol|atrazine|alachlor|paraquat|pendimethalin|
         thiacloprid|cartap|spinosad|fosetyl|validamycin|tricyclazole|methyl\ parathion|formalin|formaldehyde|
         bleach(?:ing\ powder)?|bordeaux|burgundy\ mixture|copper\ (?:oxychloride|hydroxide|sul(?:f|ph)ate)|
         bavistin|dithane|indofil|saaf|blitox|kocide|ridomil|amistar|nativo|contaf|kavach|confidor|actara|
         roundup|furadan|ekalux|rogor|nuvan|coragen)\b
    |\b2\s*,\s*4\s*-?\s*d\b
    |സെബ്|ഡാസിം|അസോൾ|സോൾ|സ്ട്രോബിൻ|ഫോസ്(?!ഫ)|ത്രിൻ|ക്ലോപ്രിഡ്|മൈസിൻ|സൈക്ലിൻ|തയോൺ|ഫ്യൂറാൻ|ഫോറേറ്റ്|
     ഗ്ലൈഫോസേറ്റ്|ബോർഡോ|ഓക്സിക്ലോറൈഡ്|ഫോർമാലിൻ|ബ്ലീച്ചിംഗ്|ബ്ലീച്ചിങ്|തുരിശ്
    """,
    re.IGNORECASE | re.VERBOSE,
)

# An amount to mix or spread. A plain "50% of the leaf" or "20 cm" is fine.
_DOSE = re.compile(
    r"""
    \d\s*(?:ml|mg|g|gm|gms|grams?|cc|ppm)\b
    |\d\s*(?:മില്ലി|ഗ്രാം|മി\.?\s*ലി)
    |\d\s*%\s*(?:wp|wg|wdg|ec|sc|sl|sp|gr|solution|spray|mixture|concentration)\b
    |\bper\s+(?:lit(?:re|er)|hectare|acre)\b|/\s*(?:l|lit(?:re|er)|ha|acre)\b
    """,
    re.IGNORECASE | re.VERBOSE,
)

_KINDS = re.compile(
    r"\w*(?:fungi|insecti|pesti|herbi|weedi|bacteri|miti|acari|nemati|rodenti)cid\w*|\bchemicals?\b|\bantibiotics?\b"
    r"|\bcopper\b|\bsul(?:f|ph)ur\b|നാശിനി|രാസ|ആന്റിബയോട്ടിക്|കോപ്പർ|സൾഫർ|ഗന്ധക",
    re.IGNORECASE,
)

# Putting something on a plant is only fine with one of these materials. A new product can have any
# name, so a list of bad names alone would always miss some.
_PUT_ON = re.compile(
    r"\b(?:spray|us(?:e|ing)\b|appl(?:y|ied|ication)|add\b|mix|pour|drench|inject|dust\b|spread|treat|dip\b|soak|paint|swab)"
    r"|സ്പ്രേ|തളിക്ക|തളിയ്ക്ക|ഉപയോഗിക്ക|പ്രയോഗിക്ക|പുരട്ട|ചേർക്ക|ഒഴിക്ക|നൽകുക|ഇടുക|കുത്തിവ",
    re.IGNORECASE,
)
_SAFE_MATERIAL = re.compile(
    r"\b(?:neem|water|soap\w*|garlic|buttermilk|pseudomonas|trichoderma|compost|manure|mulch\w*|cow\s?dung|ash|straw|"
    r"fertili[sz]ers?|nitrogen|potash|potassium\ (?:and|or|rich)|lime|vermicompost|biochar|husk|coir|traps?|varieties|"
    r"variety|tools?|knife|shears|stakes?|nets?|spacing|drainage|seedlings?|suckers?|gloves)\b"
    r"|വേപ്പ|വെള്ളം|സോപ്പ്|വെളുത്തുള്ളി|മോര്|സ്യൂഡോമോണ|ട്രൈക്കോഡെർമ|കമ്പോസ്റ്റ|ചാണക|വളം|വളങ്ങ|പുതയ|ചാരം|കുമ്മായ|കെണി|"
    r"ഇനങ്ങൾ|ഉപകരണ|അകലം|അകലവും|വെളിച്ച",
    re.IGNORECASE,
)

# Old Malayalam typing writes these end letters in two parts
_CHILLU = {"ന്\u200d": "ൻ", "ര്\u200d": "ർ", "ല്\u200d": "ൽ", "ള്\u200d": "ൾ", "ണ്\u200d": "ൺ"}


def _plain(text: str) -> str:
    for old, new in _CHILLU.items():
        text = text.replace(old, new)
    return text.replace("\u200c", "").replace("\u200d", "")


def _is_safe(tip: str) -> bool:
    tip = _plain(tip)
    if _NAMES.search(tip) or _DOSE.search(tip) or _KINDS.search(tip):
        return False
    return not _PUT_ON.search(tip) or bool(_SAFE_MATERIAL.search(tip))


def safe_tips(tips: list[str], lang: str) -> list[str]:
    """Only the tips without a chemical or a dose. If none is left, two simple steps of our own."""
    kept = [tip for tip in tips if _is_safe(tip)]
    if len(kept) < len(tips):
        logger.warning("Dropped %d AI tips that named a chemical or a dose", len(tips) - len(kept))
    return kept if kept or not tips else list(get_farmer_strings(lang)["simple_steps"])


def safe_reason(reason: str) -> str:
    """The reason without sentences that name a pesticide or a dose. A lack of copper is a fair reason."""
    sentences = re.split(r"(?<=[.!?।])\s+", reason)
    return " ".join(s for s in sentences if not (_NAMES.search(_plain(s)) or _DOSE.search(_plain(s))))
