"""Participant sessions: pseudonymous registry, split assignment, ingest, withdrawal and progress.

    python -m speech.session add --consent-date 2027-01-10 [--group "age 18-25"]
    python -m speech.session ingest --speaker p001 --dir D:/sessions/p001 [--elicitation natural]
    python -m speech.session status
    python -m speech.session withdraw --speaker p001 --confirm

The registry speech/dataset/speakers.csv holds pseudonymous IDs only. Keep the list linking IDs to
real people, and the signed consent forms, outside the dataset (see docs/data-collection/).

Each speaker is assigned to train, validation or test when registered, before any recording or
tuning, and never moves. Assignment keeps the shares close to 60/20/20 within each optional
group (for example an age band or experience level), so the splits stay comparable.

Session files must be named <ayah_id>_take<n>.wav (or .mp3/.flac), e.g. 001002_take1.wav, or for
a letter drill letter_<name>_<harakah>_take<n>.wav, e.g. letter_tha_fathah_take1.wav (names in
speech.letter.NAMES; see docs/data-collection/letter_protocol.md). Ingest
keeps the original under participants/<id>/original/, derives a mono 16 kHz PCM16 WAV (resampled,
not trimmed), reports audio-quality problems and adds manifest rows with label=unknown and
review_status=unreviewed for blind teacher review (speech.annotate).
"""
import argparse
import csv
import re
import shutil
import sys
import time
from collections import Counter, defaultdict
from pathlib import Path

import soundfile as sf

from speech import coverage, letter, manifest, quran
from speech.audio import AudioError, load
from speech.import_references import derive

SPLIT_SHARES = dict(train=.6, validation=.2, test=.2)
PILOT = dict(speakers=20, ayat=7, takes=3)  # spec 03: 20 x 7 x 3 = 420 clips
LETTER_PILOT = dict(speakers=20, letters=29, harakat=3, takes=1)  # 87 clips, about 10 minutes per speaker
FIELDS = ['speaker_id', 'split', 'group', 'consent_date', 'consent_version', 'withdrawn', 'registered']
NAME = re.compile(r'^(\d{6})_take(\d+)\.(wav|mp3|flac)$', re.IGNORECASE)
LETTER_NAME = re.compile(r'^letter_([a-z]+)_(fathah|kasrah|dammah)_take(\d+)\.(wav|mp3|flac)$', re.IGNORECASE)


def registry(root):
    path = Path(root)/'speakers.csv'
    if not path.is_file():
        return []
    with open(path, encoding='utf-8-sig', newline='') as f:
        return [{k: (v or '').strip() for k, v in row.items()} for row in csv.DictReader(f)]


def save_registry(root, speakers):
    path = Path(root)/'speakers.csv'
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_suffix('.tmp')
    with open(temp, 'w', encoding='utf-8', newline='') as f:
        writer = csv.DictWriter(f, fieldnames=FIELDS, extrasaction='ignore')
        writer.writeheader()
        writer.writerows(speakers)
    temp.replace(path)


def assign_split(speakers, group=''):
    """Split with the largest shortfall against SPLIT_SHARES among active speakers of the same group."""
    active = [s for s in speakers if s['group'] == group and s['withdrawn'] != 'yes']
    counts = Counter(s['split'] for s in active)
    total = len(active) + 1
    return max(SPLIT_SHARES, key=lambda split: (SPLIT_SHARES[split]*total - counts[split],
                                                -list(SPLIT_SHARES).index(split)))


def add_speaker(root, consent_date, consent_version='v2', group=''):
    if not re.fullmatch(r'\d{4}-\d{2}-\d{2}', consent_date or ''):
        raise ValueError('consent date must be YYYY-MM-DD (the date the consent form was signed)')
    speakers = registry(root)
    number = max((int(s['speaker_id'][1:]) for s in speakers if re.fullmatch(r'p\d+', s['speaker_id'])), default=0)+1
    speaker = dict(speaker_id=f'p{number:03d}', split=assign_split(speakers, group), group=group,
                   consent_date=consent_date, consent_version=consent_version, withdrawn='no',
                   registered=time.strftime('%Y-%m-%d'))
    save_registry(root, speakers + [speaker])
    return speaker


