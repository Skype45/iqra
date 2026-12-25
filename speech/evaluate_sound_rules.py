"""Sanity check of the ghunnah and qalqalah measurements on the reference library.

    python -m speech.evaluate_sound_rules [--root speech/dataset] [--probe]

Correct expert recitation only. For every reference recording: force-align (speech.align), find the
rule positions (speech.tajwid) and measure them (speech.sound_rules). Reported:

  * per rule type: duration ratio, nasal_db and voicing for ghunnah; closure, release (burst) and
    echo for qalqalah;
  * natural contrasts in the same recordings, which need no synthetic edit:
      ghunnah positions vs ن/م with a short vowel (no ghunnah expected): longer and at least as nasal?
      qalqalah letters vs other letters with sukun (no qalqalah expected): stronger release and echo?
    as AUC (chance that a rule position scores higher than a control; 0.5 = no separation).

--probe adds synthetic edits scored against the OTHER reciters of the same ayah:
  * shortened ghunnah: the middle half of one nasal segment is cut out, the audio is realigned and
    scored with sound_rules.ghunnah_score;
  * unreleased qalqalah: from the closure onwards the signal is replaced by the recording's own
    background noise, so there is no release; scored with sound_rules.qalqalah_score (release_db).
Both are compared with the unedited recordings (AUC). An edit is a crude stand-in for a learner's
mistake. None of this measures detection of real learner errors, which needs teacher labels.

Writes speech/output/sound_rules/<run>/ (CSV, summary.json).
"""
import argparse
import json
import statistics
import sys
import time
from collections import defaultdict
from pathlib import Path

from speech import align, manifest, quran, sound_rules
from speech.audio import AudioError, load
from speech.evaluate_segments import auc, shorten
from speech.experiment import ayah_id, write_csv

OUT = Path(__file__).parent/'output'/'sound_rules'


def stats(values):
    values = [v for v in values if v is not None]
    if not values:
        return None
    return dict(n=len(values), median=round(statistics.median(values), 3), min=round(min(values), 3),
                max=round(max(values), 3))


def summarise(nasal, nasal_controls, echo, echo_controls):
    types = lambda rows: sorted({r['type'] for r in rows})
    return dict(
        ghunnah={t: dict(murmur_found=sum(bool(g['murmur_ms']) for g in nasal if g['type'] == t),
                         murmur_ms=stats([g['murmur_ms'] for g in nasal if g['type'] == t and g['murmur_ms']]),
                         duration_ratio=stats([g['duration_ratio'] for g in nasal if g['type'] == t]),
                         nasal_db=stats([g['nasal_db'] for g in nasal if g['type'] == t])) for t in types(nasal)},
        nasal_controls=dict(murmur_found=sum(bool(g['murmur_ms']) for g in nasal_controls), n=len(nasal_controls),
                            murmur_ms=stats([g['murmur_ms'] for g in nasal_controls if g['murmur_ms']]),
                            duration_ratio=stats([g['duration_ratio'] for g in nasal_controls]),
                            nasal_db=stats([g['nasal_db'] for g in nasal_controls])),
        ghunnah_vs_controls_auc=dict(
            duration_ratio=auc([g['duration_ratio'] for g in nasal if g['duration_ratio'] is not None],
                               [g['duration_ratio'] for g in nasal_controls if g['duration_ratio'] is not None]),
            nasal_db=auc([g['nasal_db'] for g in nasal if g['nasal_db'] is not None],
                         [g['nasal_db'] for g in nasal_controls if g['nasal_db'] is not None])),
        qalqalah={t: dict(release_db=stats([q['release_db'] for q in echo if q['type'] == t]),
                          burst_db=stats([q['burst_db'] for q in echo if q['type'] == t]),
                          closure_db=stats([q['closure_db'] for q in echo if q['type'] == t]),
                          echo_ms=stats([q['echo_ms'] for q in echo if q['type'] == t])) for t in types(echo)},
        echo_controls=dict(release_db=stats([q['release_db'] for q in echo_controls]),
                           burst_db=stats([q['burst_db'] for q in echo_controls]),
                           echo_ms=stats([q['echo_ms'] for q in echo_controls])),
        qalqalah_vs_controls_auc=dict(
            release_db=auc([q['release_db'] for q in echo if q['release_db'] is not None],
                           [q['release_db'] for q in echo_controls if q['release_db'] is not None]),
            burst_db=auc([q['burst_db'] for q in echo if q['burst_db'] is not None],
                         [q['burst_db'] for q in echo_controls if q['burst_db'] is not None]),
            echo_ms=auc([q['echo_ms'] for q in echo if q['echo_ms'] is not None],
                        [q['echo_ms'] for q in echo_controls if q['echo_ms'] is not None])))


def references(results, ayah, exclude, key, field):
    """{letter: [field values]} from the other reciters' recordings of the ayah."""
    found = defaultdict(list)
    for name, (row, _, measured, _) in results.items():
        if ayah_id(row) == ayah and row['reciter'] != exclude:
            for item in measured[key]:
                if item[field] is not None:
                    found[item['letter']].append(item[field])
    return found


