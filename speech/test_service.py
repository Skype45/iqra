"""Software-correctness tests. Synthetic signals only; they say nothing about recitation accuracy."""
import base64
import json
import unittest
from io import BytesIO
from unittest.mock import patch

import numpy as np
import soundfile as sf
from fastapi.testclient import TestClient

from speech import coverage
from speech.acoustic import distance
from speech.audio import AudioError, load
from speech.calibrate import calibrate
from speech.service import app, lock
from speech.train import metrics

client = TestClient(app)
TONE = np.sin(.15*np.arange(8000))*.4


def pcm(signal):
    return base64.b64encode(np.asarray(signal, dtype="<i2").tobytes()).decode()


def wav(signal, rate=16000):
    buffer = BytesIO()
    sf.write(buffer, signal, rate, format='WAV')
    return buffer.getvalue()


def refs(*signals):
    return [dict(id=f'001001/r{k}', name=f'r{k}', source='test', license='unverified', audio=s)
            for k, s in enumerate(signals)]


def unbanded(a, b):
    """The pre-Phase-1 full-matrix DTW, kept as an oracle for the banded version."""
    n, m = len(a), len(b)
    cost = np.full((n+1, m+1), np.inf)
    steps = np.zeros(cost.shape, dtype=int)
    cost[0, 0] = 0
    for k in range(2, n+m+1):
        i = np.arange(max(1, k-m), min(n, k-1)+1)
        j = k-i
        x, y = np.stack([i-1, i-1, i]), np.stack([j-1, j, j-1])
        idx = (cost[x, y].argmin(axis=0), np.arange(len(i)))
        prev = x[idx], y[idx]
        cost[i, j] = cost[prev]+np.linalg.norm(a[i-1]-b[j-1], axis=1)
        steps[i, j] = steps[prev]+1
    return round(float(cost[n, m]/steps[n, m]), 4)


