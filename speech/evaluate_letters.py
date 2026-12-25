"""Evaluate the single-letter check (speech.letter).

    python -m speech.evaluate_letters                  # teacher-labelled letter clips of the manifest
    python -m speech.evaluate_letters --probe          # syllables cut from the reference recitations

Labelled clips (manifest item letter:<name>:<harakah>, from python -m speech.session ingest and blind
teacher review): the score is -evidence (higher = competitor stronger). As in speech.experiment, a
threshold is chosen on the validation speakers only and applied unchanged to the test speakers, and
nothing is reported ("insufficient_labels") unless both splits have correct and incorrect clips. The
table of the PROVISIONAL states (clear / possible_confusion / unclear / unsupported) against the
teacher's label is reported too, so the thresholds shown in the app can be judged.

--probe needs no participants: every letter with a competitor and a short vowel (no shaddah) in the
reference recitations is cut out with one letter of context on each side (from the forced alignment)
and checked. These are correct expert syllables, so every possible_confusion is a false alarm and
every unclear a missed chance. It says nothing about catching learners' mistakes; and isolated
learner syllables sound different from letters cut out of continuous recitation.

Writes speech/output/letters/<run>/ (CSV and summary.json).
"""
import argparse
import json
import sys
import time
from collections import Counter, defaultdict
from pathlib import Path

from speech import align, letter, manifest, quran, tajwid
from speech.audio import AudioError, load
from speech.experiment import ayah_id, evaluate, write_csv

OUT = Path(__file__).parent/'output'/'letters'
VOWEL_NAMES = {tajwid.FATHA: 'fathah', tajwid.KASRA: 'kasrah', tajwid.DAMMA: 'dammah'}


def syllables(text, result):
    """(letter, harakah, start_ms, end_ms) for drillable letters in an aligned ayah, with context."""
    letters = tajwid.letters(text)
    rows = result['letters']
    for k, row in enumerate(rows):
        if 'letter' not in row:
            continue
        x = letters[row['letter']]
        if x['char'] not in letter.ALPHABET or x['harakah'] not in VOWEL_NAMES or x['shadda'] or x['silent']:
            continue
        if not letter.competitors(x['char']):
            continue
        start = rows[k-1]['start_ms'] if k else row['start_ms']
        end = rows[k+1]['end_ms'] if k+1 < len(rows) else row['end_ms']
        yield x['char'], VOWEL_NAMES[x['harakah']], start, end


def tally(results):
    by_letter = defaultdict(Counter)
    for r in results:
        by_letter[r['letter']][r['status']] += 1
    return {c: dict(n) for c, n in sorted(by_letter.items(), key=lambda kv: letter.ALPHABET.index(kv[0]))}


def probe(root, rows):
    results = []
    for row in rows:
        if row['split'] != 'reference':
            continue
        try:
            signal, _ = load(str(root/row['file']))
        except AudioError as error:
            print('skip', row['file'], error.code)
            continue
        text = quran.ayah(ayah_id(row))['text']
        aligned = align.cached(root/'cache', row['sha256'] or manifest.sha256(root/row['file']), text,
                               lambda s=signal: s)
        for char, harakah, start, end in syllables(text, aligned):
            out = letter.analyse(char, harakah, signal[start*16:end*16])
            results.append(dict(file=row['file'], reciter=row['reciter'], ayah_id=ayah_id(row), letter=char,
                                harakah=harakah, start_ms=start, end_ms=end, status=out['status'],
                                reason=out['reason'], evidence=out['evidence'], competitor=out['competitor'],
                                expected_peak=out['expected_peak'], strongest_other=out['strongest_other']))
            print(ayah_id(row), row['reciter'], char, harakah, out['status'], out['evidence'])
    counts = Counter(r['status'] for r in results)
    summary = dict(kind='probe on correct expert syllables cut from continuous recitation; '
                        'possible_confusion = false alarm; not learner error detection',
                   version=letter.VERSION, thresholds=letter.PROVISIONAL, syllables=len(results),
                   statuses=dict(counts), false_alarm_rate=round(counts['possible_confusion']/len(results), 4)
                   if results else None, by_letter=tally(results))
    return results, summary


