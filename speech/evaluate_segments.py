"""Sanity check of the segment measurements on the reference library (correct expert recitation only).

    python -m speech.evaluate_segments [--root speech/dataset] [--probe]

For every reference in the manifest: force-align, then report
  * mad duration ratios by expected type. Expectation from the rules: lazim (6 counts) longer than
    every tabii (2 counts) in the same recording; arid varies by the reciter's choice (2, 4 or 6);
  * letter evidence for the confusable pairs. On correct recitation the expected letter should win
    (evidence > 0); every negative value is a false alarm the measurement would raise.

--probe adds a synthetic shortened-mad probe: in each reference, the middle half of one natural (tabii)
mad segment is cut out (10 ms crossfade), the edited audio is realigned and scored with
speech.align.mad_score against the OTHER reciters of the same ayah, and compared with the unedited
recordings scored the same way (AUC: chance that an edited clip scores higher than an unedited one).
A cut is a crude stand-in for a learner's short mad.

This shows whether the measurements respond to textbook contrasts in correct recitation. It says
nothing about detecting learners' mistakes, which needs teacher-labelled recordings
(speech.experiment). Writes speech/output/segments/<run>/ (CSV, summary.json, plot).
"""
import argparse
import json
import statistics
import sys
import time
from collections import defaultdict
from pathlib import Path

from speech import align, manifest, quran
from speech.audio import AudioError, load
from speech.experiment import ayah_id, write_csv

OUT = Path(__file__).parent/'output'/'segments'


def shorten(signal, start_ms, end_ms, keep=.5, fade_ms=10):
    """Remove the middle (1-keep) of [start_ms, end_ms) with a short crossfade."""
    import numpy as np
    a, b = int(start_ms*16), int(end_ms*16)
    cut = int((b-a)*(1-keep))
    if cut < 2*fade_ms*16:
        return None
    left = a + (b-a-cut)//2
    right = left + cut
    fade = fade_ms*16
    ramp = np.linspace(1, 0, fade, dtype=np.float32)
    joined = signal[left-fade:left]*ramp + signal[right-fade:right]*ramp[::-1]
    return np.concatenate([signal[:left-fade], joined, signal[right:]])


def auc(positives, negatives):
    pairs = [(p > n) + .5*(p == n) for p in positives for n in negatives]
    return round(sum(pairs)/len(pairs), 3) if pairs else None


def probe(root, rows, results):
    """Shortened-mad probe. results: {file: (row, analyse result, signal)}."""
    by_ayah = defaultdict(list)
    for name, (row, result, _) in results.items():
        by_ayah[ayah_id(row)].append(name)
    baseline, edited, out = [], [], []
    for name, (row, result, signal) in results.items():
        ayah = ayah_id(row)
        others = defaultdict(list)
        for other in by_ayah[ayah]:
            if results[other][0]['reciter'] != row['reciter']:
                for m in results[other][1]['mads']:
                    if m['ratio']:
                        others[m['letter']].append(m['ratio'])
        score = align.mad_score(result['mads'], others)
        if score is not None:
            baseline.append(score)
        for m in result['mads']:
            if m['type'] != 'tabii':
                continue
            letter = next(x for x in result['letters'] if x.get('letter') == m['letter'])
            short = shorten(signal, letter['start_ms'], letter['end_ms'])
            if short is None:
                continue
            new = align.analyse(quran.ayah(ayah)['text'], short)
            value = align.mad_score(new['mads'], others)
            if value is None:
                continue
            edited.append(value)
            moved = next((x for x in new['mads'] if x['letter'] == m['letter']), None)
            out.append(dict(file=row['file'], ayah_id=ayah, reciter=row['reciter'], letter=m['letter'],
                            original_ratio=m['ratio'], edited_ratio=moved['ratio'] if moved else None,
                            baseline_score=score, edited_score=value))
            print('probe', ayah, row['reciter'], m['letter'], m['ratio'], '->', moved and moved['ratio'], value)
    shorter = sum(1 for r in out if r['edited_ratio'] is not None and r['edited_ratio'] < r['original_ratio'])
    return out, dict(probes=len(out), edited_mad_measured_shorter=shorter, auc=auc(edited, baseline),
                     unedited_recordings=len(baseline),
                     median_unedited_score=round(statistics.median(baseline), 3) if baseline else None,
                     median_edited_score=round(statistics.median(edited), 3) if edited else None)


def summarise(mads, evidence):
    by_type = defaultdict(list)
    for m in mads:
        by_type[m['type']].append(m['ratio'])
    per_recording = defaultdict(lambda: defaultdict(list))
    for m in mads:
        per_recording[m['file']][m['type']].append(m['ratio'])
    lazim_checks = [min(t['lazim']) > max(t['tabii']) for t in per_recording.values() if t['lazim'] and t['tabii']]
    pairs = defaultdict(list)
    for e in evidence:
        pairs[f"{e['char']}~{e['competitor']}"].append(e['evidence'])
    return dict(
        recordings=len({m['file'] for m in mads} | {e['file'] for e in evidence}),
        mad_ratio_by_type={k: dict(n=len(v), median=round(statistics.median(v), 2), min=min(v), max=max(v))
                           for k, v in sorted(by_type.items())},
        lazim_longer_than_every_tabii=dict(recordings=len(lazim_checks), yes=sum(lazim_checks)),
        letter_evidence={k: dict(n=len(v), expected_wins=sum(x > 0 for x in v), median=round(statistics.median(v), 2),
                                 min=min(v)) for k, v in sorted(pairs.items())},
        letter_false_alarms=dict(n=len(evidence), negative=sum(e['evidence'] <= 0 for e in evidence)))


