# GramAI
One Call. Endless Opportunities.

This starter simulates a phone call in a browser. React, Tailwind CSS and FastAPI run together on one local port. No API keys are required.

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
Select English, Hindi or Gujarati. Press Start call, then 2, 4 and 5 to hear about Ujjwala, its documents and where to apply. Try 0 for the menu, 1 for PM-KISAN and 3 for Jan Dhan. Other keys return guidance. Try typing “I am a farmer” followed by “How do I apply?”. Ending a call retains its transcript until the next call or reset. Switching languages resets the session.

Speech support depends on microphone permission, browser services and installed voices. Use localhost or HTTPS. Speech may be processed remotely by the browser provider. Use fictional questions and avoid identifiers. The backend stores no conversation history. The browser passes the last topic back to POST /api/ask with each question.

## Data and limitations
The three starter entries in schemes.json summarize [PIB's PM-KISAN overview](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2002012), [Ujjwala](https://www.pmuy.gov.in/ujjwala2.html) and [Jan Dhan](https://pmjdy.gov.in/scheme). Office referrals are general guidance. Verify rules and translations before public use. This sample cannot decide eligibility or process applications.

Keyword matching can miss variations and misunderstand context. Gemini retrieval, BHASHINI, Exotel, SMS and live government updates are future integrations. Before serving callers, review source freshness, validate language accuracy with native speakers, add consent and provider authentication, and test real calls with an approved number. Keep provider credentials server-side.
