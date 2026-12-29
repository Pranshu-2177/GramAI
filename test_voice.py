import base64
import io
import os
import unittest
import wave
from unittest.mock import patch

import httpx
from fastapi.testclient import TestClient
from main import app

client = TestClient(app)
pcm = base64.b64encode(bytes(32000)).decode()


def success(part):
    return httpx.Response(200, request=httpx.Request("POST","https://example.org"), json={"candidates": [
        {"finishReason": "STOP", "content": {"parts": [part]}}]})


@patch.dict(os.environ, GEMINI_API_KEY="dummy")
@patch("voice.httpx.post")
class VoiceTests(unittest.TestCase):
    def test_transcribe(self, post):
        for lang, text in [('hi','किसान'),('gu','ખેડૂત'),('en','farmer')]:
            post.return_value = success({"text": text})
            result = client.post('/api/voice/listen', json=dict(lang=lang,pcm=pcm))
            self.assertEqual(result.json(), {"text": text})
            audio = post.call_args.kwargs["json"]["contents"][0]["parts"][1]["inlineData"]
            with wave.open(io.BytesIO(base64.b64decode(audio["data"]))) as stream:
                self.assertEqual(stream.getframerate(),16000)

    def test_synthesis(self, post):
        post.return_value = success({"inlineData":{"mimeType":"audio/L16;rate=24000","data":pcm}})
        result = client.post('/api/voice/speak',json=dict(lang="gu",text="નમસ્તે"))
        with wave.open(io.BytesIO(result.content)) as audio:
            self.assertEqual(audio.getframerate(),24000)
            self.assertEqual(audio.getnframes(),16000)

    def test_rejected(self, post):
        self.assertEqual(client.post('/api/voice/listen', json=dict(lang="hi",pcm="!!!!")).status_code,422)
        post.assert_not_called()
        post.return_value = success({"text":"[silence]"})
        self.assertEqual(client.post('/api/voice/listen',json=dict(lang="en",pcm=pcm)).status_code,422)
        post.return_value = httpx.Response(429, request=httpx.Request("POST","https://example.org"))
        self.assertEqual(client.post('/api/voice/speak',json=dict(lang="hi",text="किसान")).status_code,502)
