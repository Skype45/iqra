"""Dataset manifest: the spec's columns, loading, checksums and validation.

    python -m speech.manifest                       # validate speech/dataset/manifest.csv
    python -m speech.manifest --write-checksums     # fill empty sha256 cells, then validate
    python -m speech.manifest --root D:/iqra-data --no-audio

Layout under the dataset root (kept out of git):
    reference/<ayah_id>/<reciter>.wav     derived mono 16 kHz PCM16 reference tracks
    reference/original/<reciter>/...      original downloads or copies, unchanged
    participants/...                      consented learner recordings (split by speaker)
    annotations/, cache/                  teacher annotations, versioned feature/transcript cache
    manifest.csv

One row per recording, or per labelled segment (start_ms/end_ms) when a recording has several
errors. Unknown labels stay "unknown": nothing is labelled incorrect just because it is not a
reference. Exits with status 1 when any error is found.
"""
import argparse
import csv
import hashlib
import sys
from collections import Counter, defaultdict
from pathlib import Path

import soundfile as sf

from speech import letter, quran

ROOT = Path(__file__).parent/'dataset'
COLUMNS = ['file', 'speaker_id', 'surah', 'ayah', 'riwayah', 'reciter', 'source', 'license', 'split', 'label',
           'error_type', 'start_ms', 'end_ms', 'expected_phoneme', 'observed_phoneme', 'waqaf_context',
           'reviewer_id', 'review_status']
# sha256: checksum of the file. consent: yes is required for participant rows. word_position: 1-based
# expected word a teacher's finding refers to (teachers mark words, not milliseconds). severity: jali
# (clear error, may change meaning) or khafi (subtle), optional, incorrect rows only. notes: free text.
# item: empty for ayah recordings; letter:<name>:<harakah> for a single-letter drill clip (speech.letter),
# which has no surah/ayah, uses expected_phoneme for the letter and observed_phoneme for what was heard.
EXTRA = ['sha256', 'consent', 'word_position', 'severity', 'notes', 'item']
SEVERITY = ('jali', 'khafi')
RIWAYAH = "Hafs 'an 'Asim"
SPLITS = ('train', 'validation', 'test')
LABELS = ('correct', 'incorrect', 'unknown')
REVIEW = ('unreviewed', 'reviewed', 'disputed')
WAQAF = ('waqaf', 'wasl', 'unknown')
# Label taxonomy v1. Other values are allowed but reported, so new classes are added deliberately.
TAXONOMY_VERSION = 'error-types-v1'
ERROR_TYPES = ('omission', 'addition', 'substitution', 'harakah', 'mad', 'ghunnah', 'qalqalah',
               'tafkhim_tarqiq', 'makhraj', 'waqaf', 'other')
AUDIO = ('.wav', '.mp3', '.flac', '.ogg')


def sha256(path):
    digest = hashlib.sha256()
    with open(path, 'rb') as f:
        for block in iter(lambda: f.read(1 << 20), b''):
            digest.update(block)
    return digest.hexdigest()


def load(path):
    """(columns, rows). Rows are dicts with every known column present; line numbers in '_line'."""
    with open(path, encoding='utf-8-sig', newline='') as f:
        reader = csv.DictReader(f)
        columns = list(reader.fieldnames or [])
        rows = []
        for line, row in enumerate(reader, start=2):
            row = {k: (v or '').strip() for k, v in row.items() if k is not None}
            for column in COLUMNS + EXTRA:
                row.setdefault(column, '')
            row['_line'] = line
            rows.append(row)
    return columns, rows


def save(path, rows, columns=None):
    """Write rows atomically, keeping the spec column order first and any extra columns after."""
    names = list(COLUMNS + EXTRA)
    for column in columns or []:
        if column not in names:
            names.append(column)
    path = Path(path)
    temp = path.with_suffix('.tmp')
    with open(temp, 'w', encoding='utf-8', newline='') as f:
        writer = csv.DictWriter(f, fieldnames=names, extrasaction='ignore')
        writer.writeheader()
        writer.writerows(rows)
    temp.replace(path)


