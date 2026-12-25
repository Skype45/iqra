"""Phase 5 tooling tests. Synthetic tones check software correctness only; they are not evidence."""
import csv
import json
import tempfile
import unittest
from pathlib import Path

import numpy as np
import soundfile as sf

from speech import acoustic, experiment, features, import_references, manifest, visualize


def tone(path, hz=220., seconds=1., rate=16000, channels=1, noise=0.):
    t = np.arange(int(seconds*rate))/rate
    x = .4*np.sin(2*np.pi*hz*t) + noise*np.random.default_rng(int(hz)).normal(size=len(t))
    x = np.stack([x]*channels, axis=1) if channels > 1 else x
    path.parent.mkdir(parents=True, exist_ok=True)
    sf.write(path, x, rate, subtype='PCM_16')
    return path


def row(**values):
    base = {c: '' for c in manifest.COLUMNS + manifest.EXTRA}
    base.update(surah='1', ayah='2', riwayah=manifest.RIWAYAH, label='correct', waqaf_context='waqaf',
                review_status='reviewed', reviewer_id='t01', consent='yes', split='train', speaker_id='p01')
    base.update(values)
    return base


class ManifestTests(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        self.root = Path(self.dir.name)
        tone(self.root/'participants/p01/a.wav', 220)
        tone(self.root/'participants/p02/b.wav', 330)

    def tearDown(self):
        self.dir.cleanup()

    def check(self, rows):
        for i, r in enumerate(rows, start=2):
            r['_line'] = i
        return {i['code'] for i in manifest.validate(self.root, rows)['issues'] if i['level'] == 'error'}

    def test_valid_rows_have_no_errors(self):
        rows = [row(file='participants/p01/a.wav'),
                row(file='participants/p02/b.wav', speaker_id='p02', split='test', label='incorrect',
                    error_type='mad', start_ms='100', end_ms='600')]
        self.assertEqual(self.check(rows), set())

    def test_errors_detected(self):
        cases = {
            'speaker_leakage': [row(file='participants/p01/a.wav'),
                                row(file='participants/p02/b.wav', split='test')],
            'invalid_ayah': [row(file='participants/p01/a.wav', ayah='8')],
            'segment_bounds': [row(file='participants/p01/a.wav', start_ms='500', end_ms='400')],
            'no_consent': [row(file='participants/p01/a.wav', consent='')],
            'correct_with_error': [row(file='participants/p01/a.wav', error_type='mad')],
            'file_missing': [row(file='participants/p09/none.wav')],
            'checksum_mismatch': [row(file='participants/p01/a.wav', sha256='0'*64)],
            'invalid_split': [row(file='participants/p01/a.wav', split='dev')],
            'missing_reviewer': [row(file='participants/p01/a.wav', reviewer_id='')],
            'outside_root': [row(file='../escape.wav')],
        }
        for code, rows in cases.items():
            with self.subTest(code=code):
                self.assertIn(code, self.check(rows))

    def test_segment_beyond_recording(self):
        self.assertIn('segment_bounds', self.check([row(file='participants/p01/a.wav', start_ms='0', end_ms='5000')]))

    def test_duplicate_and_corrupt_audio(self):
        (self.root/'participants/p03').mkdir()
        (self.root/'participants/p03/copy.wav').write_bytes((self.root/'participants/p01/a.wav').read_bytes())
        (self.root/'participants/p03/bad.wav').write_bytes(b'RIFF not really audio')
        codes = self.check([row(file='participants/p01/a.wav'),
                            row(file='participants/p03/copy.wav', speaker_id='p03'),
                            row(file='participants/p03/bad.wav', speaker_id='p03')])
        self.assertIn('duplicate_audio', codes)
        self.assertIn('corrupt_audio', codes)

    def test_unknown_label_is_allowed_and_kept_unknown(self):
        rows = [row(file='participants/p01/a.wav', label='unknown', review_status='unreviewed', reviewer_id='')]
        self.assertEqual(self.check(rows), set())
        self.assertEqual(manifest.clip_label(rows), 'unknown')
        self.assertEqual(manifest.clip_label([row(label='correct'), row(label='incorrect')]), 'incorrect')
        self.assertEqual(manifest.clip_label([row(label='correct'), row(label='unknown')]), 'unknown')

    def test_disagreement_and_orphans_are_warnings(self):
        rows = [row(file='participants/p01/a.wav'), row(file='participants/p01/a.wav', label='incorrect',
                                                        error_type='mad', reviewer_id='t02')]
        for i, r in enumerate(rows, start=2):
            r['_line'] = i
        result = manifest.validate(self.root, rows)
        codes = {i['code'] for i in result['issues'] if i['level'] == 'warning'}
        self.assertIn('label_disagreement', codes)
        self.assertIn('not_in_manifest', codes)  # b.wav exists but is not listed
        self.assertEqual(result['summary']['disagreements'], 1)

    def test_checksums_roundtrip(self):
        rows = [row(file='participants/p01/a.wav')]
        self.assertEqual(manifest.write_checksums(self.root, rows), 1)
        manifest.save(self.root/'manifest.csv', rows)
        columns, loaded = manifest.load(self.root/'manifest.csv')
        self.assertEqual(columns[:len(manifest.COLUMNS)], manifest.COLUMNS)
        self.assertEqual(loaded[0]['sha256'], manifest.sha256(self.root/'participants/p01/a.wav'))
        self.assertEqual(self.check(loaded), set())

    def test_example_manifest_uses_spec_columns(self):
        columns, rows = manifest.load(Path(manifest.__file__).parent/'metadata.example.csv')
        self.assertEqual(columns, manifest.COLUMNS + manifest.EXTRA)
        result = manifest.validate(self.root, rows, columns, audio=False)
        self.assertFalse([i for i in result['issues'] if i['level'] == 'error'])


class FeatureTests(unittest.TestCase):
    def test_mfcc_matches_service(self):
        signal = np.random.default_rng(3).normal(size=16000).astype(np.float32)*.1
        f = features.extract(signal)
        np.testing.assert_allclose(f['mfcc'], acoustic.features(signal)[1], rtol=1e-6, atol=1e-6)
        n = len(f['mfcc'])
        for key in ('log_mel', 'stft_db', 'delta', 'delta2', 'energy_db', 'pitch_hz', 'times_s'):
            self.assertEqual(len(f[key]), n, key)
        self.assertTrue(all(np.isfinite(f[k]).all() for k in f if k != 'pitch_hz'))

    def test_pitch_of_tone(self):
        t = np.arange(16000)/16000
        f0 = features.extract(.5*np.sin(2*np.pi*200*t))['pitch_hz']
        self.assertAlmostEqual(float(np.nanmedian(f0)), 200, delta=3)
        self.assertTrue(np.isnan(features.pitch(np.random.default_rng(1).normal(size=16000)*.01)).mean() > .5)

    def test_empty_signal_rejected(self):
        with self.assertRaises(ValueError):
            features.extract(np.array([]))

    def test_cache_is_versioned_and_reproducible(self):
        with tempfile.TemporaryDirectory() as folder:
            signal = np.random.default_rng(4).normal(size=8000)*.1
            calls = []
            first = features.cached(folder, 'abc', lambda: calls.append(1) or signal)
            second = features.cached(folder, 'abc', lambda: calls.append(1) or signal)
            self.assertEqual(len(calls), 1)
            np.testing.assert_array_equal(first['mfcc'], second['mfcc'])
            self.assertTrue((Path(folder)/features.VERSION/'config.json').is_file())

    def test_display_dtw_matches_service_distance(self):
        rng = np.random.default_rng(5)
        a, b = rng.normal(size=(60, 13)), rng.normal(size=(85, 13))
        _, path, cost = visualize.dtw_path(a, b)
        self.assertEqual(cost, acoustic.distance(a, b))
        self.assertEqual((path[0], path[-1]), ((0, 0), (59, 84)))


class ImportTests(unittest.TestCase):
    def test_import_from_dir_preserves_original_and_derives_untrimmed_wav(self):
        with tempfile.TemporaryDirectory() as folder:
            folder = Path(folder)
            source = tone(folder/'src/001002.wav', 300, seconds=1.5, rate=44100, channels=2)
            original_bytes = source.read_bytes()
            root = folder/'dataset'
            args = ['--ayat', '001002-001003', '--root', str(root), '--from-dir', str(folder/'src'),
                    '--reciter', 'Test Reciter', '--source', 'unit test', '--license', 'test only']
            self.assertEqual(import_references.main(args), 1)  # 001003 is missing -> reported as failed
            derived = root/'reference/001002/Test-Reciter.wav'
            info = sf.info(derived)
            self.assertEqual((info.samplerate, info.channels, info.subtype), (16000, 1, 'PCM_16'))
            self.assertEqual(info.frames, 24000)  # 1.5 s: resampled, not trimmed
            self.assertEqual((root/'reference/original/Test-Reciter/001002.wav').read_bytes(), original_bytes)
            meta = json.loads(derived.with_suffix('.json').read_text(encoding='utf-8'))
            self.assertEqual(meta['license'], 'test only')
            _, rows = manifest.load(root/'manifest.csv')
            self.assertEqual(len(rows), 1)
            self.assertEqual((rows[0]['split'], rows[0]['label'], rows[0]['review_status']),
                             ('reference', 'unknown', 'unreviewed'))
            self.assertEqual(rows[0]['sha256'], manifest.sha256(derived))
            import_references.main(args)  # idempotent: no duplicate row
            self.assertEqual(len(manifest.load(root/'manifest.csv')[1]), 1)

    def test_ayah_range(self):
        self.assertEqual(import_references.ayah_range('001006-001007,112001'), ['001006', '001007', '112001'])
        with self.assertRaises(ValueError):
            import_references.ayah_range('001007-002001')


def clip(split, label, stt, dtw, kinds=()):
    return dict(split=split, label=label, error_types=set(kinds), scores=dict(stt=stt, dtw=dtw),
                latency_ms=dict(stt=100, dtw=10))


class ExperimentTests(unittest.TestCase):
    def test_threshold_comes_from_validation_only(self):
        clips = [clip('validation', 'correct', 0, 1.0), clip('validation', 'correct', 0, 2.0),
                 clip('validation', 'incorrect', 2, 3.0), clip('validation', 'incorrect', 3, 4.0),
                 # The test split would prefer a threshold near 5; it must not be used.
                 clip('test', 'correct', 0, 4.5), clip('test', 'incorrect', 1, 6.0, ['mad'])]
        result = experiment.evaluate('dtw', clips)
        self.assertEqual(result['status'], 'ok')
        self.assertEqual(result['threshold'], 2.5)
        self.assertEqual((result['test']['tp'], result['test']['fp']), (1, 1))
        self.assertEqual(result['test_recall_by_error_type'], {'mad': dict(detected=1, total=1)})
        self.assertEqual(result['latency_ms']['median'], 10)

    def test_insufficient_labels(self):
        clips = [clip('validation', 'correct', 0, 1.0), clip('test', 'correct', 0, 1.0),
                 clip('test', 'incorrect', 2, 3.0)]
        result = experiment.evaluate('stt', clips)
        self.assertEqual(result['status'], 'insufficient_labels')
        self.assertNotIn('test', result)

    def test_rejections_and_unknown(self):
        clips = [clip('validation', 'correct', 0, 1.0), clip('validation', 'incorrect', 2, 3.0),
                 clip('test', 'correct', None, 1.0), clip('test', 'incorrect', 2, 3.0),
                 clip('test', 'unknown', 5, 9.0)]
        stt = experiment.evaluate('stt', clips)
        self.assertEqual(stt['status'], 'insufficient_labels')  # the only correct test clip was rejected
        self.assertEqual(stt['rejection_rate'], .5)
        self.assertEqual(stt['counts']['test'], dict(correct=1, incorrect=1, rejected=1))
        hybrid = experiment.evaluate('hybrid', clips)
        self.assertEqual(hybrid['status'], 'ok')
        self.assertEqual(hybrid['rejection_rate'], 0)
        self.assertEqual(hybrid['test']['recall'], 1)
        self.assertEqual(hybrid['latency_ms']['median'], 110)

    def test_error_rates(self):
        self.assertEqual(experiment.error_rates('قُلْ هُوَ ٱللَّهُ أَحَدٌ', 'قل هو الله احد'), (0, 0))
        wer, cer = experiment.error_rates('قُلْ هُوَ ٱللَّهُ أَحَدٌ', 'قل هو احد')
        self.assertEqual(wer, .25)
        self.assertGreater(cer, 0)

    def test_csv_writer_flattens_values(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder)/'x.csv'
            experiment.write_csv(path, [dict(a=1, kinds={'mad', 'ghunnah'}, scores=dict(stt=1))])
            with open(path, encoding='utf-8-sig') as f:
                self.assertEqual(next(csv.DictReader(f)), dict(a='1', kinds='ghunnah mad', scores='{"stt": 1}'))


@unittest.skipUnless(__import__('importlib').util.find_spec('matplotlib'), 'matplotlib not installed')
class VisualizeTests(unittest.TestCase):
    def test_figure_written_with_reference(self):
        with tempfile.TemporaryDirectory() as folder:
            folder = Path(folder)
            a, b = tone(folder/'a.wav', 220, noise=.02), tone(folder/'b.wav', 230, seconds=1.2, noise=.02)
            target = visualize.figure(a, '001002', 'unit test', b, folder/'plots')
            self.assertTrue(target.is_file() and target.stat().st_size > 10000)
            self.assertIn('_dtw', target.name)


if __name__ == '__main__':
    unittest.main()
