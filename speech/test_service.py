import base64
import unittest
from io import BytesIO
import soundfile as sf
import numpy as np
from unittest.mock import patch
from fastapi.testclient import TestClient
from speech.service import app
from speech.train import metrics
from speech.calibrate import calibrate

client = TestClient(app)


def pcm(signal):
    return base64.b64encode(np.asarray(signal, dtype="<i2").tobytes()).decode()


class TestSpeech(unittest.TestCase):
    def test_threshold(self):
        rows = dict(validation=[(1,False),(3,True)],test=[(1,False),(1.5,True)])
        result = calibrate(rows)
        self.assertEqual(result['threshold'],2)
        self.assertEqual(result['test']['fn'],1)
        self.assertEqual(result['validation']['f1'],1)

    def check_wav(self, signal, ayah='001001'):
        wav = BytesIO()
        sf.write(wav, signal, 16000, format='WAV')
        return client.post('/check', data={'ayah':ayah}, files={'audio':wav.getvalue()})

    @patch('speech.service.samples')
    def test_check(self, samples):
        tone = np.sin(.15*np.arange(8000))*.4
        samples.return_value = [('first',tone),('second',tone[::-1])]
        response = self.check_wav(tone).json()
        samples.assert_called_once_with('001001')
        self.assertEqual(response['status'],'uncalibrated')
        self.assertEqual(len(response['comparisons']),2)
        self.assertEqual(response['distance'],min(c['distance'] for c in response['comparisons']))
        self.assertEqual(len(response['acoustic']['mel'][0]),40)
        self.assertEqual(len(response['acoustic']['mfcc'][0]),13)

    @patch('speech.service.samples',return_value=[])
    def test_reject_check(self, samples):
        tone = np.sin(.15*np.arange(8000))*.4
        self.assertEqual(self.check_wav(tone,'001008').status_code,400)
        self.assertEqual(self.check_wav(np.zeros(8000)).status_code,422)
        self.assertEqual(self.check_wav(np.tile(tone,61)).status_code,422)
        self.assertEqual(self.check_wav(tone).status_code,404)
        for data, code in [(b'not wav',422),(b'x'*5000001,413)]:
            self.assertEqual(client.post('/check',data={'ayah':'001001'},
                                         files={'audio':data}).status_code,code)

    def test_acoustic(self):
        tone = 9000*np.sin(.15*np.arange(8000))
        audio = np.concatenate([tone,np.zeros(6400),tone])
        data = dict(pcm=pcm(audio), fatihah=2, compare_only=True)
        with patch("speech.service.Path.glob", return_value=[]):
            report = client.post("/evaluate",json=data).json()["acoustic"]
            self.assertEqual(report["references"], [])
            self.assertEqual(report["pauses"], 1)
            for sample in [audio, tone]:
                data["reference"] = pcm(sample)
                ref = client.post("/evaluate",json=data).json()["acoustic"]["references"][0]
                self.assertEqual(ref["duration_ratio"],len(audio)/len(sample))
                if sample is audio:
                    self.assertEqual(ref["dtw"], 0)
                else:
                    self.assertGreater(ref["dtw"], 0)

    def test_reject_invalid(self):
        for raw in ["?", pcm(np.zeros(16000)), pcm(np.ones(16000)*32767)]:
            self.assertEqual(client.post("/evaluate", json={"pcm":raw}).status_code,422)

    def test_abstain(self):
        with patch("speech.service.Path.exists", return_value=False):
            result=client.post("/evaluate",json={"target":17,"pcm":pcm(np.sin(np.arange(16000))*5000)})
            self.assertEqual(result.json(), {"assessment":"unavailable"})

    def test_transcript(self):
        with patch("speech.service.infer",return_value="الحمد"):
            result=client.post("/evaluate",json={"pcm":pcm(np.sin(np.arange(16000))*5000)})
            self.assertEqual(result.json()["text"],"الحمد")

    def test_abstention_metrics(self):
        result=metrics(np.array([1,0,1,0]), np.array([.95,.04,.5,.5]), .9)
        self.assertEqual(result["coverage"],.5)
        self.assertEqual(result["f1"],1)