def probe(results):
    """Per-position probes: the edited position is compared with the same position in unedited
    recordings, each scored against the other reciters of the ayah."""
    rows = []
    for name, (row, aligned, measured, signal) in results.items():
        ayah, text = ayah_id(row), quran.ayah(ayah_id(row))['text']
        ref_g = references(results, ayah, row['reciter'], 'ghunnah', 'duration_ratio')
        ref_q = references(results, ayah, row['reciter'], 'qalqalah', 'release_db')
        for g in measured['ghunnah']:
            if not ref_g.get(g['letter']) or not g['murmur_ms']:
                continue
            plain = sound_rules.ghunnah_score([g], ref_g)
            cut = shorten(signal, g['murmur_start_ms'], g['murmur_end_ms'])
            edited = None
            if cut is not None:
                try:
                    found = sound_rules.measure(cut, text, align.analyse(text, cut))['ghunnah']
                    edited = sound_rules.ghunnah_score([x for x in found if x['letter'] == g['letter']], ref_g)
                except ValueError:
                    pass
            rows.append(dict(file=name, edit='shortened_ghunnah', letter=g['letter'], type=g['type'],
                             unedited=plain, edited=edited))
            break
        for q in measured['qalqalah']:
            if not ref_q.get(q['letter']):
                continue
            plain = sound_rules.qalqalah_score([q], ref_q)
            quiet = sound_rules.unreleased(signal, q['search_ms'], q['end_ms'], q['last'])
            edited = None
            if quiet is not None:
                found = sound_rules.measure(quiet, text, aligned)['qalqalah']
                edited = sound_rules.qalqalah_score([x for x in found if x['letter'] == q['letter']], ref_q)
            rows.append(dict(file=name, edit='unreleased_qalqalah', letter=q['letter'], type=q['type'],
                             last=q['last'], unedited=plain, edited=edited))
        print('probe', name)

    def report(edit, keep=lambda r: True):
        chosen = [r for r in rows if r['edit'] == edit and keep(r)]
        pairs = [r for r in chosen if r['edited'] is not None and r['unedited'] is not None]
        return dict(edits=len(pairs), auc=auc([r['edited'] for r in pairs], [r['unedited'] for r in pairs]),
                    edited_higher_than_own_original=sum(r['edited'] > r['unedited'] for r in pairs))
    return rows, dict(shortened_ghunnah=report('shortened_ghunnah'),
                      unreleased_qalqalah=report('unreleased_qalqalah'),
                      unreleased_qalqalah_kubra=report('unreleased_qalqalah', lambda r: r['last']),
                      unreleased_qalqalah_sughra=report('unreleased_qalqalah', lambda r: not r['last']))


def main(argv=None):
    parser = argparse.ArgumentParser(description='Ghunnah and qalqalah measurements on the reference library.')
    parser.add_argument('--root', type=Path, default=manifest.ROOT)
    parser.add_argument('--out', type=Path, default=OUT)
    parser.add_argument('--probe', action='store_true', help='Add the synthetic edits')
    args = parser.parse_args(argv)
    sys.stdout.reconfigure(encoding='utf-8')
    _, rows = manifest.load(args.root/'manifest.csv')
    results, tables = {}, defaultdict(list)
    for row in rows:
        if row['split'] != 'reference':
            continue
        path = args.root/row['file']
        try:
            signal, _ = load(str(path))
        except AudioError as error:
            print('skip', row['file'], error.code)
            continue
        text = quran.ayah(ayah_id(row))['text']
        aligned = align.cached(args.root/'cache', row['sha256'] or manifest.sha256(path), text, lambda s=signal: s)
        measured = sound_rules.measure(signal, text, aligned)
        results[row['file']] = (row, aligned, measured, signal)
        words = text.split()
        base = dict(file=row['file'], ayah_id=ayah_id(row), reciter=row['reciter'])
        for key in ('ghunnah', 'nasal_controls', 'qalqalah', 'echo_controls'):
            tables[key] += [dict(base, word_text=words[m['word']], **m) for m in measured[key]]
        print(ayah_id(row), row['reciter'], len(measured['ghunnah']), 'ghunnah', len(measured['qalqalah']), 'qalqalah')
    run = args.out/time.strftime('%Y%m%d-%H%M%S')
    run.mkdir(parents=True, exist_ok=True)
    for key, table in tables.items():
        write_csv(run/f'{key}.csv', table)
    summary = dict(kind='sanity check on correct reference recitations; not error detection',
                   version=sound_rules.VERSION, align_version=align.VERSION, recordings=len(results),
                   **summarise(tables['ghunnah'], tables['nasal_controls'], tables['qalqalah'], tables['echo_controls']))
    if args.probe:
        probes, summary['probes'] = probe(results)
        write_csv(run/'probes.csv', probes)
    (run/'summary.json').write_text(json.dumps(summary, ensure_ascii=False, indent=1), encoding='utf-8')
    print(json.dumps(summary, ensure_ascii=False, indent=1))
    print('->', run)
    return 0


if __name__ == '__main__':
    sys.exit(main())
