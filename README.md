# GramAI
One Call. Endless Opportunities.

This starter simulates a phone call in a browser. React, Tailwind CSS and FastAPI run together on one local port. The keypad and keyword guide work without credentials. Gemini is optional.

## Run locally
Use Python 3.12 and Node.js 22.12+ or 24. From the project folder run

```sh
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
npm ci
npm run build
python -m uvicorn main:app --reload
```

On Windows PowerShell, activate with `.\.venv\Scripts\Activate.ps1`. Open http://127.0.0.1:8000/ for the simulator or http://127.0.0.1:8000/docs for API testing. For hot frontend updates, run `npm run dev` in a second terminal and open the Vite URL. Run `python -m unittest -v` to test the API.

## Try a call
Select English, Hindi or Gujarati. Press Start call, then 2, 4 and 5 to hear about Ujjwala, its documents and where to apply. Try 0 for the menu, 1 for PM-KISAN and 3 for Jan Dhan. Press * for seven additional schemes, then 1–7 to select one. After a selection, 4 and 5 return to documents and application guidance. Try typing “I am a farmer” followed by “How do I apply?”. Ending a call retains its transcript until the next call or reset. Switching languages resets the session.

Speech support depends on microphone permission, browser services and installed voices. Use localhost or HTTPS. Speech may be processed remotely by the browser provider. Use fictional questions and avoid identifiers. The backend stores no conversation history. The browser passes the last topic back to POST /api/ask with each question.

## Gemini setup
Create a local file named `.env` next to `main.py` and set `GEMINI_API_KEY` to your key. Keep this file private. Restart Uvicorn after changes. An existing environment variable takes precedence over the file. The backend uses the Gemini REST API via httpx. The default model is `gemini-3.1-flash-lite`. To use another compatible text model, set `GEMINI_MODEL` to its model ID without the models/ prefix.

Type “I’m a 35-year-old small farmer. Is there a pension for me?” and follow up with “Where can I register?”. Look for **GramAI · Gemini**. Keypad and suggested questions intentionally use the local guide. Without a key, all answers are local. On provider failure the transcript indicates fallback. Check the Uvicorn terminal for HTTP codes such as 429 (quota), 403 (permission) or 404 (check model availability). Never paste credentials in chat or error reports.

The server ranks scheme entries by multilingual keywords and includes the current topic. When the intent is unclear, Gemini can choose from the ten-record catalogue. It receives the matching language summaries, the typed or transcribed question and up to three previous questions for context. The server checks returned topic IDs, numbers and links before attaching its own source URL. These checks cannot guarantee accuracy. Gemini usage may incur charges depending on your account.

Use fictional examples only. Browser voice services may also process audio remotely. The app has no authentication or quota enforcement. Keep it on localhost until these protections are in place.

## Data and limitations
The ten entries summarize [the Agriculture Ministry overview dated 2 February 2024](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2002012), [Ujjwala](https://www.pmuy.gov.in/ujjwala2.html) and [Jan Dhan](https://pmjdy.gov.in/scheme). The star menu covers farmer pensions, crop insurance, soil health, micro-irrigation, organic farming, beekeeping and agricultural markets. Office referrals and suggested records to ask about are general guidance. The catalogue is static. Verify current rules, local availability, deadlines and translations before public use. The simulator cannot decide eligibility, submit applications, place calls or send SMS.
