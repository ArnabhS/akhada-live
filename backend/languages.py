"""Languages, with the Sarvam code and Bulbul voice for each.

Checked against docs.sarvam.ai on 2026-12-25. Odia is `od-IN` on every endpoint used here.
"""

import unicodedata
from typing import Literal, NamedTuple, get_args


class Language(NamedTuple):
    name: str
    speaker: str  # the commentator
    pitch: float = 0.0


LanguageCode = Literal[
    "hi-IN", "bn-IN", "ta-IN", "te-IN", "mr-IN", "gu-IN", "kn-IN", "ml-IN", "pa-IN", "od-IN", "en-IN"
]


class Voice(NamedTuple):
    """How Bulbul says a line."""

    speaker: str
    pitch: float = 0.0  # -0.5 to 0.5. Lower is deeper.
    pace: float = 1.0
    temperature: float = 0.6  # Bulbul's own default. Lower is steadier.
    loudness: float = 1.0


# The coach is one man in every language: a deep, steady voice, lowered a little to about 90 Hz,
# where most of the commentators are at 115 to 280. He speaks slower and more evenly than they do.
DRONA = Voice("mahesh_hi_documentary", pitch=-0.3, pace=0.92, temperature=0.4)

LANGUAGES: dict[str, Language] = {
    "hi-IN": Language("Hindi", "ratan_hi_sports"),
    "bn-IN": Language("Bengali", "arnab_bn_conversation"),
    "ta-IN": Language("Tamil", "aravind_ta_ads", pitch=0.3),
    "te-IN": Language("Telugu", "kavitha_te_conversation"),
    "mr-IN": Language("Marathi", "nilesh_mr_conversation"),
    "gu-IN": Language("Gujarati", "bhavik_gu_conversation"),
    "kn-IN": Language("Kannada", "chetan_kn_conversation"),
    "ml-IN": Language("Malayalam", "midhun_ml_companion"),
    "pa-IN": Language("Punjabi", "anand_pa_conversation"),
    "od-IN": Language("Odia", "manas_or_customer"),
    "en-IN": Language("English", "ashwin_en_sports_energetic"),
}

LOUD = 1.6  # Bulbul takes 0.1 to 2.5


def calling(language: str, loud: bool = False) -> Voice:
    """The commentator's voice, louder when the player is on a run."""
    _, speaker, pitch = LANGUAGES[language]
    return Voice(speaker, pitch=pitch, loudness=LOUD if loud else 1.0)


assert set(LANGUAGES) == set(get_args(LanguageCode))

# As Unicode names them. Hindi and Marathi share one.
SCRIPTS: dict[str, str] = {
    "hi-IN": "DEVANAGARI", "mr-IN": "DEVANAGARI", "bn-IN": "BENGALI", "ta-IN": "TAMIL", "te-IN": "TELUGU", "gu-IN": "GUJARATI",
    "kn-IN": "KANNADA", "ml-IN": "MALAYALAM", "pa-IN": "GURMUKHI", "od-IN": "ORIYA", "en-IN": "LATIN",
}
assert set(SCRIPTS) == set(LANGUAGES)


def scripts_in(text: str) -> set[str]:
    return {unicodedata.name(letter, "?").split()[0] for letter in text if letter.isalpha()}


def written_in(text: str, language: str) -> bool:
    """Whether the text uses the language's own script. English words may be mixed in, but no third script."""
    own = SCRIPTS[language]
    return own in (used := scripts_in(text)) and used <= {own, "LATIN"}
