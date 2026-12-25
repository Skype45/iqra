"""Scan identification tests (text-only, plus the /scan endpoint with a mocked recogniser)."""
import unittest
from io import BytesIO
from unittest.mock import patch

import numpy as np
import soundfile as sf
from fastapi.testclient import TestClient

from speech import quran, scan
from speech.service import app

client = TestClient(app)


def decide(text):
    status, reason, shown = scan.decide(scan.rank(text))
    return status, reason, [c['ayah_id'] for c in shown]


class TestRanking(unittest.TestCase):
    def test_scope(self):
        entries, related = scan.index()
        self.assertEqual(len(entries), 164)
        self.assertEqual(related['109003'], ['109005'])
        self.assertEqual(related['001003'], ['001001'])  # الرحمن الرحيم is inside the Basmala

    def test_clear_match(self):
        for ayah in ['001005', '103003', '112001', '001007']:
            status, reason, ids = decide(quran.ayah(ayah)['text'])
            self.assertEqual((status, reason, ids[0]), ('match', None, ayah))

    def test_tolerates_asr_errors(self):
        status, _, ids = decide('سراط الذين أنعمت عليهم وير المغضوب عليهم ولقضالين')
        self.assertEqual((status, ids[0]), ('match', '001007'))

    def test_repeated_text_is_never_a_unique_match(self):
        for ayah, other in [('109003', '109005'), ('109005', '109003'), ('001003', '001001'), ('102003', '102004'),
                            ('094006', '094005'), ('101001', '101002')]:
            with self.subTest(ayah=ayah):
                status, reason, ids = decide(quran.ayah(ayah)['text'])
                self.assertEqual((status, reason), ('ambiguous', 'repeated_text'))
                self.assertEqual({ayah, other} & set(ids[:2]), {ayah, other})  # both offered first

    def test_near_identical_ayat_need_confirmation(self):
        status, reason, ids = decide(quran.ayah('094005')['text'])  # فإن vs إن in 94:6
        self.assertEqual((status, reason), ('ambiguous', 'close_scores'))
        self.assertEqual(set(ids[:2]), {'094005', '094006'})

    def test_basmala_before_ayah_one(self):
        self.assertEqual(decide('بسم الله الرحمن الرحيم قل هو الله احد')[2][0], '112001')
        self.assertEqual(decide('بسم الله الرحمن الرحيم')[0], 'match')

    def test_partial_and_no_match(self):
        status, reason, ids = decide('لم يكن الذين كفروا')
        self.assertEqual((status, reason, ids[0]), ('ambiguous', 'partial', '098001'))
        self.assertEqual(decide('كيف حالك اليوم يا صديقي')[:2], ('no_match', 'low_similarity'))
        self.assertEqual(decide('')[:2], ('no_match', 'no_speech'))


def wav():
    buffer = BytesIO()
    sf.write(buffer, np.sin(.15*np.arange(16000))*.4, 16000, format='WAV')
    return buffer.getvalue()


def heard(text):
    return dict(text=text, chars=[dict(char=c, start_ms=0, end_ms=10) for c in text], model='test-asr')


class TestScanEndpoint(unittest.TestCase):
    def post(self):
        return client.post('/scan', files={'audio': wav()})

    @patch('speech.service.load_references')
    def test_match_runs_check_once(self, load_refs):
        load_refs.return_value = [dict(id='001002/r', name='r', source='t', license='unverified',
                                       audio=np.sin(.1*np.arange(16000)))]
        with patch('speech.asr.transcribe', return_value=heard('الحمد لله رب العالمين')) as run:
            body = self.post().json()
        self.assertEqual(run.call_count, 1)  # the scan transcript is reused by the check engine
        self.assertEqual((body['status'], body['needs_confirmation']), ('match', False))
        self.assertEqual(body['candidates'][0]['ayah_id'], '001002')
        self.assertTrue(body['candidates'][0]['assessable'])
        self.assertEqual(body['check']['ayah_id'], '001002')
        self.assertEqual(body['check']['word_summary']['match'], 4)
        self.assertEqual(body['scope']['ayat'], 164)

    @patch('speech.service.load_references')
    def test_match_outside_assessment_has_no_check(self, load_refs):
        with patch('speech.asr.transcribe', return_value=heard('قل هو الله احد')):
            body = self.post().json()
        self.assertEqual((body['status'], body['candidates'][0]['ayah_id']), ('match', '112001'))
        self.assertFalse(body['candidates'][0]['assessable'])
        self.assertIsNone(body['check'])
        load_refs.assert_not_called()

    def test_ambiguous_needs_confirmation(self):
        with patch('speech.asr.transcribe', return_value=heard('ولا انتم عابدون ما اعبد')):
            body = self.post().json()
        self.assertEqual((body['status'], body['reason'], body['needs_confirmation']),
                         ('ambiguous', 'repeated_text', True))
        self.assertEqual({c['ayah_id'] for c in body['candidates'][:2]}, {'109003', '109005'})
        self.assertIsNone(body['check'])
        self.assertTrue(body['message'])

    def test_no_speech_and_asr_down(self):
        with patch('speech.asr.transcribe', return_value=heard('')):
            body = self.post().json()
        self.assertEqual((body['status'], body['reason'], body['candidates']), ('no_match', 'no_speech', []))
        with patch('speech.asr.transcribe', side_effect=OSError):
            response = self.post()
        self.assertEqual((response.status_code, response.json()['detail']['code']), (503, 'asr_unavailable'))


if __name__ == '__main__':
    unittest.main()