NAMES = {'ح': 'ḥā', 'ه': 'hā', 'ع': 'ʿayn', 'ق': 'qāf', 'ك': 'kāf', 'ص': 'ṣād', 'س': 'sīn',
         'ء': 'hamza', 'أ': 'hamza', 'إ': 'hamza', 'ؤ': 'hamza', 'ئ': 'hamza', 'آ': 'hamza'}


def label(pair):
    # matplotlib does not shape Arabic, so plot labels use letter names.
    expected, rival = pair.split('~')
    return f"{NAMES.get(expected, expected)}\nvs {NAMES.get(rival.split('/')[0], rival)}"


def plot(path, mads, evidence):
    try:
        import matplotlib
        matplotlib.use('Agg')
        import matplotlib.pyplot as plt
    except ImportError:
        return None
    import numpy as np
    fig, (a, b) = plt.subplots(1, 2, figsize=(12, 4), constrained_layout=True)
    types = [t for t in ('tabii', 'munfasil', 'muttasil', 'arid', 'lazim', 'far_i') if any(m['type'] == t for m in mads)]
    for x, kind in enumerate(types):
        values = [m['ratio'] for m in mads if m['type'] == kind]
        a.plot(x + np.linspace(-.2, .2, len(values)), values, 'o', ms=3, color='#176b59')
    a.set_xticks(range(len(types)), types)
    a.set_yscale('log')
    a.set(ylabel='mad frames / median letter frames (log scale)', title='Expected mad duration, relative to tempo')
    pairs = sorted({f"{e['char']}~{e['competitor']}" for e in evidence})
    for x, pair in enumerate(pairs):
        values = [e['evidence'] for e in evidence if f"{e['char']}~{e['competitor']}" == pair]
        b.plot(x + np.linspace(-.2, .2, len(values)), values, 'o', ms=3, color='#176b59')
        neg = [v for v in values if v <= 0]
        b.plot(np.full(len(neg), x), neg, 'x', ms=6, color='#c0392b')
    b.axhline(0, color='#999', lw=.8)
    b.set_xticks(range(len(pairs)), [label(p) for p in pairs], fontsize=8)
    b.set(ylabel='log-posterior: expected - competitor', title='Letter evidence (x = false alarm on correct recitation)')
    fig.suptitle('Reference recordings (correct expert recitation, licences unverified): sanity check, not error detection',
                 fontsize=9)
    fig.savefig(path, dpi=110)
    plt.close(fig)
    return path


def main(argv=None):
    parser = argparse.ArgumentParser(description='Segment measurements on the reference library.')
    parser.add_argument('--root', type=Path, default=manifest.ROOT)
    parser.add_argument('--out', type=Path, default=OUT)
    parser.add_argument('--probe', action='store_true', help='Add the synthetic shortened-mad probe')
    args = parser.parse_args(argv)
    sys.stdout.reconfigure(encoding='utf-8')
    _, rows = manifest.load(args.root/'manifest.csv')
    mads, evidence, results = [], [], {}
    for row in rows:
        if row['split'] != 'reference':
            continue
        ayah = ayah_id(row)
        path = args.root/row['file']
        try:
            signal, _ = load(str(path))
        except AudioError as error:
            print('skip', row['file'], error.code)
            continue
        result = align.cached(args.root/'cache', row['sha256'] or manifest.sha256(path), quran.ayah(ayah)['text'],
                              lambda s=signal: s)
        results[row['file']] = (row, result, signal)
        words = quran.ayah(ayah)['text'].split()
        base = dict(file=row['file'], ayah_id=ayah, reciter=row['reciter'])
        mads += [dict(base, word_text=words[m['word']], **m) for m in result['mads']]
        evidence += [dict(base, word_text=words[e['word']], **e) for e in result['evidence']]
        print(ayah, row['reciter'], 'mads', [(m['type'], m['ratio']) for m in result['mads']])
    run = args.out/time.strftime('%Y%m%d-%H%M%S')
    run.mkdir(parents=True, exist_ok=True)
    write_csv(run/'mads.csv', mads)
    write_csv(run/'letter_evidence.csv', evidence)
    summary = dict(kind='sanity check on correct reference recitations; not error detection',
                   align_version=align.VERSION, **summarise(mads, evidence))
    if args.probe:
        probes, summary['shortened_mad_probe'] = probe(args.root, rows, results)
        write_csv(run/'mad_probe.csv', probes)
    (run/'summary.json').write_text(json.dumps(summary, ensure_ascii=False, indent=1), encoding='utf-8')
    plot(run/'segments.png', mads, evidence)
    print(json.dumps(summary, ensure_ascii=False, indent=1))
    print('->', run)
    return 0


if __name__ == '__main__':
    sys.exit(main())