class TestCheck(unittest.TestCase):
    def post(self, data, ayah='001001', **fields):
        return client.post('/check', data={'ayah': ayah, **fields}, files={'audio': data})

    @patch('speech.service.load_references')
    def test_check_v1_contract(self, load_refs):
        same = load(BytesIO(wav(TONE)))[0]  # identical decode path as the upload
        load_refs.return_value = refs(same, TONE[::-1])
        response = self.post(wav(TONE))
        self.assertEqual(response.status_code, 200)
        body = response.json()
        load_refs.assert_called_once_with('001001')
        self.assertEqual(body['api_version'], '1')
        self.assertEqual(body['ayah_id'], '001001')
        self.assertEqual(body['mode'], 'check')
        self.assertEqual(body['status'], 'uncalibrated')
        self.assertIsNone(body['scores'])
        self.assertIsNone(body['word_alignment'])
        self.assertIsNone(body['transcript'])
        self.assertEqual(body['findings'], [])
        self.assertEqual(body['reference_ids'], ['001001/r0', '001001/r1'])
        distances = body['acoustic_distance']['references']
        self.assertEqual(body['acoustic_distance']['minimum'], min(d['distance'] for d in distances))
        self.assertEqual(distances[0]['distance'], 0)
        self.assertGreater(distances[1]['distance'], 0)
        self.assertEqual(body['audio_quality']['status'], 'ok')
        self.assertEqual(body['duration_ms'], body['audio_quality']['trimmed_duration_ms'])
        codes = {w['code'] for w in body['warnings']}
        self.assertTrue({'acoustic_distance_uncalibrated', 'reference_license_unverified'} <= codes)
        self.assertEqual(len(body['request_id']), 32)

    @patch('speech.service.load_references')
    def test_legacy_fields_kept(self, load_refs):
        load_refs.return_value = refs(TONE, TONE[::-1])
        body = self.post(wav(TONE)).json()
        self.assertEqual(len(body['comparisons']), 2)
        self.assertEqual(body['distance'], min(c['distance'] for c in body['comparisons']))
        self.assertEqual(len(body['acoustic']['mel'][0]), 40)
        self.assertEqual(len(body['acoustic']['mfcc'][0]), 13)
        self.assertEqual(body['text'], '')

    @patch('speech.service.load_references')
    def test_reproducible(self, load_refs):
        load_refs.return_value = refs(TONE[::-1], np.tile(TONE, 2))
        first, second = (self.post(wav(TONE)).json() for _ in range(2))
        self.assertNotEqual(first.pop('request_id'), second.pop('request_id'))
        self.assertEqual(first, second)

    @patch('speech.service.load_references')
    def test_transcript_and_alignment(self, load_refs):
        load_refs.return_value = refs(TONE)
        text = 'الحمد لله رب العلمين'
        chars = [dict(char=c, start_ms=100+20*k, end_ms=120+20*k, probability=.9) for k, c in enumerate(text)]
        heard = dict(text=text, chars=chars, model='test-asr')
        with patch('speech.asr.transcribe', return_value=heard) as run:
            body = self.post(wav(TONE), ayah='001002', transcribe='true').json()
        self.assertEqual(run.call_args.kwargs['offset_ms'], body['audio_quality']['leading_trim_ms'])
        self.assertEqual(body['transcript']['text'], text)
        self.assertIsNone(body['transcript']['confidence'])
        self.assertEqual(body['text'], text)
        self.assertEqual([w['status'] for w in body['word_alignment']], ['match']*4)
        self.assertEqual(body['word_summary']['match'], 4)
        self.assertEqual(body['findings'], [])
        self.assertEqual(body['word_alignment'][0]['start_ms'], 100)
        codes = {w['code'] for w in body['warnings']}
        self.assertIn('asr_unvalidated', codes)
        self.assertNotIn('word_alignment_unavailable', codes)
        self.assertIsNone(body['scores'])

    @patch('speech.service.load_references')
    def test_alignment_findings(self, load_refs):
        load_refs.return_value = refs(TONE)
        heard = dict(text='الحمد لله', chars=[dict(char=c) for c in 'الحمد لله'], model='test-asr')
        with patch('speech.asr.transcribe', return_value=heard):
            body = self.post(wav(TONE), ayah='001002', transcribe='true').json()
        self.assertEqual([f['type'] for f in body['findings']], ['possible_omission']*2)
        self.assertEqual([f['position'] for f in body['findings']], [3, 4])
        self.assertTrue(all(f['confidence'] is None for f in body['findings']))

    @patch('speech.service.load_references')
    def test_transcript_unavailable(self, load_refs):
        load_refs.return_value = refs(TONE)
        with patch('speech.asr.transcribe', side_effect=OSError):
            body = self.post(wav(TONE), transcribe='true').json()
        self.assertEqual(body['transcript']['status'], 'unavailable')
        self.assertIsNone(body['word_alignment'])
        codes = {w['code'] for w in body['warnings']}
        self.assertTrue({'transcript_unavailable', 'word_alignment_unavailable'} <= codes)

    @patch('speech.service.load_references')
    def test_tempo_warning(self, load_refs):
        load_refs.return_value = refs(np.tile(TONE, 3))
        body = self.post(wav(TONE)).json()
        self.assertIn('tempo_mismatch', {w['code'] for w in body['warnings']})

    @patch('speech.service.load_references', return_value=[])
    def test_errors(self, load_refs):
        cases = [
            (self.post(wav(TONE), '001008'), 400, 'out_of_coverage'),
            (self.post(wav(TONE), '1:1'), 400, 'invalid_ayah'),
            (self.post(wav(TONE), mode='scan'), 400, 'invalid_mode'),
            (self.post(wav(np.zeros(8000))), 422, 'too_quiet'),
            (self.post(wav(np.tile(TONE, 61))), 422, 'invalid_duration'),
            (self.post(wav(np.sign(TONE))), 422, 'clipped'),
            (self.post(b''), 422, 'empty'),
            (self.post(b'not wav'), 415, 'unsupported_media'),
            (self.post(b'x'*5000001), 413, 'too_large'),
            (self.post(wav(TONE)), 404, 'reference_not_found'),
        ]
        for response, status, code in cases:
            with self.subTest(code=code):
                self.assertEqual(response.status_code, status)
                self.assertEqual(response.json()['detail']['code'], code)
        quality = cases[3][0].json()['detail']['audio_quality']
        self.assertEqual(quality['status'], 'retry')

    @patch('speech.service.BUSY_TIMEOUT', .01)
    @patch('speech.service.load_references')
    def test_busy(self, load_refs):
        load_refs.return_value = refs(TONE)
        with lock:
            response = self.post(wav(TONE))
        self.assertEqual(response.status_code, 503)
        load_refs.assert_called_once()  # references are fetched before waiting for the lock


class TestEndpoints(unittest.TestCase):
    def test_health(self):
        body = client.get('/health').json()
        self.assertIn(body['status'], ('ok', 'degraded'))
        self.assertIn('mfcc13', body['model_version'])
        self.assertFalse(body['asr']['loaded'])
        self.assertFalse(body['busy'])

    def test_health_reports_unverified_local_licences(self):
        from unittest import mock
        with mock.patch('speech.service.local_files', return_value=['x.wav']), \
                mock.patch('speech.service.local_licenses', return_value=['unverified']):
            self.assertIn('local_references_unverified_license', client.get('/health').json()['issues'])
        with mock.patch('speech.service.local_files', return_value=['x.wav']), \
                mock.patch('speech.service.local_licenses', return_value=['permission letter 2027-01']):
            self.assertNotIn('local_references_unverified_license', client.get('/health').json()['issues'])

    def test_coverage(self):
        body = client.get('/coverage').json()
        self.assertEqual(body['ayah_ids'], [f'001{a:03d}' for a in range(1, 8)])
        status = {d['id']: d['status'] for d in body['detectors']}
        self.assertEqual(status['acoustic_distance'], 'uncalibrated')
        self.assertEqual(status['ghunnah'], 'unsupported')
        self.assertEqual(set(body['references']), set(body['ayah_ids']))

    def test_planned_coverage_counts(self):
        planned = coverage.manifest()['planned']
        self.assertEqual(len(planned), 23)
        self.assertEqual(sum(p['ayat'] for p in planned), 164)

    def test_openapi(self):
        paths = client.get('/openapi.json').json()['paths']
        self.assertTrue({'/health', '/coverage', '/check'} <= set(paths))


