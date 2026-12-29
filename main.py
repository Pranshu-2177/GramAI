import json
import re
from pathlib import Path
from typing import Literal

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

root = Path(__file__).parent
schemes = json.loads((root / "schemes.json").read_text(encoding="utf-8"))
app = FastAPI(title="GramAI")
menus = {
    "en": "Namaste! Press 1 for farmer support, 2 for cooking gas or 3 for a bank account. Press 4 for documents, 5 to apply or 0 for this menu.",
    "hi": "नमस्ते! किसान सहायता के लिए 1, गैस के लिए 2 या बैंक खाते के लिए 3 दबाएं। दस्तावेज़ों के लिए 4, आवेदन के लिए 5 और मेनू के लिए 0 दबाएं।",
    "gu": "નમસ્તે! ખેડૂત સહાય માટે 1, ગેસ માટે 2 અથવા બેંક ખાતા માટે 3 દબાવો. દસ્તાવેજો માટે 4, અરજી માટે 5 અને મેનુ માટે 0 દબાવો."
}
fallback = {"en":"Please choose a supported topic. ", "hi":"कृपया एक विषय चुनें। ", "gu":"કૃપા કરીને એક વિષય પસંદ કરો. "}

class Turn(BaseModel):
    lang: Literal["en","hi","gu"]
    question: str = Field(min_length=1, max_length=300)
    topic: int | None = Field(default=None, ge=1, le=3)

@app.post("/api/ask")
def ask(turn: Turn):
    q = turn.question.lower().strip()
    words = set(re.findall(r"[a-z]+|[\u0900-\u097f\u0a80-\u0aff]+", q))
    matches = [i for i, s in enumerate(schemes, 1)
               if q == str(i) or words.intersection(s["terms"].split())]
    docs = q == "4" or words.intersection("documents document papers paperwork checklist proof कागज कागज़ दस्तावेज दस्तावेज़ दस्तावेजों દસ્તાવેજ દસ્તાવેજો કાગળો".split())
    apply = q == "5" or words.intersection("apply application register registration आवेदन पंजीकरण અરજી નોંધણી".split())
    eligibility = words.intersection("eligible eligibility qualify पात्र पात्रता પાત્ર લાયકાત".split())
    topic = matches[0] if len(matches)==1 else None
    if not matches and (docs or apply or eligibility):
        topic = turn.topic
    if not topic:
        prefix = "" if q in ("0","menu") else fallback[turn.lang]
        return dict(answer=prefix + menus[turn.lang], topic=None)
    scheme = schemes[topic-1]
    index = 1 if docs else 2 if apply else 0
    return dict(answer=scheme[turn.lang][index], topic=topic, name=scheme["name"], url=scheme["url"])

if (root / "dist").is_dir():
    app.mount("/", StaticFiles(directory=root / "dist", html=True))
