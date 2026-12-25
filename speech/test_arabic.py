"""Alignment and normalization tests. Text-only; they test software behaviour, not ASR accuracy."""
import unittest
from types import SimpleNamespace
from unittest.mock import patch

import numpy as np

from speech import arabic, asr, quran


def heard(text, start=0):
    return arabic.heard_letters([dict(char=c, start_ms=start+10*k, end_ms=start+10*k+10, probability=.5)
                                 for k, c in enumerate(text)])


def statuses(ayah_id, text):
    expected = quran.ayah(ayah_id)
    result = arabic.align_ayah(expected['text'], heard(text), expected['optional_basmala'])
    return [r['status'] for r in result['rows']], result


class TestFolding(unittest.TestCase):
    def test_letters_matches_app_norm(self):
        # norm() in public/app-state.js gives this for the Uthmani ayah 1:2.
        self.assertEqual(arabic.letters(quran.ayah('001002')['text']), 'الحمد لله رب العلمين')

    def test_spelling_variants_fold_together(self):
        pairs = [('ٱلْعَٰلَمِينَ', 'العالمين'), ('ٱلصِّرَٰطَ', 'الصراط'), ('مَٰلِكِ', 'مالك'),
                 ('ٱلضَّآلِّينَ', 'الضالين'), ('إِيَّاكَ', 'اياك'), ('ٱلرَّحْمَٰنِ', 'الرحمن')]
        for uthmani, plain in pairs:
            with self.subTest(plain=plain):
                self.assertEqual(arabic.folded(uthmani), arabic.folded(plain))

    def test_pause_marks_are_not_words(self):
        self.assertEqual(arabic.words('لَا رَيْبَ ۛ فِيهِ'), ['لَا', 'رَيْبَ', 'فِيهِ'])


class TestAlignment(unittest.TestCase):
    def test_exact_and_canonical_mapping(self):
        found, result = statuses('001002', 'الحمد لله رب العالمين')
        self.assertEqual(found, ['match']*4)
        self.assertEqual([r['expected'] for r in result['rows']], quran.ayah('001002')['words'])
        self.assertEqual([r['position'] for r in result['rows']], [1, 2, 3, 4])

    def test_asr_word_splits_and_merges_are_not_errors(self):
        found, _ = statuses('001005', 'إيا ك نعبد وإياكنستعين')
        self.assertEqual(found, ['match']*4)

    def test_omission(self):
        found, _ = statuses('001007', 'صراط الذين انعمت عليهم غير المغضوب عليهم ولا الضالين'.replace(' غير', ''))
        self.assertEqual(found.count('possible_omission'), 1)
        self.assertEqual(found[4], 'possible_omission')

    def test_substitution_and_uncertain(self):
        found, result = statuses('001002', 'الحمد لله رب الناس')
        self.assertEqual(found[:3], ['match']*3)
        self.assertEqual(found[3], 'possible_substitution')
        found, _ = statuses('001003', 'الرحمن الرحيب')
        self.assertEqual(found, ['match', 'uncertain'])

    def test_addition_between_words(self):
        found, result = statuses('001004', 'مالك يوم قل هو الدين')
        self.assertEqual(found, ['match', 'match', 'possible_addition', 'match'])
        extra = result['rows'][2]
        self.assertEqual((extra['position'], extra['after_position'], extra['heard']), (None, 2, 'قلهو'))

    def test_addition_at_end(self):
        found, result = statuses('001003', 'الرحمن الرحيم مالك')
        self.assertEqual(found, ['match', 'match', 'possible_addition'])
        self.assertEqual(result['rows'][-1]['after_position'], 2)

    def test_short_insertion_attaches_to_word(self):
        found, _ = statuses('001006', 'اهدنا الصراطي المستقيم')
        self.assertEqual(found, ['match', 'uncertain', 'match'])

    def test_empty_transcript_is_all_omissions(self):
        found, _ = statuses('001003', '')
        self.assertEqual(found, ['possible_omission']*2)

    def test_timing_and_probability(self):
        rows = arabic.align(['رَبِّ'], heard(' رب', start=500))[0]
        self.assertEqual((rows[0]['start_ms'], rows[0]['end_ms']), (510, 530))
        self.assertEqual(rows[0]['asr_probability'], .5)

    def test_optional_basmala(self):
        found, result = statuses('112001', 'بسم الله الرحمن الرحيم قل هو الله احد')
        self.assertTrue(result['basmala_recited'])
        self.assertEqual(found, ['match']*4)
        self.assertEqual([r['position'] for r in result['rows']], [1, 2, 3, 4])
        found, result = statuses('112001', 'قل هو الله احد')
        self.assertFalse(result['basmala_recited'])
        self.assertEqual(found, ['match']*4)

    def test_summary(self):
        _, result = statuses('001004', 'مالك يوم قل هو الدين')
        summary = arabic.summary(result['rows'])
        self.assertEqual((summary['expected_words'], summary['match'], summary['possible_addition']), (3, 3, 1))


class TestWhisperAdapter(unittest.TestCase):
    def test_word_timings_become_letter_timings(self):
        words = [SimpleNamespace(word=' الحمد', start=.1, end=.6, probability=.9),
                 SimpleNamespace(word=' لله', start=.7, end=1.0, probability=.8)]
        segment = SimpleNamespace(text=' الحمد لله', words=words)
        model = SimpleNamespace(transcribe=lambda audio, **options: ([segment], None))
        with patch.object(asr, 'load_whisper', return_value=model):
            result = asr.transcribe_whisper(np.zeros(1600), offset_ms=200)
        self.assertEqual(result['text'], 'الحمد لله')
        rows = arabic.align(['ٱلْحَمْدُ', 'لِلَّهِ'], arabic.heard_letters(result['chars']))[0]
        self.assertEqual([(r['status'], r['start_ms'], r['end_ms']) for r in rows],
                         [('match', 300, 800), ('match', 900, 1200)])
        self.assertEqual(rows[1]['asr_probability'], .8)


class TestQuranText(unittest.TestCase):
    def test_basmala_handling(self):
        self.assertEqual(len(quran.ayah('001001')['words']), 4)
        self.assertFalse(quran.ayah('001001')['optional_basmala'])
        self.assertTrue(quran.ayah('093001')['optional_basmala'])
        self.assertEqual(arabic.letters(quran.ayah('093001')['text']), 'والضحي')
        self.assertFalse(quran.ayah('009001')['optional_basmala'])

    def test_invalid(self):
        with self.assertRaises(KeyError):
            quran.ayah('001008')


if __name__ == '__main__':
    unittest.main()
