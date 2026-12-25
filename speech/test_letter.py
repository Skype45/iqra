"""Letter check, letter clips in the data kit, and the /letter endpoint.

Synthetic posteriors and tones test software behaviour only; they say nothing about accuracy."""
import csv
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import numpy as np

from speech import annotate, evaluate_letters, letter, manifest, quran, session, tajwid
from speech.test_collection import tone
from speech.test_segments import VOCAB
from speech.test_service import client, wav

TONE = np.sin(.15*np.arange(8000))*.4


def frames(**peaks):
    """Log-posteriors: background blank, with the given letters reaching the given probabilities."""
    rows = []
    for char, p in peaks.items():
        row = np.full(len(VOCAB), (1-p)/(len(VOCAB)-1))
        row[VOCAB[char]] = p
        rows.append(np.log(row))
    rows.append(np.log(np.full(len(VOCAB), 1/len(VOCAB))))
    return np.array(rows)


class LetterCheckTests(unittest.TestCase):
    def test_pairs_and_prompts(self):
        self.assertEqual(letter.competitors('ث'), ('س',))
        self.assertEqual(letter.competitors('ظ'), ('ز', 'ذ'))
        self.assertEqual(letter.competitors('ع'), ('ء',))       # hamza forms fold to one competitor
        self.assertEqual(letter.competitors('ا'), ('ع',))       # alif with a harakah is a hamza sound
        self.assertEqual(letter.competitors('ب'), ())
        self.assertEqual(letter.prompt('ث', 'fathah'), 'ثَ')
        self.assertEqual(letter.prompt('ا', 'kasrah'), 'إِ')
        self.assertEqual(len(letter.ALPHABET), len(letter.NAMES))
        self.assertFalse(tajwid.LEARNER_PAIRS_CONFIRMED)
        self.assertTrue(tajwid.VERSION >= 'tajwid-rules-v2')

    def test_items(self):
        self.assertEqual(letter.item('ث', 'dammah'), 'letter:tha:dammah')
        self.assertEqual(letter.parse_item('letter:tha:dammah'), ('ث', 'dammah'))
        for bad in ('', 'letter:tha', 'letter:xx:fathah', 'letter:tha:sukun', 'ayah:tha:fathah'):
            self.assertIsNone(letter.parse_item(bad))

    def test_states(self):
        clear = letter.check('ث', 'fathah', frames(ث=.9, س=.01), VOCAB)
        self.assertEqual((clear['status'], clear['competitor']), ('clear', 'س'))
        self.assertGreater(clear['evidence'], letter.PROVISIONAL['margin'])
        self.assertFalse(clear['thresholds']['calibrated'])
        self.assertFalse(clear['harakah_checked'])
        swapped = letter.check('ث', 'fathah', frames(ث=.01, س=.9), VOCAB)
        self.assertEqual((swapped['status'], swapped['reason']), ('possible_confusion', 'competitor_stronger'))
        close = letter.check('ث', 'fathah', frames(ث=.5, س=.4), VOCAB)
        self.assertEqual((close['status'], close['reason']), ('unclear', 'too_close'))
        quiet = letter.check('ث', 'fathah', frames(ث=.02, س=.001), VOCAB)
        self.assertEqual((quiet['status'], quiet['reason']), ('unclear', 'letter_not_heard'))
        self.assertEqual(letter.check('ب', 'kasrah', frames(ب=.9), VOCAB)['reason'], 'no_competitor')
        self.assertEqual(letter.check('ض', 'dammah', frames(ض=.9, د=.01), VOCAB)['reason'], 'model_unreliable')
        hamza = letter.check('ا', 'fathah', frames(أ=.9, ع=.01), VOCAB)
        self.assertEqual(hamza['status'], 'clear')
        strongest = letter.check('ث', 'fathah', frames(ث=.9, س=.01, ت=.5), VOCAB)['strongest_other']
        self.assertEqual(strongest, 'ت')
        with self.assertRaises(ValueError):
            letter.check('ث', 'sukun', frames(ث=.9), VOCAB)

    def test_probe_syllables(self):
        text = quran.ayah('001007')['text']  # صِرَٰطَ ٱلَّذِينَ ... غَيْرِ ٱلْمَغْضُوبِ ...
        letters = tajwid.letters(text)
        tokens, index = tajwid.target(letters)
        rows = [dict(token=t, start_ms=20*k, end_ms=20*(k+1)) for k, t in enumerate(tokens)]
        for row, i in zip(rows, index):
            if i is not None:
                row['letter'] = i
        found = list(evaluate_letters.syllables(text, dict(letters=rows)))
        chars = [c for c, *_ in found]
        self.assertIn('ص', chars)
        self.assertIn('غ', chars)
        self.assertIn('ذ', chars)     # ٱلَّذِينَ: ذ with kasrah
        self.assertEqual(chars.count('ض'), 1)  # ٱلْمَغْضُوبِ (dammah); ٱلضَّآلِّينَ has a shaddah
        for char, harakah, start, end in found:
            self.assertIn(harakah, letter.HARAKAT)
            self.assertLess(start, end)


