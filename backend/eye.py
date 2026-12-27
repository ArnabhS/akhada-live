"""What Drona says about the way a set went. The phone measures and decides (frontend/src/tracking/eye.ts).

The words are written by hand, never by a model: it has named the wrong direction in form tips before. They are the
`eye_…` texts of frontend/src/i18n, and a test there checks that the two are the same.
"""

import json
from pathlib import Path
from typing import Literal

EyeLine = Literal["smaller", "slower", "uneven", "fading", "left", "right", "knees", "rushing"]

EYE: dict[str, dict[str, str]] = json.loads((Path(__file__).parent / "eye.json").read_text(encoding="utf-8"))
assert all(set(texts) == set(EyeLine.__args__) for texts in EYE.values())