def ingest(root, speaker_id, folder, elicitation='natural', session_date=None):
    """Returns dict(imported=[...], unchanged=[...], skipped=[(name, reason)], quality=[(file, issue)])."""
    root, folder = Path(root), Path(folder)
    speaker = next((s for s in registry(root) if s['speaker_id'] == speaker_id), None)
    if not speaker:
        raise ValueError(f'Unknown speaker {speaker_id}; register with "add" first')
    if speaker['withdrawn'] == 'yes':
        raise ValueError(f'{speaker_id} has withdrawn; their audio must not be added')
    if not speaker['consent_date']:
        raise ValueError(f'{speaker_id} has no recorded consent')
    if elicitation not in ('natural', 'scripted'):
        raise ValueError('elicitation must be natural or scripted')
    path = root/'manifest.csv'
    columns, rows = manifest.load(path) if path.is_file() else (manifest.COLUMNS + manifest.EXTRA, [])
    assessable = set(coverage.ayah_ids())
    report = dict(imported=[], unchanged=[], skipped=[], quality=[])
    session_date = session_date or time.strftime('%Y-%m-%d')
    for source in sorted(folder.iterdir()):
        match, drill = NAME.match(source.name), LETTER_NAME.match(source.name)
        if not match and not drill:
            if source.is_file():
                report['skipped'].append((source.name, 'name must be <ayah_id>_take<n>.wav or '
                                                       'letter_<name>_<harakah>_take<n>.wav'))
            continue
        if drill:
            name, harakah, take = drill.group(1).lower(), drill.group(2).lower(), int(drill.group(3))
            if name not in letter.NAMES:
                report['skipped'].append((source.name, 'unknown letter name; use one of ' + ' '.join(letter.NAMES)))
                continue
            if speaker['consent_version'] == 'v1':
                report['skipped'].append((source.name, 'consent v1 does not cover letter recordings; '
                                                       'the participant must sign v2 first'))
                continue
            ayah = None
            relative = f'participants/{speaker_id}/letter_{name}_{harakah}_take{take}.wav'
        else:
            ayah, take = match.group(1), int(match.group(2))
            try:
                quran.ayah(ayah)
            except (KeyError, ValueError):
                report['skipped'].append((source.name, 'no such ayah'))
                continue
            relative = f'participants/{speaker_id}/{ayah}_take{take}.wav'
        original = root/'participants'/speaker_id/'original'/source.name
        derived = root/relative
        existing = next((r for r in rows if r['file'] == relative), None)
        if existing and original.is_file() and manifest.sha256(original) == manifest.sha256(source):
            report['unchanged'].append(relative)
            continue
        if existing:
            report['skipped'].append((source.name, f'{relative} already exists with different audio; '
                                                   'use a new take number'))
            continue
        try:
            signal = derive(source.read_bytes())
        except ValueError as error:
            report['skipped'].append((source.name, f'not decodable ({error})'))
            continue
        original.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(source, original)
        sf.write(derived, signal, 16000, subtype='PCM_16')
        notes = []
        try:
            _, quality = load(str(derived))
            notes += [f'quality:{issue}' for issue in quality['issues']]
        except AudioError as error:
            notes.append(f'quality:{error.code}')
        if ayah and ayah not in assessable:
            notes.append('outside assessment coverage')
        report['quality'] += [(relative, n) for n in notes if n.startswith('quality:')]
        row = {c: '' for c in manifest.COLUMNS + manifest.EXTRA}
        row.update(riwayah=manifest.RIWAYAH, source=f'IQRA pilot session {session_date}; elicitation={elicitation}',
                   license=f"consented research use (consent {speaker['consent_version']})", split=speaker['split'],
                   file=relative, speaker_id=speaker_id, label='unknown', review_status='unreviewed',
                   sha256=manifest.sha256(derived), consent='yes', notes='; '.join(notes))
        if ayah:
            row.update(surah=str(int(ayah[:3])), ayah=str(int(ayah[3:])), waqaf_context='waqaf')
        else:
            char = letter.ALPHABET[letter.NAMES.index(name)]
            row.update(item=letter.item(char, harakah), expected_phoneme=char, waqaf_context='unknown')
        rows.append(row)
        report['imported'].append(relative)
    manifest.save(path, rows, columns)
    return report


def withdraw(root, speaker_id):
    """Delete a speaker's audio, manifest rows and cached features/transcripts; mark them withdrawn."""
    root = Path(root)
    speakers = registry(root)
    speaker = next((s for s in speakers if s['speaker_id'] == speaker_id), None)
    if not speaker:
        raise ValueError(f'Unknown speaker {speaker_id}')
    path = root/'manifest.csv'
    columns, rows = manifest.load(path) if path.is_file() else (manifest.COLUMNS + manifest.EXTRA, [])
    gone = [r for r in rows if r['speaker_id'] == speaker_id and r['split'] != 'reference']
    digests = {r['sha256'] for r in gone if r['sha256']}
    removed_cache = 0
    if (root/'cache').is_dir():
        for cached in (root/'cache').rglob('*'):
            if cached.is_file() and cached.name.split('.')[0] in digests:
                cached.unlink()
                removed_cache += 1
    folder = root/'participants'/speaker_id
    files = sum(1 for p in folder.rglob('*') if p.is_file()) if folder.is_dir() else 0
    if folder.is_dir():
        shutil.rmtree(folder)
    manifest.save(path, [r for r in rows if r not in gone], columns)
    speaker['withdrawn'] = 'yes'
    save_registry(root, speakers)
    return dict(rows=len(gone), files=files, cache=removed_cache)


