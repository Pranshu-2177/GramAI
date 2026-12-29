import os
import json
from unittest.mock import patch
import httpx
import unittest
from fastapi.testclient import TestClient
from main import app

client = TestClient(app)

def send(question, lang="en", topic=None):
    response = client.post("/api/ask", json=dict(question=question, lang=lang, topic=topic))
    response.raise_for_status()
    return response.json()

@patch.dict(os.environ, GEMINI_API_KEY="")
class CallTests(unittest.TestCase):
    def test_topics(self):
        for lang, terms in (("en",["farmer","gas","bank"]),("hi",["किसान","गैस","बैंक"]),("gu",["ખેડૂત","ગેસ","બેંક"])):
            for number, term in enumerate(terms,1):
                result = send(term,lang)
                self.assertEqual(result["topic"],number)
                self.assertEqual(result, send(str(number),lang))
                self.assertTrue(result["url"].startswith("https://"))
                for key in ("4","5"):
                    self.assertNotEqual(send(key,lang,number)["answer"],result["answer"])

    def test_context(self):
        self.assertIn("KYC",send("What documents do I need?",topic=2)["answer"])
        self.assertIn("Bank Mitra",send("How do I apply?",topic=3)["answer"])
        self.assertEqual(send("અરજી કેવી રીતે કરવી?","gu",1),send("5","gu",1))
        self.assertEqual(send("दस्तावेज़","hi",2),send("4","hi",2))

    def test_unknown(self):
        for text in ["weather", "9","0","gas or farmer"]:
            self.assertIsNone(send(text,topic=1)["topic"])
        self.assertIsNone(send("4")["topic"])

    def test_validation(self):
        for changes in [dict(question=""),dict(question="x"*301),dict(lang="fr"),dict(topic=11)]:
            self.assertEqual(client.post("/api/ask",json={"lang":"en","question":"1",**changes}).status_code,422)

    def test_more_menu(self):
        for lang in ["en","hi","gu"]:
            self.assertTrue(send("*",lang)["more"])
            for n in range(1,8):
                data = client.post("/api/ask", json={"question":str(n),"lang":lang,"more":True}).json()
                self.assertEqual(data["topic"],n+3)
                self.assertIn(".gov.in/",data["url"])
                for key in ("4", "5"):
                    self.assertEqual(send(key,lang,n+3)["topic"],n+3)
        self.assertEqual(send("I am a farmer looking for a pension")["topic"],4)
        self.assertEqual(send("फसल बीमा","hi")["topic"],5)
        self.assertEqual(send("ટપક સિંચાઈ","gu")["topic"],7)


def response(topic, answer):
    obj = json.dumps({"topic":topic,"answer":answer})
    return httpx.Response(200,json={"candidates":[{"finishReason":"STOP","content":{"parts":[{"text":obj}]}}]})


@patch.dict(os.environ, GEMINI_API_KEY="test-only", GEMINI_MODEL="gemini-test")
@patch("assistant_api.httpx.post")
class GeminiTests(unittest.TestCase):
    def test_retrieval(self, post):
        post.return_value = response(4,"Ask a Common Service Centre about your pension.")
        result = client.post("/api/ask",json={"lang":"en","question":"How do I apply?",
                          "topic":4,"history":["I am a small farmer","123456789012"]}).json()
        self.assertEqual(result["engine"],"gemini")
        payload = json.loads(post.call_args.kwargs["json"]["contents"][0]["parts"][0]["text"])
        self.assertEqual([r["topic"] for r in payload["records"]],[4])
        self.assertEqual(payload["recent_questions"],["I am a small farmer"])
        self.assertNotIn("test-only",str(result))

    def test_fallback(self, post):
        for item in [httpx.Response(429),response(9,"Wrong source"),response(1,"Get 99999"),httpx.Response(200,text="broken")]:
            post.return_value=item
            data=send("farmer")
            self.assertEqual(data["engine"],"fallback")
            self.assertEqual(data["topic"],1)
        post.side_effect=httpx.ReadTimeout("timeout")
        self.assertEqual(send("gas")["engine"],"fallback")

    def test_no_external_call(self, post):
        for question in ["1","4","0","*","my ID is 1234 5678 9012"]:
            send(question)
        post.assert_not_called()

    def test_pension_age_and_rupee_format(self, post):
        question = "I am a 35-year-old small farmer. Is there any pension scheme for me?"
        for answer in ["At 35, you may qualify for a pension of ₹3000 from age 60.",
                       "As a 35-year-old small farmer, check the ₹3,000 pension.",
                       "The pension is ₹३,००० per month."]:
            post.return_value = response(4, answer)
            self.assertEqual(send(question)["engine"], "gemini")
        for answer in ["The pension is ₹35.", "At 38, you may qualify.", "You get ₹3500."]:
            post.return_value = response(4, answer)
            self.assertEqual(send(question)["engine"], "fallback")