def kind(row):
    return 'reference' if row['split'] == 'reference' else 'participant'


def reviewer_label(rows):
    """One reviewer's label for a recording: incorrect if any segment is, correct only if all are."""
    labels = {r['label'] for r in rows}
    if 'incorrect' in labels:
        return 'incorrect'
    return 'correct' if labels == {'correct'} else 'unknown'


def clip_label(rows):
    """Recording-level label over all reviewers. Reviewers who abstain (unknown) are ignored; if the
    others disagree the recording stays unknown, so disputed clips never enter an evaluation."""
    by_reviewer = defaultdict(list)
    for row in rows:
        by_reviewer[row['reviewer_id']].append(row)
    votes = {reviewer_label(group) for group in by_reviewer.values()} - {'unknown'}
    return votes.pop() if len(votes) == 1 else 'unknown'


def _int(value):
    try:
        return int(value)
    except ValueError:
        return None


def validate(root, rows, columns=COLUMNS, audio=True):
    """Return dict(issues=[...], summary={...}). Each issue: level (error|warning), line, file, code, message."""
    root = Path(root).resolve()
    issues = []

    def report(level, row, code, message):
        issues.append(dict(level=level, line=row['_line'] if row else None, file=row['file'] if row else '',
                           code=code, message=message))

    missing = [c for c in COLUMNS if c not in columns]
    if missing:
        report('error', None, 'missing_columns', 'Missing columns: ' + ', '.join(missing))
    surahs = quran.text()['text']
    checksums, durations, speaker_splits = {}, {}, defaultdict(set)
    by_sha = defaultdict(set)
    for row in rows:
        name = row['file']
        path = (root/name).resolve() if name else None
        if not name:
            report('error', row, 'missing_file_path', 'Empty file column.')
        elif not path.is_relative_to(root):
            report('error', row, 'outside_root', 'File must be inside the dataset root.')
            path = None
        elif kind(row) == 'reference' and not name.replace('\\', '/').startswith('reference/'):
            report('error', row, 'misplaced_reference', 'Reference rows must point under reference/.')
        elif kind(row) == 'participant' and not name.replace('\\', '/').startswith('participants/'):
            report('error', row, 'misplaced_participant', 'Participant rows must point under participants/.')
        surah, ayah = _int(row['surah']), _int(row['ayah'])
        drill = letter.parse_item(row['item'])
        if row['item'] and not drill:
            report('error', row, 'invalid_item', f"item must be empty or letter:<name>:<harakah> (got {row['item']!r}).")
        elif drill:
            if row['surah'] or row['ayah'] or row['word_position']:
                report('error', row, 'letter_with_ayah', 'Letter clips have no surah, ayah or word_position.')
            if row['expected_phoneme'] and row['expected_phoneme'] != drill[0]:
                report('error', row, 'expected_phoneme', f'expected_phoneme must be {drill[0]} for {row["item"]}.')
            if kind(row) == 'reference':
                report('error', row, 'letter_reference', 'Letter clips are participant recordings.')
        elif not surah or not 1 <= surah <= len(surahs) or not ayah or not 1 <= ayah <= len(surahs[surah-1]):
            report('error', row, 'invalid_ayah', f"No ayah {row['surah']}:{row['ayah']} in the Tanzil text.")
        if row['riwayah'] != RIWAYAH:
            report('warning', row, 'riwayah', f"Riwayah is '{row['riwayah']}', expected {RIWAYAH}.")
        if kind(row) == 'reference':
            if row['label'] not in ('unknown', 'correct'):
                report('error', row, 'reference_label', 'References are labelled unknown, or correct after review.')
            if row['label'] == 'correct' and row['review_status'] != 'reviewed':
                report('error', row, 'unreviewed_label', 'A correct label needs review_status=reviewed.')
            if not row['reciter'] or not row['source']:
                report('error', row, 'reference_metadata', 'References need reciter and source.')
            if not row['license']:
                report('error', row, 'missing_license', 'Record the licence, or "unverified".')
            elif row['license'] == 'unverified':
                report('warning', row, 'license_unverified', 'Licence unverified: internal research use only.')
        else:
            if not row['speaker_id']:
                report('error', row, 'missing_speaker', 'Participant rows need a pseudonymous speaker_id.')
            if row['split'] not in SPLITS:
                report('error', row, 'invalid_split', f"Split must be one of {', '.join(SPLITS)} (or reference).")
            else:
                speaker_splits[row['speaker_id']].add(row['split'])
            if row['consent'] != 'yes':
                report('error', row, 'no_consent', 'Participant audio needs consent=yes.')
            if row['label'] not in LABELS:
                report('error', row, 'invalid_label', f"Label must be one of {', '.join(LABELS)}.")
        if row['label'] == 'correct' and row['error_type']:
            report('error', row, 'correct_with_error', 'A correct row cannot have an error_type.')
        if row['label'] == 'incorrect' and not row['error_type']:
            report('warning', row, 'missing_error_type', 'Incorrect row without error_type.')
        if row['error_type'] and row['error_type'] not in ERROR_TYPES:
            report('warning', row, 'error_type_taxonomy', f"'{row['error_type']}' is not in {TAXONOMY_VERSION}.")
        if row['severity'] and (row['severity'] not in SEVERITY or row['label'] != 'incorrect'):
            report('error', row, 'severity', 'severity is jali or khafi, on incorrect rows only.')
        if row['review_status'] not in REVIEW:
            report('error', row, 'invalid_review_status', f"review_status must be one of {', '.join(REVIEW)}.")
        elif row['review_status'] == 'reviewed' and not row['reviewer_id']:
            report('error', row, 'missing_reviewer', 'Reviewed rows need a reviewer_id.')
        if row['waqaf_context'] not in WAQAF:
            report('warning', row, 'waqaf_context', f"waqaf_context should be one of {', '.join(WAQAF)}.")
        start, end = row['start_ms'], row['end_ms']
        if bool(start) != bool(end):
            report('error', row, 'segment_bounds', 'Give both start_ms and end_ms, or neither.')
        elif start and not (_int(start) is not None and _int(end) is not None and 0 <= _int(start) < _int(end)):
            report('error', row, 'segment_bounds', 'Need integer 0 <= start_ms < end_ms.')
        if row['word_position'] and not drill:
            position = _int(row['word_position'])
            try:
                count = len(quran.ayah(f'{surah:03d}{ayah:03d}')['words']) if surah and ayah else 0
            except KeyError:
                count = 0
            if position is None or not 1 <= position <= count:
                report('error', row, 'word_position', f'word_position must be 1 to {count} for this ayah.')
        if not path or not audio:
            continue
        if not path.is_file():
            report('error', row, 'file_missing', 'File not found.')
            continue
        if path not in checksums:
            checksums[path] = sha256(path)
            try:
                info = sf.info(str(path))
                durations[path] = round(info.frames*1000/info.samplerate)
                if not info.frames:
                    raise RuntimeError('empty')
            except (RuntimeError, OSError):
                durations[path] = None
        digest = checksums[path]
        by_sha[digest].add(name)
        if row['sha256'] and row['sha256'] != digest:
            report('error', row, 'checksum_mismatch', 'File changed since its checksum was recorded.')
        elif not row['sha256']:
            report('warning', row, 'no_checksum', 'No sha256 recorded (use --write-checksums).')
        if durations[path] is None:
            report('error', row, 'corrupt_audio', 'Audio could not be decoded.')
        elif end and _int(end) is not None and _int(end) > durations[path]:
            report('error', row, 'segment_bounds', f'end_ms beyond the recording ({durations[path]} ms).')
    for speaker, splits in speaker_splits.items():
        if len(splits) > 1:
            report('error', None, 'speaker_leakage', f"Speaker {speaker} appears in {', '.join(sorted(splits))}.")
    for digest, names in by_sha.items():
        if len(names) > 1:
            report('error', None, 'duplicate_audio', 'Identical audio in ' + ', '.join(sorted(names)))
    disagreements = 0
    recordings = defaultdict(lambda: defaultdict(list))
    for row in rows:
        if row['reviewer_id']:
            recordings[row['file']][row['reviewer_id']].append(row)
    for name, reviewers in recordings.items():
        for reviewer, group in reviewers.items():
            if {'correct', 'incorrect'} <= {r['label'] for r in group}:
                report('error', group[0], 'contradictory_labels', f'{reviewer} labelled this clip both correct and incorrect.')
        votes = {reviewer: reviewer_label(group) for reviewer, group in reviewers.items()}
        if len(set(votes.values()) - {'unknown'}) > 1:
            disagreements += 1
            report('warning', next(iter(reviewers.values()))[0], 'label_disagreement',
                   'Reviewers disagree: ' + ', '.join(f'{k} {v}' for k, v in sorted(votes.items()))
                   + '. The clip counts as unknown until resolved.')
    if audio and root.is_dir():
        listed = {(root/r['file']).resolve() for r in rows if r['file']}
        for folder in ('reference', 'participants'):
            for path in sorted((root/folder).rglob('*')) if (root/folder).is_dir() else []:
                if (path.suffix.lower() in AUDIO and path.resolve() not in listed
                        and 'original' not in path.relative_to(root).parts):
                    report('warning', None, 'not_in_manifest', f'{path.relative_to(root).as_posix()} is not listed.')
    clips = defaultdict(list)
    for row in rows:
        if kind(row) == 'participant':
            clips[row['file']].append(row)
    summary = dict(rows=len(rows), files=len({r['file'] for r in rows}),
                   references=Counter(f"{_int(r['surah']) or 0:03d}{_int(r['ayah']) or 0:03d}"
                                      for r in rows if kind(r) == 'reference'),
                   speakers={s: len({r['speaker_id'] for r in rows if r['split'] == s}) for s in SPLITS},
                   clips={s: dict(Counter(clip_label(g) for g in clips.values() if g[0]['split'] == s))
                          for s in SPLITS},
                   disagreements=disagreements,
                   errors=sum(i['level'] == 'error' for i in issues),
                   warnings=sum(i['level'] == 'warning' for i in issues),
                   checksums=checksums)
    return dict(issues=issues, summary=summary)