def status(root):
    """Progress toward the pilot target and whether speech.experiment can produce numbers."""
    root = Path(root)
    speakers = [s for s in registry(root) if s['withdrawn'] != 'yes']
    _, rows = manifest.load(root/'manifest.csv') if (root/'manifest.csv').is_file() else ([], [])
    clips, letter_clips = defaultdict(list), defaultdict(list)
    for row in rows:
        if row['split'] != 'reference':
            (letter_clips if row['item'] else clips)[row['file']].append(row)
    per_split = {}
    for split in SPLIT_SHARES:
        group = [g for g in clips.values() if g[0]['split'] == split]
        labels = Counter(manifest.clip_label(g) for g in group)
        reviewers = Counter(len({r['reviewer_id'] for r in g if r['reviewer_id']}) for g in group)
        per_split[split] = dict(speakers=sum(s['split'] == split for s in speakers), clips=len(group),
                                correct=labels['correct'], incorrect=labels['incorrect'],
                                unknown=labels['unknown'], unreviewed=reviewers[0],
                                double_reviewed=sum(n for k, n in reviewers.items() if k >= 2))
    target = PILOT['speakers']*PILOT['ayat']*PILOT['takes']
    ready = all(per_split[s]['correct'] and per_split[s]['incorrect'] for s in ('validation', 'test'))
    letter_target = LETTER_PILOT['speakers']*LETTER_PILOT['letters']*LETTER_PILOT['harakat']*LETTER_PILOT['takes']
    letter_labels = Counter(manifest.clip_label(g) for g in letter_clips.values())
    letters = dict(clips=len(letter_clips), pilot_target=dict(LETTER_PILOT, clips=letter_target),
                   speakers=len({g[0]['speaker_id'] for g in letter_clips.values()}),
                   correct=letter_labels['correct'], incorrect=letter_labels['incorrect'],
                   unknown=letter_labels['unknown'],
                   per_letter=dict(sorted(Counter(g[0]['item'].split(':')[1] for g in letter_clips.values()).items())))
    return dict(speakers=len(speakers), withdrawn=sum(s['withdrawn'] == 'yes' for s in registry(root)),
                clips=len(clips), pilot_target=dict(PILOT, clips=target), splits=per_split, letters=letters,
                per_ayah=dict(sorted(Counter(f"{int(g[0]['surah']):03d}{int(g[0]['ayah']):03d}"
                                             for g in clips.values()).items())),
                experiment_ready=ready)


def main(argv=None):
    parser = argparse.ArgumentParser(description='Manage participant recording sessions.')
    parser.add_argument('--root', type=Path, default=manifest.ROOT)
    sub = parser.add_subparsers(dest='command', required=True)
    add = sub.add_parser('add', help='Register a pseudonymous speaker and assign a split')
    add.add_argument('--consent-date', required=True)
    add.add_argument('--consent-version', default='v2', help='v2 covers letter recordings')
    add.add_argument('--group', default='', help='Optional balancing group, e.g. an age band')
    take = sub.add_parser('ingest', help="Import a speaker's session folder")
    take.add_argument('--speaker', required=True)
    take.add_argument('--dir', type=Path, required=True)
    take.add_argument('--elicitation', default='natural', choices=('natural', 'scripted'))
    take.add_argument('--session-date')
    sub.add_parser('status', help='Progress toward the pilot target')
    out = sub.add_parser('withdraw', help="Delete a speaker's recordings and rows")
    out.add_argument('--speaker', required=True)
    out.add_argument('--confirm', action='store_true')
    args = parser.parse_args(argv)
    sys.stdout.reconfigure(encoding='utf-8')
    root = args.root
    root.mkdir(parents=True, exist_ok=True)
    try:
        if args.command == 'add':
            speaker = add_speaker(root, args.consent_date, args.consent_version, args.group)
            print(f"{speaker['speaker_id']} -> {speaker['split']}  (write this ID on the signed consent form; "
                  'keep the name list outside the dataset)')
        elif args.command == 'ingest':
            result = ingest(root, args.speaker, args.dir, args.elicitation, args.session_date)
            for name in result['imported']:
                print('imported ', name)
            for name, reason in result['skipped']:
                print('skipped  ', name, '-', reason)
            for name, issue in result['quality']:
                print('quality  ', name, issue)
            print(f"{len(result['imported'])} imported, {len(result['unchanged'])} unchanged, "
                  f"{len(result['skipped'])} skipped")
        elif args.command == 'withdraw':
            if not args.confirm:
                print(f'This permanently deletes every recording of {args.speaker}. Add --confirm to proceed.')
                return 1
            print(withdraw(root, args.speaker))
        else:
            s = status(root)
            print(f"speakers {s['speakers']} / {PILOT['speakers']} (withdrawn {s['withdrawn']}), "
                  f"clips {s['clips']} / {s['pilot_target']['clips']}")
            for split, v in s['splits'].items():
                print(f'  {split:10}', ', '.join(f'{k} {n}' for k, n in v.items()))
            print('  per ayah:', s['per_ayah'] or 'none')
            v = s['letters']
            print(f"letter clips {v['clips']} / {v['pilot_target']['clips']} from {v['speakers']} speakers: "
                  f"correct {v['correct']}, incorrect {v['incorrect']}, unknown {v['unknown']}")
            print('experiment can report numbers:', 'yes' if s['experiment_ready'] else
                  'no (validation and test each need teacher-labelled correct and incorrect clips)')
    except ValueError as error:
        print('error:', error)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
