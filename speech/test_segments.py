"""Tajwid annotation, forced alignment and segment scores. Synthetic posteriors test software only."""
import unittest

import numpy as np

from speech import align, arabic, evaluate_segments, experiment, quran, tajwid


def mads(ayah):
    """(folded word, mad type): folding makes the comparison independent of how marks are encoded."""
    text = quran.ayah(ayah)['text']
    words = text.split()
    return [(arabic.folded(words[x['word']]), x['mad']) for x in tajwid.letters(text) if x['mad']]


def f(word):
    return arabic.folded(word)


class TajwidTests(unittest.TestCase):
    def test_al_fatihah_7(self):
        self.assertEqual([m for _, m in mads('001007')], ['tabii', 'tabii', 'tabii', 'dropped', 'lazim', 'arid'])

    def test_types_in_other_surahs(self):
        self.assertEqual(mads('097001')[0], (f('إِنَّآ'), 'munfasil'))
        self.assertIn((f('جَآءَ'), 'muttasil'), mads('110001'))
        self.assertEqual(mads('101002')[0], (f('مَا'), 'dropped'))
        self.assertEqual(mads('093001'), [(f('وَٱلضُّحَىٰ'), 'tabii')])  # alef maqsura + dagger alef: one mad
        self.assertEqual(mads('112001'), [])

    def test_leen_silent_and_dotless_ya(self):
        letters = tajwid.letters(quran.ayah('001007')['text'])
        self.assertFalse(any(x['mad'] for x in letters if x['word'] in (3, 6)))  # عَلَيْهِمْ: leen, not mad
        found = mads('098006')
        self.assertIn((f('فِى'), 'tabii'), found)
        self.assertIn((f('كَفَرُوا۟'), 'tabii'), found)
        ya = next(x for x in tajwid.letters(quran.ayah('098006')['text']) if x['char'] == 'ى')
        self.assertEqual(ya['target'], 'ي')
        silent = [x for x in tajwid.letters(quran.ayah('098006')['text']) if x['silent']]
        self.assertTrue(silent and not any(x['mad'] for x in silent))

    def test_target_spelling_and_confusables(self):
        letters = tajwid.letters(quran.ayah('001001')['text'])
        tokens, index = tajwid.target(letters)
        self.assertEqual(''.join(tokens), 'بسم|الله|الرحمان|الرحيم')
        self.assertEqual(len(tokens), len(index))
        self.assertEqual(sum(i is None for i in index), 3)
        self.assertEqual([x['char'] for x in letters if x['confusable']], ['س', 'ه', 'ح', 'ح'])


def posteriors(plan, vocab, rival=None):
    """plan: [(token, frames)]; rival: {token position: competitor char} made more likely there."""
    rows = []
    for k, (token, frames) in enumerate(plan):
        for _ in range(frames):
            p = np.full(len(vocab), .01/len(vocab))
            p[vocab[token]] = .9
            if rival and k in rival:
                p[vocab[token]], p[vocab[rival[k]]] = .2, .7
            rows.append(np.log(p/p.sum()))
    return np.array(rows)


VOCAB = {c: i for i, c in enumerate(['<pad>', '<unk>', '|'] + sorted(set('ءآأؤإئابةتثجحخدذرزسشصضطظعغفقكلمنهوىي')))}


class AlignTests(unittest.TestCase):
    def test_viterbi_recovers_planned_path(self):
        log_probs = posteriors([('<pad>', 1), ('ب', 2), ('<pad>', 1), ('س', 3)], VOCAB)
        path = align.viterbi(log_probs, [VOCAB['ب'], VOCAB['س']])
        self.assertEqual(path.tolist(), [0, 1, 1, 2, 3, 3, 3])
        self.assertEqual(align.segments(path, 2), [dict(start=1, end=4, emit=2), dict(start=4, end=7, emit=3)])

    def test_viterbi_needs_blank_between_repeats(self):
        log_probs = posteriors([('ل', 2)], VOCAB)
        with self.assertRaises(ValueError):
            align.viterbi(log_probs, [VOCAB['ل'], VOCAB['ل'], VOCAB['ل']])
        path = align.viterbi(posteriors([('ل', 1), ('<pad>', 1), ('ل', 1)], VOCAB), [VOCAB['ل'], VOCAB['ل']])
        self.assertEqual(path.tolist(), [1, 2, 3])

    def test_analyse_measures_mad_ratio_and_letter_evidence(self):
        text = quran.ayah('001004')['text']  # مَٰلِكِ يَوْمِ ٱلدِّينِ
        tokens, index = tajwid.target(tajwid.letters(text))
        frames = [6 if k == 1 else 2 for k in range(len(tokens))]  # dagger alef (mad) held 3x longer
        kaf = tokens.index('ك')
        log_probs = posteriors(list(zip(tokens, frames)), VOCAB, rival={kaf: 'ق'})
        result = align.analyse(text, log_probs=log_probs, vocab=VOCAB)
        self.assertEqual(result['tempo_frames'], 2)
        tabii = next(m for m in result['mads'] if m['type'] == 'tabii')
        self.assertEqual((tabii['frames'], tabii['ratio'], tabii['duration_ms']), (6, 3, 120))
        kaf_evidence = next(e for e in result['evidence'] if e['char'] == 'ك')
        self.assertLess(kaf_evidence['evidence'], 0)  # competitor ق more likely in that segment
        self.assertGreater(align.letter_score(result['evidence']), 0)

    def test_scores(self):
        found = [dict(letter=1, type='tabii', ratio=1.0), dict(letter=5, type='arid', ratio=9.0)]
        self.assertAlmostEqual(align.mad_score(found, {1: [2.0, 2.0, 1.9], 5: [2.0]}), np.log(2), places=3)
        self.assertIsNone(align.mad_score([dict(letter=5, type='arid', ratio=9.0)], {5: [2.0]}))
        self.assertIsNone(align.mad_score(found, {}))
        self.assertEqual(align.letter_score([dict(evidence=12.0), dict(evidence=-1.5)]), 1.5)
        self.assertIsNone(align.letter_score([]))

    def test_shorten_and_auc(self):
        signal = np.ones(16000, dtype=np.float32)
        short = evaluate_segments.shorten(signal, 200, 600)
        self.assertEqual(len(short), 16000 - 3200)  # crossfade overlaps, so exactly the cut is removed
        self.assertIsNone(evaluate_segments.shorten(signal, 200, 220))
        self.assertEqual(evaluate_segments.auc([3, 4], [1, 2]), 1)
        self.assertEqual(evaluate_segments.auc([1], [1]), .5)

    def test_experiment_accepts_new_methods(self):
        def clip(split, label, mad):
            return dict(split=split, label=label, error_types={'mad'} if label == 'incorrect' else set(),
                        scores=dict(stt=None, dtw=None, mad=mad, letters=None),
                        latency_ms=dict(stt=None, dtw=None, mad=900, letters=900))
        clips = [clip('validation', 'correct', .1), clip('validation', 'incorrect', .6),
                 clip('test', 'correct', .2), clip('test', 'incorrect', .5)]
        result = experiment.evaluate('mad', clips)
        self.assertEqual((result['status'], result['test']['recall'], result['latency_ms']['median']), ('ok', 1, 900))
        self.assertEqual(experiment.evaluate('letters', clips)['status'], 'insufficient_labels')


if __name__ == '__main__':
    unittest.main()
