"""Ghunnah and qalqalah positions and measurements. Synthetic signals test software behaviour only."""
import unittest

import numpy as np

from speech import arabic, experiment, quran, sound_rules, tajwid

RATE = 16000


def tone(hz, ms, level=.3):
    t = np.arange(int(RATE*ms/1000))/RATE
    return (level*np.sin(2*np.pi*hz*t)).astype(np.float32)


def silence(ms):
    return np.zeros(int(RATE*ms/1000), dtype=np.float32)


def rules(ayah, key):
    text = quran.ayah(ayah)['text']
    words = text.split()
    return [(arabic.folded(words[x['word']]), x['char'], x[key]) for x in tajwid.letters(text) if x[key]]


def fake_alignment(text, ms=100):
    """A result shaped like speech.align.analyse: every token `ms` long."""
    letters = tajwid.letters(text)
    tokens, index = tajwid.target(letters)
    rows = []
    for k, (token, i) in enumerate(zip(tokens, index)):
        row = dict(token=token, start_ms=k*ms, end_ms=(k+1)*ms, frames=ms//20, emit=1)
        if i is not None:
            row.update(letter=i, word=letters[i]['word'], char=letters[i]['char'], mad=letters[i]['mad'])
        rows.append(row)
    return dict(tempo_frames=ms/20, letters=rows), len(tokens)*ms


class TajwidPositionTests(unittest.TestCase):
    def test_ghunnah(self):
        f = arabic.folded
        self.assertIn((f('مِن'), 'ن', 'ikhfa'), rules('113002', 'ghunnah'))
        self.assertIn((f('ٱلنَّاسِ'), 'ن', 'mushaddad'), rules('114001', 'ghunnah'))
        self.assertIn((f('تَرْمِيهِم'), 'م', 'ikhfa_shafawi'), rules('105004', 'ghunnah'))
        self.assertIn((f('لَهَبٍ'), 'ب', 'idgham'), rules('111001', 'ghunnah'))
        self.assertEqual(rules('112004', 'ghunnah'), [])   # يَكُن لَّهُۥ: idgham without ghunnah
        self.assertEqual(rules('001007', 'ghunnah'), [])   # أَنْعَمْتَ, عَلَيْهِمْ غَيْرِ: izhar
        idgham = next(x for x in tajwid.letters(quran.ayah('111001')['text']) if x['ghunnah'] == 'idgham')
        carrier = tajwid.letters(quran.ayah('111001')['text'])[idgham['ghunnah_at']]
        self.assertEqual(carrier['char'], 'و')            # the nasal sound is carried by the next letter

    def test_qalqalah(self):
        self.assertEqual([q for *_, q in rules('112003', 'qalqalah')], ['sughra', 'kubra'])
        self.assertEqual([(c, q) for _, c, q in rules('113002', 'qalqalah')], [('ق', 'kubra')])
        self.assertEqual(rules('112001', 'qalqalah')[-1][1:], ('د', 'kubra'))  # أَحَدٌ at the stop
        self.assertEqual(rules('114001', 'qalqalah'), [])  # قُلْ: ق carries a vowel
        self.assertEqual(tajwid.VERSION, 'tajwid-rules-v3')


class MeasurementTests(unittest.TestCase):
    def test_nasal_band_ratio(self):
        total, low, high = sound_rules.frames_db(tone(200, 300))
        self.assertGreater(np.median(low - high), 20)
        total, low, high = sound_rules.frames_db(tone(2000, 300))
        self.assertLess(np.median(low - high), -20)

    def test_qalqalah_release_and_echo(self):
        rng = np.random.default_rng(1)
        burst = (rng.normal(size=int(RATE*.012))*.3).astype(np.float32)
        released = np.concatenate([tone(150, 120), silence(60), burst, tone(150, 80)*np.linspace(1, .2, 1280)])
        held = np.concatenate([tone(150, 120), silence(160)])
        level = float(np.median(sound_rules.frames_db(tone(150, 120))[0]))  # the voiced level
        window = lambda signal: sound_rules.qalqalah_window(sound_rules.frames_db(signal)[0], 100, 200, False, level)
        on, off = window(released), window(held)
        self.assertGreater(on['burst_db'], 20)
        self.assertGreater(on['echo_ms'], 20)
        self.assertLess(off['burst_db'], 3)
        self.assertLess(off['release_db'], on['release_db'] - 15)
        quiet = sound_rules.unreleased(released, 100, 200)
        self.assertLess(window(quiet)['release_db'], on['release_db'] - 15)

    def test_measure_on_aligned_recording(self):
        text = quran.ayah('113002')['text']  # مِن شَرِّ مَا خَلَقَ
        result, length = fake_alignment(text, ms=200)
        vowel = lambda ms: tone(300, ms, .1) + tone(1500, ms, .2) + tone(2500, ms, .2)
        signal = vowel(length)
        nun = next(r for r in result['letters'] if r.get('char') == 'ن')
        # CTC emits the letter at the end of its sound: put a 150 ms nasal murmur just before the anchor.
        a, b = int((nun['start_ms'] - 150)*RATE/1000), int(nun['start_ms']*RATE/1000)
        signal[a:b] = tone(220, 150)
        found = sound_rules.measure(signal, text, result)
        ghunnah = found['ghunnah']
        self.assertEqual([(g['char'], g['type']) for g in ghunnah], [('ن', 'ikhfa')])
        self.assertAlmostEqual(ghunnah[0]['murmur_ms'], 150, delta=25)
        self.assertAlmostEqual(ghunnah[0]['duration_ratio'], .75, delta=.15)
        self.assertGreater(ghunnah[0]['nasal_db'], sound_rules.NASAL_DB)
        self.assertTrue(found['nasal_controls'] and all(c['murmur_ms'] == 0 for c in found['nasal_controls']))
        self.assertEqual([(q['char'], q['type'], q['last']) for q in found['qalqalah']], [('ق', 'kubra', True)])
        self.assertLess(found['qalqalah'][0]['search_ms'], found['qalqalah'][0]['start_ms'])

    def test_scores(self):
        g = [dict(letter=2, duration_ratio=1.0), dict(letter=9, duration_ratio=None)]
        self.assertAlmostEqual(sound_rules.ghunnah_score(g, {2: [2.0, 2.0]}), np.log(2), places=3)
        self.assertIsNone(sound_rules.ghunnah_score(g, {}))
        q = [dict(letter=4, release_db=10.0), dict(letter=5, release_db=30.0)]
        self.assertEqual(sound_rules.qalqalah_score(q, {4: [25.0], 5: [20.0]}), 15.0)
        self.assertIsNone(sound_rules.qalqalah_score(q, {}))

    def test_experiment_methods(self):
        self.assertTrue({'ghunnah', 'qalqalah'} <= set(experiment.METHODS))


if __name__ == '__main__':
    unittest.main()
