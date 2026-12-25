"""Blind teacher annotation: export sheets, import them into the manifest, measure agreement.

    python -m speech.annotate export --reviewer t01                 # annotations/t01_<date>.csv + .html
    python -m speech.annotate import speech/dataset/annotations/t01_2027-01-20.csv --reviewer t01
    python -m speech.annotate agreement --reviewers t01,t02

Sheets show only the recording, the ayah and its numbered words: never a transcript, word status,
distance or score from IQRA, so teacher labels stay independent of the system being evaluated.
Clip order is shuffled per reviewer. The HTML page next to the CSV plays each clip (open it from
the dataset folder); labels are typed into the CSV (Excel or LibreOffice, saved as CSV UTF-8).

One sheet row per clip. For several errors in one clip, copy the row once per error. Leave
label empty to skip a clip for now. See docs/data-collection/annotation_guide.md.

Letter drill clips (manifest item letter:<name>:<harakah>) show the prompted letter with its harakah
in place of the ayah. For them the teacher writes the letter actually heard in observed_phoneme
when it differs, and never a word_position.
"""
import argparse
import csv
import html
import random
import sys
import time
from collections import Counter, defaultdict
from pathlib import Path

from speech import letter, manifest, quran

SHEET = ['file', 'ayah_id', 'ayah_text', 'words', 'label', 'error_type', 'word_position', 'severity', 'start_ms',
         'end_ms', 'expected_phoneme', 'observed_phoneme', 'notes']


def ayah_id(row):
    return f"{int(row['surah']):03d}{int(row['ayah']):03d}"


def shown(row):
    """(id, Arabic text, numbered words) shown for a clip: the ayah, or the prompted letter."""
    drill = letter.parse_item(row['item'])
    if drill:
        return row['item'], letter.prompt(*drill), ''
    verse = quran.ayah(ayah_id(row))
    return ayah_id(row), verse['text'], ' '.join(f'{i}:{w}' for i, w in enumerate(verse['words'], 1))


def participant_clips(rows):
    clips = defaultdict(list)
    for row in rows:
        if row['split'] != 'reference':
            clips[row['file']].append(row)
    return clips