def write_checksums(root, rows):
    """Fill empty sha256 cells for files that exist. Returns the number filled."""
    filled = 0
    for row in rows:
        path = Path(root)/row['file']
        if row['file'] and not row['sha256'] and path.is_file():
            row['sha256'] = sha256(path)
            filled += 1
    return filled


def main(argv=None):
    parser = argparse.ArgumentParser(description='Validate the IQRA dataset manifest.')
    parser.add_argument('--root', type=Path, default=ROOT)
    parser.add_argument('--manifest', type=Path, help='Default: <root>/manifest.csv')
    parser.add_argument('--write-checksums', action='store_true')
    parser.add_argument('--no-audio', action='store_true', help='Skip file, checksum and decoding checks')
    args = parser.parse_args(argv)
    sys.stdout.reconfigure(encoding='utf-8')
    path = args.manifest or args.root/'manifest.csv'
    if not path.is_file():
        print(f'No manifest at {path}. Start from speech/metadata.example.csv.')
        return 1
    columns, rows = load(path)
    if args.write_checksums:
        print('checksums filled:', write_checksums(args.root, rows))
        save(path, rows, columns)
    result = validate(args.root, rows, columns, audio=not args.no_audio)
    for issue in result['issues']:
        where = f"line {issue['line']}" if issue['line'] else 'manifest'
        print(f"{issue['level']:7} {where:9} {issue['code']:20} {issue['file']} {issue['message']}")
    s = result['summary']
    print(f"\n{s['rows']} rows, {s['files']} files, {sum(s['references'].values())} reference rows "
          f"over {len(s['references'])} ayat")
    print('speakers per split:', s['speakers'], '| clips per split:', s['clips'])
    print(f"label disagreements: {s['disagreements']} | errors: {s['errors']} | warnings: {s['warnings']}")
    return 1 if s['errors'] else 0


if __name__ == '__main__':
    sys.exit(main())
