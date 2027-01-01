"""The AI's tips must never name a chemical or a dose: no person checks them."""

import json

import pytest

from app.db import get_db, init_db
from app.services.safe_tips import safe_reason, safe_tips
from tests.test_security_and_safety import ai_says, bearer, client, send_photo  # noqa: F401

SAFE = [
    "Remove sick leaves and burn them away from the field.",
    "Improve drainage and avoid excess nitrogen fertilizer.",
    "Add compost or cow dung, and keep 20 cm between plants.",
    "If more than 50% of a leaf is sick, cut it off.",
    "Spray neem oil in the evening.",
    "Spray water early in the morning.",
    "Use phosphorus-rich organic manure.",
    "രോഗം ബാധിച്ച ഇലകൾ നീക്കം ചെയ്ത് നശിപ്പിക്കുക.",
    "വയലിൽ വെള്ളം കെട്ടിനിൽക്കാതെ നോക്കുക.",
    "വേപ്പെണ്ണ തളിക്കുക.",
    "ഫോസ്ഫറസ് അടങ്ങിയ ജൈവവളം നൽകുക.",
]
UNSAFE = [
    "Spray Mancozeb 75% WP at 2 g per litre.",
    "Use hexaconazole if it spreads.",
    "Mix chlorpyrifos into the soil.",
    "Use azoxystrobin or carbendazim.",
    "Apply a suitable fungicide.",
    "Apply 1% Bordeaux mixture.",
    "Use copper oxychloride on the crown.",
    "Apply 20 g Pseudomonas per litre of water.",
    "Mix neem oil with imidacloprid.",
    "Pour 2,4-D on the weeds.",
    "Spray Brandnewol every week.",
    "Spray neem oil at 5ml/L.",
    "മാങ്കോസെബ് ഉപയോഗിക്കുക.",
    "ഹെക്സാകോണസോൾ ഉപയോഗിക്കുക.",
    "കുമിൾനാശിനി ഉപയോഗിക്കുക.",
    "ബോർഡോ മിശ്രിതം പുരട്ടുക.",
    "ഒരു ലിറ്റർ വെള്ളത്തിൽ 2 ഗ്രാം ചേർക്കുക.",
    "പുതിയമരുന്ന് തളിക്കുക.",
    "Treat seeds with Brandnewol.",
    "Apply Brandnewol to the stem.",
    "ഹെക്സാകോണസോള്\u200d ഉപയോഗിക്കുക.",
]


@pytest.mark.parametrize("tip", SAFE)
def test_simple_care_stays(tip):
    assert safe_tips([tip], "en") == [tip]


@pytest.mark.parametrize("tip", UNSAFE)
def test_chemicals_and_doses_go(tip):
    assert safe_tips([tip, SAFE[0]], "en") == [SAFE[0]]


def test_every_chemical_in_our_own_tables_is_caught():
    init_db()
    with get_db() as conn:
        names = [r["chemical_name"] for r in conn.execute("SELECT chemical_name FROM banned_pesticides").fetchall()]
        names += [r["active_ingredient"] for r in conn.execute("SELECT active_ingredient FROM medicines").fetchall()]
    assert names
    assert [n for n in names if safe_tips([f"Use {n} now.", SAFE[0]], "en") != [SAFE[0]]] == []


@pytest.mark.parametrize("lang", ["en", "ml"])
def test_simple_steps_replace_tips_that_were_all_unsafe(lang):
    steps = safe_tips(["Use a fungicide."], lang)
    assert len(steps) == 2
    assert safe_tips(steps, lang) == steps
    assert safe_tips([], lang) == []


def test_only_the_unsafe_sentence_leaves_the_reason():
    assert safe_reason("A fungus grows on wet leaves. Mancozeb stops it.") == "A fungus grows on wet leaves."
    assert safe_reason("The plant lacks copper.") == "The plant lacks copper."


def test_farmer_never_sees_a_chemical_from_the_ai_in_new_or_old_checks(ai_says):  # noqa: F811
    ai_says()
    check_id = send_photo().json()["id"]
    with get_db() as conn:
        conn.execute(
            "UPDATE photo_checks SET remedies_json = ?, reason = ? WHERE id = ?",
            (json.dumps(["Spray Mancozeb 2 g/L.", SAFE[0]]), "Wet weather. Use mancozeb.", check_id),
        )
    mine = client.get("/api/checks/mine", headers=bearer("demo-farmer")).json()
    row = next(c for c in mine if c["id"] == check_id)
    assert row["remedies"] == [SAFE[0]]
    assert row["reason"] == "Wet weather."