def export(root, reviewer, include_reviewed=False, seed=None):
    """Write annotations/<reviewer>_<date>.csv and .html. Returns (csv path, number of clips)."""
    root = Path(root)
    _, rows = manifest.load(root/'manifest.csv')
    clips = [name for name, group in participant_clips(rows).items()
             if include_reviewed or not any(r['reviewer_id'] == reviewer for r in group)]
    random.Random(seed if seed is not None else reviewer).shuffle(clips)
    folder = root/'annotations'
    folder.mkdir(parents=True, exist_ok=True)
    path = folder/f"{reviewer}_{time.strftime('%Y-%m-%d')}.csv"
    first = {r['file']: r for r in rows}
    entries = []
    for name in clips:
        item, text, words = shown(first[name])
        entries.append(dict(file=name, ayah_id=item, ayah_text=text, words=words))
    with open(path, 'w', encoding='utf-8-sig', newline='') as f:  # BOM so Excel shows Arabic correctly
        writer = csv.DictWriter(f, fieldnames=SHEET)
        writer.writeheader()
        writer.writerows(entries)
    items = '\n'.join(
        f'<li><p><b>{n}.</b> <code>{html.escape(e["file"])}</code> · {html.escape(e["ayah_id"])}</p>'
        f'<p class="ar" lang="ar" dir="rtl">{html.escape(e["ayah_text"])}</p>'
        f'<p class="ar" lang="ar" dir="rtl">{html.escape(e["words"])}</p>'
        f'<audio controls preload="none" src="../{html.escape(e["file"])}"></audio></li>'
        for n, e in enumerate(entries, 1))
    path.with_suffix('.html').write_text(f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>IQRA annotation {html.escape(reviewer)}</title>
<style>body{{font:15px system-ui;max-width:860px;margin:2em auto;padding:0 1em}}li{{margin:0 0 1.6em}}
.ar{{font-size:24px;line-height:1.9;margin:.2em 0}}audio{{width:100%}}</style></head><body>
<h1>Annotation sheet {html.escape(path.stem)}</h1>
<p>Listen to each recording and enter your judgement in <code>{html.escape(path.name)}</code>, same order.
IQRA's own analysis is deliberately not shown. Guide: docs/data-collection/annotation_guide.md.</p>
<ol style="list-style:none;padding:0">{items}</ol></body></html>''', encoding='utf-8')
    return path, len(entries)


def read_sheet(path):
    with open(path, encoding='utf-8-sig', newline='') as f:
        return [{k: (v or '').strip() for k, v in row.items() if k} for row in csv.DictReader(f)]


def import_sheet(root, path, reviewer, write=True):
    """Merge a filled sheet into the manifest. Returns dict(errors, clips, rows); writes only without errors."""
    root = Path(root)
    columns, rows = manifest.load(root/'manifest.csv')
    clips = participant_clips(rows)
    errors, findings = [], defaultdict(list)
    for line, entry in enumerate(read_sheet(path), start=2):
        if not entry.get('label'):
            continue
        name = entry.get('file', '')
        if name not in clips:
            errors.append(f'line {line}: {name} is not a participant clip in the manifest')
            continue
        if entry['label'] not in manifest.LABELS:
            errors.append(f"line {line}: label must be correct, incorrect or unknown (got {entry['label']!r})")
            continue
        if entry['label'] == 'incorrect' and entry.get('error_type', '') not in manifest.ERROR_TYPES:
            errors.append(f"line {line}: incorrect needs an error_type from {manifest.TAXONOMY_VERSION}: "
                          + ', '.join(manifest.ERROR_TYPES))
        if entry['label'] != 'incorrect' and any(entry.get(k) for k in ('error_type', 'word_position', 'severity')):
            errors.append(f"line {line}: error_type, word_position and severity only belong to incorrect rows")
        if entry.get('severity') and entry['severity'] not in manifest.SEVERITY:
            errors.append(f"line {line}: severity must be jali or khafi (or empty)")
        drill = letter.parse_item(clips[name][0]['item'])
        words = 0 if drill else len(quran.ayah(ayah_id(clips[name][0]))['words'])
        if drill and entry.get('word_position'):
            errors.append(f'line {line}: letter clips have no word_position')
        elif drill and entry.get('expected_phoneme', '') not in ('', drill[0]):
            errors.append(f'line {line}: expected_phoneme for this clip is {drill[0]}')
        elif entry.get('word_position') and not (entry['word_position'].isdigit()
                                               and 1 <= int(entry['word_position']) <= words):
            errors.append(f'line {line}: word_position must be 1 to {words}')
        if bool(entry.get('start_ms')) != bool(entry.get('end_ms')) or (
                entry.get('start_ms') and not (entry['start_ms'].isdigit() and entry['end_ms'].isdigit()
                                               and int(entry['start_ms']) < int(entry['end_ms']))):
            errors.append(f'line {line}: give whole-number start_ms < end_ms, or neither')
        findings[name].append(entry)
    for name, entries in findings.items():
        if len({e['label'] for e in entries}) > 1:
            errors.append(f'{name}: one reviewer gave different labels; use one label per clip '
                          '(several rows only for several errors)')
    if errors:
        return dict(errors=errors, clips=0, rows=0)
    added = 0
    for name, entries in findings.items():
        base = next((r for r in clips[name] if not r['reviewer_id']), clips[name][0])
        # Carry over only what ingest recorded (audio quality, coverage), never another reviewer's notes.
        ingest_notes = [n for n in base['notes'].split('; ') if n.startswith(('quality:', 'outside assessment'))]
        keep = [r for r in rows if not (r['file'] == name and r['reviewer_id'] in ('', reviewer))]
        rows[:] = keep
        for entry in entries:
            row = dict(base)
            row.update(label=entry['label'], error_type=entry.get('error_type', ''),
                       word_position=entry.get('word_position', ''), severity=entry.get('severity', ''),
                       start_ms=entry.get('start_ms', ''),
                       end_ms=entry.get('end_ms', ''),
                       expected_phoneme=entry.get('expected_phoneme', '') or (drill[0] if (drill := letter.parse_item(
                           base['item'])) else ''),
                       observed_phoneme=entry.get('observed_phoneme', ''), reviewer_id=reviewer,
                       review_status='reviewed',
                       notes='; '.join(ingest_notes + ([entry['notes']] if entry.get('notes') else [])))
            row.pop('_line', None)
            rows.append(row)
            added += 1
    if write:
        manifest.save(root/'manifest.csv', rows, columns)
    return dict(errors=[], clips=len(findings), rows=added)


def kappa(pairs):
    """Cohen's kappa for two raters over (label_a, label_b) pairs; None without variation."""
    if not pairs:
        return None
    labels = sorted({x for pair in pairs for x in pair})
    n = len(pairs)
    observed = sum(a == b for a, b in pairs)/n
    first, second = Counter(a for a, _ in pairs), Counter(b for _, b in pairs)
    expected = sum(first[k]*second[k] for k in labels)/(n*n)
    return None if expected == 1 else round((observed-expected)/(1-expected), 3)


def agreement(rows, a, b):
    """Clip-level agreement between two reviewers on clips both labelled correct or incorrect."""
    pairs, types = [], []
    for group in participant_clips(rows).values():
        mine = [r for r in group if r['reviewer_id'] == a]
        theirs = [r for r in group if r['reviewer_id'] == b]
        if not mine or not theirs:
            continue
        la, lb = manifest.reviewer_label(mine), manifest.reviewer_label(theirs)
        if 'unknown' in (la, lb):
            continue
        pairs.append((la, lb))
        if la == lb == 'incorrect':
            ta, tb = {r['error_type'] for r in mine}, {r['error_type'] for r in theirs}
            types.append(len(ta & tb)/len(ta | tb))
    table = Counter(pairs)
    return dict(clips=len(pairs), agreement=round(sum(x == y for x, y in pairs)/len(pairs), 3) if pairs else None,
                kappa=kappa(pairs), table={f'{x}/{y}': n for (x, y), n in sorted(table.items())},
                error_type_overlap=round(sum(types)/len(types), 3) if types else None)


def main(argv=None):
    parser = argparse.ArgumentParser(description='Blind teacher annotation workflow.')
    parser.add_argument('--root', type=Path, default=manifest.ROOT)
    sub = parser.add_subparsers(dest='command', required=True)
    out = sub.add_parser('export')
    out.add_argument('--reviewer', required=True)
    out.add_argument('--include-reviewed', action='store_true')
    back = sub.add_parser('import')
    back.add_argument('sheet', type=Path)
    back.add_argument('--reviewer', required=True)
    back.add_argument('--dry-run', action='store_true')
    agree = sub.add_parser('agreement')
    agree.add_argument('--reviewers', required=True, help='two reviewer IDs, e.g. t01,t02')
    args = parser.parse_args(argv)
    sys.stdout.reconfigure(encoding='utf-8')
    if not (args.root/'manifest.csv').is_file():
        print('No manifest yet: ingest recordings with python -m speech.session first.')
        return 1
    if args.command == 'export':
        path, count = export(args.root, args.reviewer, args.include_reviewed)
        print(f'{count} clips -> {path} (listen with {path.with_suffix(".html").name})')
    elif args.command == 'import':
        result = import_sheet(args.root, args.sheet, args.reviewer, write=not args.dry_run)
        for error in result['errors']:
            print('error', error)
        if result['errors']:
            print('Nothing imported. Fix the sheet and run again.')
            return 1
        print(f"{result['clips']} clips, {result['rows']} rows {'checked' if args.dry_run else 'imported'} "
              f'for {args.reviewer}')
    else:
        a, b = [x.strip() for x in args.reviewers.split(',')]
        _, rows = manifest.load(args.root/'manifest.csv')
        print(agreement(rows, a, b))
    return 0


if __name__ == '__main__':
    sys.exit(main())
