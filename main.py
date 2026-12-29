import json
import re
import os
from dotenv import load_dotenv
from assistant_api import generate
from voice import router as voice_router
from pathlib import Path
from typing import Literal

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, StrictStr
from typing import Annotated

root = Path(__file__).parent
load_dotenv(root / ".env")
schemes = json.loads((root / "schemes.json").read_text(encoding="utf-8"))
app = FastAPI(title="GramAI")
app.include_router(voice_router)
menus = {
    "en": "Namaste! Press 1 for farmer support, 2 for cooking gas or 3 for a bank account. Press 4 for documents, 5 to apply or 0 for this menu.",
    "hi": "नमस्ते! किसान सहायता के लिए 1, गैस के लिए 2 या बैंक खाते के लिए 3 दबाएं। दस्तावेज़ों के लिए 4, आवेदन के लिए 5 और मेनू के लिए 0 दबाएं।",
    "gu": "નમસ્તે! ખેડૂત સહાય માટે 1, ગેસ માટે 2 અથવા બેંક ખાતા માટે 3 દબાવો. દસ્તાવેજો માટે 4, અરજી માટે 5 અને મેનુ માટે 0 દબાવો."
}
fallback = {"en":"Please choose a supported topic. ", "hi":"कृपया एक विषय चुनें। ", "gu":"કૃપા કરીને એક વિષય પસંદ કરો. "}

extra = {
    "en": "1 farmer pension, 2 crop insurance, 3 soil testing, 4 irrigation, 5 organic farming, 6 beekeeping, 7 selling produce. Press 0 to return.",
    "hi": "1 किसान पेंशन, 2 फसल बीमा, 3 मिट्टी जांच, 4 सिंचाई, 5 जैविक खेती, 6 मधुमक्खी पालन, 7 उपज बेचने के लिए। वापस जाने के लिए 0 दबाएं।",
    "gu": "1 ખેડૂત પેન્શન, 2 પાક વીમો, 3 માટી તપાસ, 4 સિંચાઈ, 5 સજીવ ખેતી, 6 મધમાખીપાલન, 7 ઉપજ વેચવા માટે. પાછા જવા 0 દબાવો."
}
menus["en"] += " Press star for seven more schemes."
menus["hi"] += " सात और योजनाओं के लिए स्टार दबाएं।"
menus["gu"] += " વધુ સાત યોજનાઓ માટે સ્ટાર દબાવો."
languages = {"en": "English", "hi": "Hindi", "gu": "Gujarati"}
private = re.compile(r"@|(?:\d[\s-]*){6,}|AIza|AQ\.[\w-]{10,}")


class Turn(BaseModel):
    lang: Literal["en", "hi", "gu"]
    question: str = Field(min_length=1, max_length=300)
    topic: int | None = Field(default=None, ge=1, le=len(schemes))
    more: bool = False
    history: list[Annotated[StrictStr, Field(max_length=300)]] = Field(default_factory=list, max_length=3)


def lookup(turn, q):
    words = set(re.findall(r"[a-z]+|[\u0900-\u097f\u0a80-\u0aff]+", q))
    docs = q == "4" or words.intersection("documents document papers paperwork checklist proof कागज कागज़ दस्तावेज दस्तावेज़ दस्तावेजों દસ્તાવેજ દસ્તાવેજો કાગળો".split())
    apply = q == "5" or words.intersection("apply application register registration आवेदन पंजीकरण અરજી નોંધણી".split())
    follow = words.intersection("eligible eligibility qualify benefits amount age cost पात्र पात्रता लाभ उम्र પાત્ર લાભ લાયકાત ઉંમર".split())
    index = 1 if docs else 2 if apply else 0
    if turn.more and q in list("1234567"):
        return [int(q)+3], 0
    if q in ("1", "2", "3"):
        return [int(q)], 0
    scores = {}
    for i, scheme in enumerate(schemes, 1):
        hits = words.intersection(scheme["terms"].split())
        if hits:
            scores[i] = len(hits) + (3 if i > 3 else 0)
    if "pm-kisan" in q or "pm kisan samman" in q:
        scores[1] = 8
    if not scores and turn.topic and (docs or apply or follow):
        scores[turn.topic] = 1
    ranked = sorted(scores, key=scores.get, reverse=True)
    if len(ranked) > 1 and scores[ranked[0]] == scores[ranked[1]]:
        return [], index
    return ranked, index


def reply(topic, answer, engine):
    result = dict(answer=answer, topic=topic, engine=engine)
    if topic:
        scheme = schemes[topic-1]
        result.update(name=scheme["name"], url=scheme["url"])
    return result


@app.post("/api/ask")
def ask(turn: Turn):
    lang = turn.lang
    q = turn.question.lower().strip()
    if q == "*":
        return dict(reply(None, extra[lang], "local"), more=True)
    if q in ("0", "menu"):
        return reply(None, menus[lang], "local")
    ranked, index = lookup(turn, q)
    key = os.getenv("GEMINI_API_KEY", "").strip()
    engine = "local"
    if key and q and not re.fullmatch(r"[0-9*#]+", q) and not private.search(turn.question):
        ids = list(dict.fromkeys(ranked + ([turn.topic] if turn.topic else [])))[:4]
        # With no keyword match, let Gemini resolve synonyms across this small catalogue.
        if not ranked:
            ids = list(range(1, len(schemes)+1))
        context = {
            "language": languages[lang], "question": turn.question,
            "current_topic": turn.topic,
            "recent_questions": [h for h in turn.history if len(h)<=300 and not private.search(h)],
            "records": [{"topic": i, "name": schemes[i-1]["name"], "facts": schemes[i-1][lang]}
                        for i in ids],
        }
        result = generate(key, context)
        if result:
            topic, answer = result
            if topic:
                return reply(topic, answer, "gemini")
            return reply(None, fallback[lang]+menus[lang], "gemini")
        engine = "fallback"
    if not ranked:
        return reply(None, fallback[lang]+menus[lang], engine)
    topic = ranked[0]
    return reply(topic, schemes[topic-1][lang][index], engine)


if (root / "dist").is_dir():
    app.mount("/", StaticFiles(directory=root / "dist", html=True))