def cached_check(root, digest, char, harakah, signal_fn):
    path = Path(root)/'cache'/letter.VERSION.replace('+', '_')/f'{digest}_{harakah}.json'
    if path.is_file():
        return json.loads(path.read_text(encoding='utf-8'))
    out = letter.analyse(char, harakah, signal_fn())
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(out, ensure_ascii=False), encoding='utf-8')
    return out


def labelled(root, rows, digests):
    groups = defaultdict(list)
    for row in rows:
        if row['item'] and row['split'] in ('validation', 'test') and row['consent'] == 'yes':
            groups[row['file']].append(row)
    clips = []
    for name, group in groups.items():
        char, harakah = letter.parse_item(group[0]['item'])
        clip = dict(file=name, speaker_id=group[0]['speaker_id'], split=group[0]['split'], letter=char,
                    harakah=harakah, label=manifest.clip_label(group),
                    observed={r['observed_phoneme'] for r in group if r['observed_phoneme']},
                    error_types={r['error_type'] for r in group if r['error_type']},
                    scores=dict(letter_check=None), latency_ms=dict(letter_check=None), status=None)
        try:
            signal, _ = load(str(root/name))
        except AudioError as error:
            clip['status'] = 'audio:' + error.code
            clips.append(clip)
            continue
        start = time.perf_counter()
        out = cached_check(root, digests[(root/name).resolve()], char, harakah, lambda s=signal: s)
        clip['latency_ms']['letter_check'] = round((time.perf_counter()-start)*1000)
        clip.update(status=out['status'], competitor=out['competitor'], evidence=out['evidence'])
        if out['evidence'] is not None and out['status'] != 'unsupported':
            clip['scores']['letter_check'] = -out['evidence']
        clips.append(clip)
        print(f"{clip['split']:10} {clip['label']:9} {name} {out['status']} {out['evidence']}")
    table = {split: {label: dict(Counter(c['status'] for c in clips if c['split'] == split and c['label'] == label))
                     for label in ('correct', 'incorrect')} for split in ('validation', 'test')}
    named = [c for c in clips if c['label'] == 'incorrect' and c['observed'] and c['status'] == 'possible_confusion']
    summary = dict(kind='teacher-labelled letter drill clips, held-out speakers', version=letter.VERSION,
                   provisional_thresholds=letter.PROVISIONAL, provisional_states_by_label=table,
                   competitor_matches_teacher=sum(c['competitor'] in c['observed'] for c in named),
                   competitor_named=len(named), result=evaluate('letter_check', clips))
    return clips, summary


def main(argv=None):
    parser = argparse.ArgumentParser(description='Evaluate the single-letter check.')
    parser.add_argument('--root', type=Path, default=manifest.ROOT)
    parser.add_argument('--out', type=Path, default=OUT)
    parser.add_argument('--probe', action='store_true', help='Expert syllables from the references instead')
    args = parser.parse_args(argv)
    sys.stdout.reconfigure(encoding='utf-8')
    path = args.root/'manifest.csv'
    if not path.is_file():
        print(f'No manifest at {path}.')
        return 1
    columns, rows = manifest.load(path)
    if args.probe:
        results, summary = probe(args.root, rows)
    else:
        check = manifest.validate(args.root, rows, columns)
        errors = [i for i in check['issues'] if i['level'] == 'error']
        if errors:
            for issue in errors[:20]:
                print('error', issue['line'], issue['code'], issue['file'], issue['message'])
            print(f'{len(errors)} manifest errors; fix them first (python -m speech.manifest).')
            return 1
        results, summary = labelled(args.root, rows, check['summary']['checksums'])
        if not results:
            print('No consented validation/test letter clips yet (see docs/data-collection/letter_protocol.md).')
    run = args.out/time.strftime('%Y%m%d-%H%M%S')
    run.mkdir(parents=True, exist_ok=True)
    write_csv(run/('probe.csv' if args.probe else 'clips.csv'), results)
    (run/'summary.json').write_text(json.dumps(summary, ensure_ascii=False, indent=1, default=str), encoding='utf-8')
    print(json.dumps(summary, ensure_ascii=False, indent=1, default=str))
    print('->', run)
    return 0


if __name__ == '__main__':
    sys.exit(main())
