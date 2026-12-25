"""Phase 6 data-collection workflow tests. Synthetic tones check software behaviour only."""
import csv
import tempfile
import unittest
from collections import Counter
from pathlib import Path

import numpy as np
import soundfile as sf

from speech import annotate, manifest, session


def tone(path, hz=220., seconds=1., rate=16000, channels=1, level=.4):
    t = np.arange(int(seconds*rate))/rate
    x = level*np.sin(2*np.pi*hz*t)
    sf.write(path, np.stack([x]*channels, axis=1) if channels > 1 else x, rate, subtype='PCM_16')


class Workflow(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        self.root = Path(self.dir.name)/'dataset'
        self.root.mkdir()
        self.inbox = Path(self.dir.name)/'session'
        self.inbox.mkdir()

    def tearDown(self):
        self.dir.cleanup()

    def rows(self):
        return manifest.load(self.root/'manifest.csv')[1]

    def record(self, speaker, names, hz=220.):
        folder = self.inbox/speaker
        folder.mkdir(exist_ok=True)
        for i, name in enumerate(names):
            tone(folder/name, hz + 10*i, rate=44100, channels=2)
        return session.ingest(self.root, speaker, folder, session_date='2027-01-10')

    def fill(self, sheet, labels):
        """labels: {file: [dict(label=..., error_type=..., word_position=...), ...]}"""
        with open(sheet, encoding='utf-8-sig', newline='') as f:
            entries = list(csv.DictReader(f))
        out = []
        for entry in entries:
            for finding in labels.get(entry['file'], [{}]):
                out.append(dict(entry, **finding))
        with open(sheet, 'w', encoding='utf-8-sig', newline='') as f:
            writer = csv.DictWriter(f, fieldnames=annotate.SHEET)
            writer.writeheader()
            writer.writerows(out)

    def test_split_assignment_is_balanced_and_fixed(self):
        splits = [session.add_speaker(self.root, '2027-01-10')['split'] for _ in range(20)]
        self.assertEqual(Counter(splits), dict(train=12, validation=4, test=4))
        self.assertEqual(splits[:5], ['train', 'validation', 'train', 'test', 'train'])
        self.assertEqual([s['split'] for s in session.registry(self.root)], splits)
        grouped = [session.add_speaker(self.root, '2027-01-10', group='beginner')['split'] for _ in range(5)]
        self.assertEqual(Counter(grouped), dict(train=3, validation=1, test=1))
        with self.assertRaises(ValueError):
            session.add_speaker(self.root, '10/01/2027')

    def test_ingest_derives_reports_and_is_idempotent(self):
        speaker = session.add_speaker(self.root, '2027-01-10')['speaker_id']
        folder = self.inbox/speaker
        folder.mkdir()
        tone(folder/'001002_take1.wav', rate=44100, channels=2)
        tone(folder/'001003_take1.wav', level=.0005)        # far too quiet
        tone(folder/'001009_take1.wav')                     # Al-Fatihah has 7 ayat
        (folder/'notes.txt').write_text('x')
        result = session.ingest(self.root, speaker, folder)
        self.assertEqual(result['imported'], [f'participants/{speaker}/001002_take1.wav',
                                              f'participants/{speaker}/001003_take1.wav'])
        self.assertEqual({name for name, _ in result['skipped']}, {'001009_take1.wav', 'notes.txt'})
        self.assertIn((f'participants/{speaker}/001003_take1.wav', 'quality:too_quiet'), result['quality'])
        info = sf.info(self.root/f'participants/{speaker}/001002_take1.wav')
        self.assertEqual((info.samplerate, info.channels, info.frames), (16000, 1, 16000))
        self.assertTrue((self.root/f'participants/{speaker}/original/001002_take1.wav').is_file())
        rows = self.rows()
        self.assertEqual({(r['label'], r['review_status'], r['consent'], r['split']) for r in rows},
                         {('unknown', 'unreviewed', 'yes', 'train')})
        check = manifest.validate(self.root, rows)
        self.assertFalse([i for i in check['issues'] if i['level'] == 'error'])
        self.assertEqual(len(session.ingest(self.root, speaker, folder)['unchanged']), 2)
        tone(folder/'001002_take1.wav', hz=500)  # different audio under an existing name
        again = session.ingest(self.root, speaker, folder)
        self.assertIn('001002_take1.wav', {name for name, _ in again['skipped']})
        self.assertEqual(len(self.rows()), 2)

    def test_unknown_or_withdrawn_speaker_cannot_ingest(self):
        with self.assertRaises(ValueError):
            session.ingest(self.root, 'p404', self.inbox)
        speaker = session.add_speaker(self.root, '2027-01-10')['speaker_id']
        self.record(speaker, ['001001_take1.wav', '001002_take1.wav'])
        (self.root/'cache'/'features-v1').mkdir(parents=True)
        digest = self.rows()[0]['sha256']
        (self.root/'cache'/'features-v1'/f'{digest}.npz').write_bytes(b'x')
        removed = session.withdraw(self.root, speaker)
        self.assertEqual((removed['rows'], removed['cache']), (2, 1))
        self.assertFalse((self.root/'participants'/speaker).exists())
        self.assertEqual(self.rows(), [])
        with self.assertRaises(ValueError):
            self.record(speaker, ['001003_take1.wav'])

    def test_blind_annotation_roundtrip_and_agreement(self):
        speakers = [session.add_speaker(self.root, '2027-01-10')['speaker_id'] for _ in range(4)]
        for i, speaker in enumerate(speakers):
            self.record(speaker, ['001002_take1.wav', '001005_take1.wav'], hz=200+50*i)
        files = sorted({r['file'] for r in self.rows()})
        sheet, count = annotate.export(self.root, 't01')
        self.assertEqual(count, 8)
        with open(sheet, encoding='utf-8-sig', newline='') as f:
            entries = list(csv.DictReader(f))
        self.assertEqual(list(entries[0]), annotate.SHEET)  # no transcript, status or score columns
        self.assertEqual(sorted(e['file'] for e in entries), files)
        self.assertIn('1:', entries[0]['words'])
        self.assertIn('<audio controls', sheet.with_suffix('.html').read_text(encoding='utf-8'))
        first, second = files[0], files[1]
        self.fill(sheet, {first: [dict(label='correct')],
                          second: [dict(label='incorrect', error_type='mad', word_position='2', severity='khafi', notes='short'),
                                   dict(label='incorrect', error_type='substitution', word_position='1')]})
        result = annotate.import_sheet(self.root, sheet, 't01')
        self.assertEqual((result['errors'], result['clips'], result['rows']), ([], 2, 3))
        rows = self.rows()
        by_file = {f: [r for r in rows if r['file'] == f] for f in files}
        self.assertEqual(manifest.clip_label(by_file[first]), 'correct')
        self.assertEqual(manifest.clip_label(by_file[second]), 'incorrect')
        self.assertEqual({r['reviewer_id'] for r in by_file[second]}, {'t01'})
        self.assertEqual(sorted(r['severity'] for r in by_file[second]), ['', 'khafi'])
        self.assertEqual(manifest.clip_label(by_file[files[2]]), 'unknown')  # not labelled yet
        self.assertFalse([i for i in manifest.validate(self.root, rows)['issues'] if i['level'] == 'error'])
        # t01's next export only contains clips t01 has not labelled.
        self.assertEqual(annotate.export(self.root, 't01')[1], 6)
        # A second, independent reviewer disagrees on the first clip.
        sheet2, _ = annotate.export(self.root, 't02')
        self.fill(sheet2, {first: [dict(label='incorrect', error_type='harakah', word_position='3')],
                           second: [dict(label='incorrect', error_type='mad', word_position='2')]})
        self.assertEqual(annotate.import_sheet(self.root, sheet2, 't02')['errors'], [])
        rows = self.rows()
        self.assertEqual(manifest.clip_label([r for r in rows if r['file'] == first]), 'unknown')  # disputed
        second_rows = [r for r in rows if r['file'] == second]
        self.assertEqual(manifest.clip_label(second_rows), 'incorrect')
        self.assertFalse(any('short' in r['notes'] for r in second_rows if r['reviewer_id'] == 't02'))
        report = annotate.agreement(rows, 't01', 't02')
        self.assertEqual((report['clips'], report['agreement']), (2, .5))
        self.assertEqual(report['error_type_overlap'], .5)
        warnings = {i['code'] for i in manifest.validate(self.root, rows)['issues']}
        self.assertIn('label_disagreement', warnings)

    def test_invalid_sheet_imports_nothing(self):
        speaker = session.add_speaker(self.root, '2027-01-10')['speaker_id']
        self.record(speaker, ['001002_take1.wav'])
        sheet, _ = annotate.export(self.root, 't01')
        name = self.rows()[0]['file']
        for bad in ([dict(label='incorrect')],                                         # no error_type
                    [dict(label='incorrect', error_type='mad', word_position='9')],   # 1:2 has 4 words
                    [dict(label='correct', error_type='mad')],
                    [dict(label='incorrect', error_type='mad', severity='major')],
                    [dict(label='wrong')],
                    [dict(label='correct'), dict(label='incorrect', error_type='mad')]):
            with self.subTest(bad=bad):
                annotate.export(self.root, 't01')
                self.fill(sheet, {name: bad})
                self.assertTrue(annotate.import_sheet(self.root, sheet, 't01')['errors'])
                self.assertEqual({r['label'] for r in self.rows()}, {'unknown'})
                sheet, _ = annotate.export(self.root, 't01')

    def test_kappa_and_status(self):
        c, i = 'correct', 'incorrect'
        self.assertEqual(annotate.kappa([(c, c), (c, i), (i, i), (i, i)]), .5)
        self.assertIsNone(annotate.kappa([(c, c), (c, c)]))
        self.assertFalse(session.status(self.root)['experiment_ready'])
        speakers = [session.add_speaker(self.root, '2027-01-10')['speaker_id'] for _ in range(5)]
        for n, speaker in enumerate(speakers):
            self.record(speaker, ['001002_take1.wav', '001003_take1.wav'], hz=200+40*n)
        sheet, _ = annotate.export(self.root, 't01')
        labels = {}
        for row in self.rows():
            if row['split'] in ('validation', 'test'):
                labels[row['file']] = ([dict(label='correct')] if row['ayah'] == '2' else
                                       [dict(label='incorrect', error_type='omission', word_position='1')])
        self.fill(sheet, labels)
        annotate.import_sheet(self.root, sheet, 't01')
        status = session.status(self.root)
        self.assertTrue(status['experiment_ready'])
        self.assertEqual(status['splits']['test'], dict(speakers=1, clips=2, correct=1, incorrect=1, unknown=0,
                                                        unreviewed=0, double_reviewed=0))
        self.assertEqual(status['pilot_target']['clips'], 420)


if __name__ == '__main__':
    unittest.main()