class LetterClipTests(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        self.root = Path(self.dir.name)/'dataset'
        self.root.mkdir()
        self.inbox = Path(self.dir.name)/'session'
        self.inbox.mkdir()

    def tearDown(self):
        self.dir.cleanup()

    def test_ingest_validate_annotate(self):
        speaker = session.add_speaker(self.root, '2027-01-10')['speaker_id']
        for name in ('letter_tha_fathah_take1.wav', 'letter_THA_kasrah_take1.wav', 'letter_xyz_fathah_take1.wav',
                     'letter_tha_sukun_take1.wav', '001001_take1.wav'):
            tone(self.inbox/name, hz=200 + 10*len(list(self.inbox.iterdir())))
        result = session.ingest(self.root, speaker, self.inbox)
        self.assertEqual(sorted(result['imported']), [f'participants/{speaker}/001001_take1.wav',
                                                      f'participants/{speaker}/letter_tha_fathah_take1.wav',
                                                      f'participants/{speaker}/letter_tha_kasrah_take1.wav'])
        self.assertEqual({n for n, _ in result['skipped']}, {'letter_xyz_fathah_take1.wav', 'letter_tha_sukun_take1.wav'})
        _, rows = manifest.load(self.root/'manifest.csv')
        drill = next(r for r in rows if r['item'] == 'letter:tha:fathah')
        self.assertEqual((drill['surah'], drill['ayah'], drill['expected_phoneme']), ('', '', 'ث'))
        self.assertFalse([i for i in manifest.validate(self.root, rows)['issues'] if i['level'] == 'error'])
        status = session.status(self.root)
        self.assertEqual((status['clips'], status['letters']['clips']), (1, 2))
        self.assertEqual(status['letters']['per_letter'], {'tha': 2})

        broken = [dict(r) for r in rows]
        broken[0 if broken[0]['item'] else 1].update(surah='1', expected_phoneme='س')
        codes = {i['code'] for i in manifest.validate(self.root, broken, audio=False)['issues']}
        self.assertTrue({'letter_with_ayah', 'expected_phoneme'} <= codes)
        broken = [dict(r, item='letter:nope:fathah') if r['item'] else r for r in rows]
        self.assertIn('invalid_item', {i['code'] for i in manifest.validate(self.root, broken, audio=False)['issues']})

        sheet, count = annotate.export(self.root, 't01', seed=1)
        self.assertEqual(count, 3)
        with open(sheet, encoding='utf-8-sig', newline='') as f:
            entries = list(csv.DictReader(f))
        shown = {e['ayah_id']: e for e in entries}
        self.assertEqual(shown['letter:tha:fathah']['ayah_text'], 'ثَ')
        self.assertEqual(shown['letter:tha:fathah']['words'], '')
        for e in entries:
            if e['ayah_id'] == 'letter:tha:fathah':
                e.update(label='incorrect', error_type='makhraj', observed_phoneme='س', word_position='1')
            elif e['ayah_id'].startswith('letter:'):
                e.update(label='correct')
        with open(sheet, 'w', encoding='utf-8-sig', newline='') as f:
            writer = csv.DictWriter(f, fieldnames=annotate.SHEET)
            writer.writeheader()
            writer.writerows(entries)
        self.assertIn('no word_position', ' '.join(annotate.import_sheet(self.root, sheet, 't01')['errors']))
        for e in entries:
            if e['ayah_id'] == 'letter:tha:fathah':
                e['word_position'] = ''
        with open(sheet, 'w', encoding='utf-8-sig', newline='') as f:
            writer = csv.DictWriter(f, fieldnames=annotate.SHEET)
            writer.writeheader()
            writer.writerows(entries)
        self.assertEqual(annotate.import_sheet(self.root, sheet, 't01')['errors'], [])
        _, rows = manifest.load(self.root/'manifest.csv')
        labelled = next(r for r in rows if r['item'] == 'letter:tha:fathah' and r['reviewer_id'] == 't01')
        self.assertEqual((labelled['label'], labelled['observed_phoneme'], labelled['expected_phoneme']),
                         ('incorrect', 'س', 'ث'))
        self.assertFalse([i for i in manifest.validate(self.root, rows)['issues'] if i['level'] == 'error'])

    def test_consent_v1_does_not_cover_letters(self):
        speaker = session.add_speaker(self.root, '2027-01-10', consent_version='v1')['speaker_id']
        tone(self.inbox/'letter_tha_fathah_take1.wav')
        tone(self.inbox/'001001_take1.wav', hz=300)
        result = session.ingest(self.root, speaker, self.inbox)
        self.assertEqual(result['imported'], [f'participants/{speaker}/001001_take1.wav'])
        self.assertIn('consent v1', dict(result['skipped'])['letter_tha_fathah_take1.wav'])

    def test_labelled_evaluation_needs_both_labels(self):
        clips = [dict(split=s, label='correct', error_types=set(), scores=dict(letter_check=-5.0),
                      latency_ms=dict(letter_check=1)) for s in ('validation', 'test')]
        result = evaluate_letters.evaluate('letter_check', clips)
        self.assertEqual(result['status'], 'insufficient_labels')


class LetterEndpointTests(unittest.TestCase):
    def post(self, **fields):
        data = dict(letter_index='3', harakah='fathah')
        data.update(fields)
        return client.post('/letter', data=data, files={'audio': wav(TONE)})

    def test_contract(self):
        log_probs = frames(ث=.01, س=.9)
        with patch('speech.align.log_posteriors', return_value=(log_probs, VOCAB)):
            body = self.post().json()
        self.assertEqual((body['status'], body['letter'], body['competitor']), ('possible_confusion', 'ث', 'س'))
        self.assertFalse(body['calibrated'])
        self.assertFalse(body['harakah_checked'])
        codes = {w['code'] for w in body['warnings']}
        self.assertTrue({'letter_check_uncalibrated', 'harakah_not_checked', 'pair_unconfirmed'} <= codes)
        self.assertIn('letter-peak-v1', body['model_version'])

    def test_errors(self):
        self.assertEqual(self.post(harakah='sukun').json()['detail']['code'], 'invalid_harakah')
        self.assertEqual(self.post(letter_index='29').status_code, 422)
        with patch('speech.align.log_posteriors', side_effect=ImportError):
            response = self.post()
        self.assertEqual((response.status_code, response.json()['detail']['code']), (503, 'letter_model_unavailable'))
        long = np.sin(.15*np.arange(16000*7))*.4
        response = client.post('/letter', data=dict(letter_index='3', harakah='fathah'), files={'audio': wav(long)})
        self.assertEqual(response.json()['detail']['code'], 'too_long')

    def test_detector_listed(self):
        status = {d['id']: d['status'] for d in client.get('/coverage').json()['detectors']}
        self.assertEqual(status['letter_check'], 'experimental')
        self.assertIn('/letter', client.get('/openapi.json').json()['paths'])


if __name__ == '__main__':
    unittest.main()