class TestAudio(unittest.TestCase):
    def test_stereo_and_resample(self):
        stereo = np.stack([TONE, TONE], axis=1)
        signal, quality = load(BytesIO(wav(np.tile(stereo, (2, 1))[::2], 8000)))
        self.assertEqual(quality['channels'], 2)
        self.assertEqual(quality['input_sample_rate'], 8000)
        self.assertAlmostEqual(len(signal)/16000, 1, delta=.02)

    def test_trim_keeps_internal_pause(self):
        audio = np.concatenate([np.zeros(4800), TONE, np.zeros(6400), TONE, np.zeros(4800)])
        signal, quality = load(BytesIO(wav(audio)))
        self.assertEqual(quality['leading_trim_ms'], 300)
        self.assertEqual(quality['trailing_trim_ms'], 300)
        self.assertEqual(len(signal), 8000*2+6400)

    def test_noise_warning(self):
        rng = np.random.default_rng(0)
        noisy = TONE + rng.normal(0, .15, len(TONE))
        _, quality = load(BytesIO(wav(np.tile(noisy, 2))))
        self.assertIn('low_snr', quality['issues'])
        self.assertEqual(quality['status'], 'warning')

    def test_mp3_rejected_when_wav_only(self):
        with self.assertRaises(AudioError) as caught:
            load(BytesIO(wav(TONE)), ('MP3',))
        self.assertEqual(caught.exception.status, 415)


class TestDistance(unittest.TestCase):
    def test_matches_unconstrained_oracle(self):
        rng = np.random.default_rng(1)
        for n, m in [(30, 30), (25, 60), (80, 41)]:
            a, b = rng.normal(size=(n, 13)), rng.normal(size=(m, 13))
            self.assertEqual(distance(a, b, band=None), unbanded(a, b))
            self.assertGreaterEqual(distance(a, b), unbanded(a, b))

    def test_band_limits_local_warping(self):
        x = np.linspace(0, 1, 200)[:, None]
        a = np.hstack([np.sin(8*x), np.cos(8*x)])
        shifted = np.vstack([a[:1].repeat(120, 0), a[:80]])  # first 60% of b is a stretched start
        self.assertLess(distance(a, shifted, band=None), distance(a, shifted, band=.1))

    def test_identity_and_empty(self):
        a = np.random.default_rng(2).normal(size=(50, 13))
        self.assertEqual(distance(a, a), 0)
        with self.assertRaises(ValueError):
            distance(a[:0], a)


class TestLegacy(unittest.TestCase):
    def test_threshold(self):
        rows = dict(validation=[(1, False), (3, True)], test=[(1, False), (1.5, True)])
        result = calibrate(rows)
        self.assertEqual(result['threshold'], 2)
        self.assertEqual(result['test']['fn'], 1)
        self.assertEqual(result['validation']['f1'], 1)

    def test_acoustic(self):
        tone = 9000*np.sin(.15*np.arange(8000))
        audio = np.concatenate([tone, np.zeros(6400), tone])
        data = dict(pcm=pcm(audio), fatihah=2, compare_only=True)
        with patch("speech.service.Path.glob", return_value=[]):
            report = client.post("/evaluate", json=data).json()["acoustic"]
            self.assertEqual(report["references"], [])
            self.assertEqual(report["pauses"], 1)
            for sample in [audio, tone]:
                data["reference"] = pcm(sample)
                ref = client.post("/evaluate", json=data).json()["acoustic"]["references"][0]
                self.assertEqual(ref["duration_ratio"], len(audio)/len(sample))
                if sample is audio:
                    self.assertEqual(ref["dtw"], 0)
                else:
                    self.assertGreater(ref["dtw"], 0)

    def test_reject_invalid(self):
        for raw in ["?", pcm(np.zeros(16000)), pcm(np.ones(16000)*32767)]:
            self.assertEqual(client.post("/evaluate", json={"pcm": raw}).status_code, 422)

    def test_abstain(self):
        with patch("speech.service.Path.exists", return_value=False):
            result = client.post("/evaluate", json={"target": 17, "pcm": pcm(np.sin(np.arange(16000))*5000)})
            self.assertEqual(result.json(), {"assessment": "unavailable"})

    def test_evaluate_transcript(self):
        with patch("speech.asr.transcribe", return_value=dict(text="الحمد", chars=[], model="test")), \
                patch("speech.service.infer", return_value="الحمد"):
            result = client.post("/evaluate", json={"pcm": pcm(np.sin(np.arange(16000))*5000)})
            self.assertEqual(result.json()["text"], "الحمد")

    def test_abstention_metrics(self):
        result = metrics(np.array([1, 0, 1, 0]), np.array([.95, .04, .5, .5]), .9)
        self.assertEqual(result["coverage"], .5)
        self.assertEqual(result["f1"], 1)


if __name__ == '__main__':
    unittest.main()
