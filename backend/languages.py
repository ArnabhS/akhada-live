"""Languages, with the Sarvam code and Bulbul voice for each.

Checked against docs.sarvam.ai on 2026-12-25. Odia is `od-IN` on every endpoint used here.
"""

from typing import Literal, NamedTuple, get_args


class Language(NamedTuple):
    name: str
    speaker: str


LanguageCode = Literal[
    "hi-IN", "bn-IN", "ta-IN", "te-IN", "mr-IN", "gu-IN", "kn-IN", "ml-IN", "pa-IN", "od-IN", "en-IN"
]

LANGUAGES: dict[str, Language] = {
    "hi-IN": Language("Hindi", "ratan_hi_sports"),
    "bn-IN": Language("Bengali", "arnab_bn_conversation"),
    "ta-IN": Language("Tamil", "aravind_ta_ads"),
    "te-IN": Language("Telugu", "kavitha_te_conversation"),
    "mr-IN": Language("Marathi", "nilesh_mr_conversation"),
    "gu-IN": Language("Gujarati", "bhavik_gu_conversation"),
    "kn-IN": Language("Kannada", "chetan_kn_conversation"),
    "ml-IN": Language("Malayalam", "midhun_ml_companion"),
    "pa-IN": Language("Punjabi", "anand_pa_conversation"),
    "od-IN": Language("Odia", "manas_or_customer"),
    "en-IN": Language("English", "ashwin_en_sports_energetic"),
}

assert set(LANGUAGES) == set(get_args(LanguageCode))
