import unittest
from fastapi.testclient import TestClient
from main import app

client = TestClient(app)

def send(question, lang="en", topic=None):
    response = client.post("/api/ask", json=dict(question=question, lang=lang, topic=topic))
    response.raise_for_status()
    return response.json()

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
        for changes in [dict(question=""),dict(question="x"*301),dict(lang="fr"),dict(topic=7)]:
            self.assertEqual(client.post("/api/ask",json={"lang":"en","question":"1",**changes}).status_code,422)
