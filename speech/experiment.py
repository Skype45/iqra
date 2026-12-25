"""Reproducible experiments on the dataset manifest (spec 04 step D and 07).

    python -m speech.experiment                        # STT-only vs MFCC+DTW vs hybrid, held-out speakers
    python -m speech.experiment --methods dtw
    python -m speech.experiment --reference-spread     # references only: same vs other ayah, across reciters

Error detection (participant clips labelled correct or incorrect by a teacher):
  stt     number of words the ASR word alignment does not mark "match" (higher = more likely error)
  dtw     minimum MFCC+DTW distance to the fixed local references of the ayah
  hybrid  error if stt >= its threshold OR dtw > its threshold
  mad     largest |log| deviation of a mad's duration ratio (speech.align) from the references'
          median at the same position; arid mads are skipped (their length is the reciter's choice)
  letters strongest evidence for a competitor letter at the confusable positions (speech.align)
  ghunnah  largest |log| deviation of a ghunnah's duration ratio from the references' median at the
          same position (speech.sound_rules)
  qalqalah largest qalqalah release deficit (dB) against the references' median at the same position
Thresholds are chosen on the validation split only (minimum false-positive rate + miss rate), then
applied unchanged to the test split. Train rows are not used yet (no trained model). A method
reports "insufficient_labels" instead of numbers unless both splits contain correct and incorrect
clips. Clips the method cannot score (unusable audio, empty transcript, missing reference) count
as rejections. Unknown labels are excluded, never treated as errors.

Reference spread is NOT error detection: it shows how far correct recitations of the same ayah by
different reciters are from each other compared with other ayat. It must not be quoted as
assessment accuracy.

Writes speech/output/experiments/<run>/: config.json, clips.csv, summary.csv, summary.json and
plots when matplotlib is installed. Transcripts and features are cached under <root>/cache/ by
file checksum and model/feature version, so identical inputs give identical results.
"""
import argparse
import csv
import json
import re
import statistics
import subprocess
import sys
import time
from collections import defaultdict
from pathlib import Path

import numpy as np

from speech import acoustic, align, arabic, features, manifest, quran, sound_rules
from speech.audio import AudioError, load
from speech.calibrate import metrics

OUT = Path(__file__).parent/'output'/'experiments'
METHODS = ('stt', 'dtw', 'hybrid', 'mad', 'letters', 'ghunnah', 'qalqalah')


def ayah_id(row):
    return f"{int(row['surah']):03d}{int(row['ayah']):03d}"


def levenshtein(a, b):
    previous = list(range(len(b)+1))
    for i, x in enumerate(a, 1):
        current = [i]
        for j, y in enumerate(b, 1):
            current.append(min(previous[j]+1, current[j-1]+1, previous[j-1]+(x != y)))
        previous = current
    return previous[-1]


def error_rates(expected, heard):
    """Folded WER and CER of a transcript against the canonical ayah text."""
    words_e, words_h = arabic.folded(expected).split(), arabic.folded(heard).split()
    letters_e, letters_h = ''.join(words_e), ''.join(words_h)
    return (levenshtein(words_e, words_h)/max(1, len(words_e)),
            levenshtein(letters_e, letters_h)/max(1, len(letters_e)))


# ---------------------------------------------------------------- evaluation (pure, unit-tested)

def candidates(values):
    values = sorted(set(values))
    if not values:
        return []
    return [values[0]-1e-6, *[(a+b)/2 for a, b in zip(values, values[1:])], values[-1]]


def balanced_error(m):
    return m['false_positive_rate'] + 1 - m['recall']


def predict(method, score, threshold):
    if method != 'hybrid':
        return score > threshold
    stt, dtw = score
    return (stt is not None and stt > threshold[0]) or (dtw is not None and dtw > threshold[1])


def confusion(method, clips, threshold):
    """Confusion counts and rates; reuses calibrate.metrics on the predicted hits."""
    pairs = [(float(predict(method, c['score'], threshold)), c['label'] == 'incorrect') for c in clips]
    return {k: round(v, 4) if isinstance(v, float) else v for k, v in metrics(pairs, .5).items()}


def scored(method, clip):
    if method == 'hybrid':
        stt, dtw = clip['scores']['stt'], clip['scores']['dtw']
        return None if stt is None and dtw is None else (stt, dtw)
    return clip['scores'][method]


def evaluate(method, clips):
    """clips: dicts with split, label, error_types, scores{stt,dtw}, latency_ms{stt,dtw}. Thresholds from validation."""
    split = {s: [dict(c, score=scored(method, c)) for c in clips if c['split'] == s and c['label'] != 'unknown']
             for s in ('validation', 'test')}
    usable = {s: [c for c in split[s] if c['score'] is not None] for s in split}
    result = dict(method=method, counts={s: dict(correct=sum(c['label'] == 'correct' for c in split[s]),
                                                 incorrect=sum(c['label'] == 'incorrect' for c in split[s]),
                                                 rejected=len(split[s])-len(usable[s])) for s in split})
    test = split['test']
    result['rejection_rate'] = round(1-len(usable['test'])/len(test), 4) if test else None
    parts = ('stt', 'dtw') if method == 'hybrid' else (method,)
    latencies = [sum(c['latency_ms'].get(k) or 0 for k in parts) for c in test]
    result['latency_ms'] = dict(median=round(statistics.median(latencies)) if latencies else None,
                                p90=round(float(np.percentile(latencies, 90))) if latencies else None)
    if any(len({c['label'] for c in usable[s]}) != 2 for s in usable):
        result['status'] = 'insufficient_labels'
        return result
    val = usable['validation']
    if method == 'hybrid':
        stt = candidates([c['score'][0] for c in val if c['score'][0] is not None]) or [np.inf]
        dtw = candidates([c['score'][1] for c in val if c['score'][1] is not None]) or [np.inf]
        options = [(a, b) for a in stt for b in dtw]
    else:
        options = candidates([c['score'] for c in val])
    threshold = min(options, key=lambda t: (balanced_error(confusion(method, val, t)), str(t)))
    result.update(status='ok', threshold=threshold, validation=confusion(method, val, threshold),
                  test=confusion(method, usable['test'], threshold))
    per_type = defaultdict(lambda: [0, 0])
    for clip in usable['test']:
        if clip['label'] == 'incorrect':
            hit = predict(method, clip['score'], threshold)
            for kind in clip['error_types'] or {'unspecified'}:
                per_type[kind][0] += hit
                per_type[kind][1] += 1
    result['test_recall_by_error_type'] = {k: dict(detected=d, total=t) for k, (d, t) in sorted(per_type.items())}
    return result


# ---------------------------------------------------------------- scoring real audio

class Scorer:
    def __init__(self, root, methods, rows):
        self.root, self.methods, self.refs = Path(root), methods, {}
        self.cache = self.root/'cache'
        self.library = defaultdict(list)
        for row in rows:
            if row['split'] == 'reference':
                self.library[ayah_id(row)].append(row)

    def references(self, ayah):
        """MFCCs of the manifest's reference rows for the ayah: a fixed library, no downloads."""
        if ayah not in self.refs:
            self.refs[ayah] = []
            for row in self.library[ayah]:
                try:
                    signal, _ = load(str(self.root/row['file']))
                except AudioError:
                    continue
                digest = row['sha256'] or manifest.sha256(self.root/row['file'])
                self.refs[ayah].append((row['file'], features.cached(self.cache, digest, lambda s=signal: s)['mfcc']))
        return self.refs[ayah]

    def reference_mads(self, ayah):
        """{letter index: [mad duration ratios]} over the reference rows of the ayah."""
        key = 'mads:' + ayah
        if key not in self.refs:
            ratios = defaultdict(list)
            for row in self.library[ayah]:
                try:
                    signal, _ = load(str(self.root/row['file']))
                    result = align.cached(self.cache, row['sha256'] or manifest.sha256(self.root/row['file']),
                                          quran.ayah(ayah)['text'], lambda s=signal: s)
                except (AudioError, OSError, RuntimeError, ImportError, ValueError):
                    continue
                for m in result['mads']:
                    if m['ratio']:
                        ratios[m['letter']].append(m['ratio'])
            self.refs[key] = dict(ratios)
        return self.refs[key]

    def reference_sounds(self, ayah):
        """({letter: [ghunnah duration ratios]}, {letter: [qalqalah release dB]}) over the references."""
        key = 'sounds:' + ayah
        if key not in self.refs:
            nasal, echo = defaultdict(list), defaultdict(list)
            text = quran.ayah(ayah)['text']
            for row in self.library[ayah]:
                try:
                    signal, _ = load(str(self.root/row['file']))
                    result = align.cached(self.cache, row['sha256'] or manifest.sha256(self.root/row['file']),
                                          text, lambda s=signal: s)
                except (AudioError, OSError, RuntimeError, ImportError, ValueError):
                    continue
                found = sound_rules.measure(signal, text, result)
                for g in found['ghunnah']:
                    if g['duration_ratio']:
                        nasal[g['letter']].append(g['duration_ratio'])
                for q in found['qalqalah']:
                    if q['release_db'] is not None:
                        echo[q['letter']].append(q['release_db'])
            self.refs[key] = (dict(nasal), dict(echo))
        return self.refs[key]

    def transcript(self, digest, signal, quality):
        from speech import asr
        model = asr.WHISPER_ID if asr.ENGINE == 'faster-whisper' else asr.WAV2VEC2_ID
        path = self.cache/('asr-' + re.sub(r'[^A-Za-z0-9]+', '-', model))/f'{digest}.json'
        if path.is_file():
            return json.loads(path.read_text(encoding='utf-8'))
        start = time.perf_counter()
        heard = asr.transcribe(signal, offset_ms=quality.get('leading_trim_ms', 0))
        heard['latency_ms'] = round((time.perf_counter()-start)*1000)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(heard, ensure_ascii=False), encoding='utf-8')
        return heard

    def clip(self, rows, digest):
        first = rows[0]
        ayah = ayah_id(first)
        clip = dict(file=first['file'], speaker_id=first['speaker_id'], split=first['split'], ayah_id=ayah,
                    label=manifest.clip_label(rows), error_types={r['error_type'] for r in rows if r['error_type']},
                    scores={m: None for m in METHODS if m != 'hybrid'},
                    latency_ms={m: None for m in METHODS if m != 'hybrid'}, notes=[])
        try:
            signal, quality = load(str(self.root/first['file']))
        except AudioError as error:
            clip['notes'].append('audio:' + error.code)
            return clip
        clip['duration_ms'] = quality['trimmed_duration_ms']
        if self.methods & {'stt', 'hybrid'}:
            try:
                heard = self.transcript(digest, signal, quality)
            except (OSError, RuntimeError, ImportError, ValueError) as error:
                clip['notes'].append(f'asr_unavailable:{type(error).__name__}')
                heard = None
            if heard and heard['text']:
                start = time.perf_counter()
                expected = quran.ayah(ayah)
                aligned = arabic.align_ayah(expected['text'], arabic.heard_letters(heard['chars']),
                                            expected['optional_basmala'])
                clip['scores']['stt'] = sum(r['status'] != 'match' for r in aligned['rows'])
                clip['latency_ms']['stt'] = heard['latency_ms'] + round((time.perf_counter()-start)*1000)
                clip['wer'], clip['cer'] = error_rates(expected['text'], heard['text'])
                clip['transcript'] = heard['text']
            elif heard:
                clip['notes'].append('empty_transcript')
        if self.methods & {'mad', 'letters', 'ghunnah', 'qalqalah'}:
            start = time.perf_counter()
            try:
                result = align.cached(self.cache, digest, quran.ayah(ayah)['text'], lambda: signal)
            except (OSError, RuntimeError, ImportError, ValueError) as error:
                clip['notes'].append(f'alignment_unavailable:{type(error).__name__}')
                result = None
            if result:
                elapsed = round((time.perf_counter()-start)*1000)
                clip['scores']['letters'] = align.letter_score(result['evidence'])
                clip['scores']['mad'] = align.mad_score(result['mads'], self.reference_mads(ayah))
                clip['latency_ms']['mad'] = clip['latency_ms']['letters'] = elapsed
                if self.methods & {'ghunnah', 'qalqalah'}:
                    found = sound_rules.measure(signal, quran.ayah(ayah)['text'], result)
                    nasal, echo = self.reference_sounds(ayah)
                    clip['scores']['ghunnah'] = sound_rules.ghunnah_score(found['ghunnah'], nasal)
                    clip['scores']['qalqalah'] = sound_rules.qalqalah_score(found['qalqalah'], echo)
                    clip['latency_ms']['ghunnah'] = clip['latency_ms']['qalqalah'] = elapsed
                if clip['scores']['mad'] is None:
                    clip['notes'].append('no_comparable_mad')
        if self.methods & {'dtw', 'hybrid'}:
            refs = self.references(ayah)
            if refs:
                start = time.perf_counter()
                mfcc = features.cached(self.cache, digest, lambda: signal)['mfcc']
                clip['scores']['dtw'] = min(acoustic.distance(mfcc, other) for _, other in refs)
                clip['latency_ms']['dtw'] = round((time.perf_counter()-start)*1000)
                clip['reference_ids'] = ' '.join(r for r, _ in refs)
            else:
                clip['notes'].append('reference_missing')
        return clip


def reference_spread(root, rows):
    """Leave-one-reciter-out distances between reference recordings of the manifest."""
    root = Path(root)
    refs = []
    for row in rows:
        if row['split'] != 'reference':
            continue
        try:
            signal, quality = load(str(root/row['file']))
        except AudioError as error:
            print('skip', row['file'], error.code)
            continue
        digest = row['sha256'] or manifest.sha256(root/row['file'])
        refs.append(dict(file=row['file'], ayah_id=ayah_id(row), reciter=row['reciter'],
                         duration_ms=quality['trimmed_duration_ms'],
                         mfcc=features.cached(root/'cache', digest, lambda s=signal: s)['mfcc']))
    out = []
    for ref in refs:
        best = {}
        for other in refs:
            if other['reciter'] == ref['reciter']:
                continue
            d = acoustic.distance(ref['mfcc'], other['mfcc'])
            if d < best.get(other['ayah_id'], (np.inf,))[0]:
                best[other['ayah_id']] = (d, other)
        same = best.pop(ref['ayah_id'], None)
        nearest = min(best.items(), key=lambda kv: kv[1][0], default=None)
        out.append(dict(file=ref['file'], ayah_id=ref['ayah_id'], reciter=ref['reciter'],
                        duration_ms=ref['duration_ms'],
                        same_ayah_min=same[0] if same else None,
                        same_ayah_duration_ratio=round(ref['duration_ms']/same[1]['duration_ms'], 3) if same else None,
                        other_ayah_min=nearest[1][0] if nearest else None,
                        nearest_other_ayah=nearest[0] if nearest else None,
                        same_closer=bool(same and nearest and same[0] < nearest[1][0])))
    return out


# ---------------------------------------------------------------- output

def git_commit():
    try:
        return subprocess.run(['git', 'rev-parse', '--short', 'HEAD'], capture_output=True, text=True,
                              cwd=Path(__file__).parent, timeout=10).stdout.strip() or None
    except OSError:
        return None


def write_csv(path, rows):
    names = []
    for row in rows:
        names += [k for k in row if k not in names]
    with open(path, 'w', encoding='utf-8-sig', newline='') as f:
        writer = csv.DictWriter(f, fieldnames=names)
        writer.writeheader()
        for row in rows:
            writer.writerow({k: (' '.join(sorted(v)) if isinstance(v, set) else
                                 json.dumps(v, ensure_ascii=False) if isinstance(v, (dict, list)) else v)
                             for k, v in row.items()})


def plot_scores(path, clips, methods):
    try:
        import matplotlib
        matplotlib.use('Agg')
        import matplotlib.pyplot as plt
    except ImportError:
        return None
    single = [m for m in methods if m != 'hybrid']
    fig, axes = plt.subplots(1, len(single), figsize=(5*len(single), 3.5), squeeze=False, constrained_layout=True)
    for ax, method in zip(axes[0], single):
        for x, (split, label) in enumerate([(s, l) for s in ('validation', 'test') for l in ('correct', 'incorrect')]):
            values = [c['scores'][method] for c in clips
                      if c['split'] == split and c['label'] == label and c['scores'][method] is not None]
            ax.plot(np.full(len(values), x) + np.linspace(-.15, .15, len(values)), values, 'o', ms=3,
                    color='#176b59' if label == 'correct' else '#c0392b')
        ax.set_xticks(range(4), ['val\ncorrect', 'val\nincorrect', 'test\ncorrect', 'test\nincorrect'])
        ax.set_title(f'{method} score by teacher label (n={sum(c["scores"][method] is not None for c in clips)})')
    fig.suptitle('Real participant clips; thresholds chosen on validation only', fontsize=9)
    fig.savefig(path, dpi=110)
    plt.close(fig)
    return path


def plot_spread(path, rows):
    try:
        import matplotlib
        matplotlib.use('Agg')
        import matplotlib.pyplot as plt
    except ImportError:
        return None
    ayat = sorted({r['ayah_id'] for r in rows})
    fig, ax = plt.subplots(figsize=(max(6, 1.1*len(ayat)), 3.8), constrained_layout=True)
    for x, ayah in enumerate(ayat):
        group = [r for r in rows if r['ayah_id'] == ayah]
        same = [r['same_ayah_min'] for r in group if r['same_ayah_min'] is not None]
        other = [r['other_ayah_min'] for r in group if r['other_ayah_min'] is not None]
        ax.plot(np.full(len(same), x-.12), same, 'o', ms=4, color='#176b59', label='same ayah' if not x else None)
        ax.plot(np.full(len(other), x+.12), other, 's', ms=4, color='#999', label='nearest other ayah' if not x else None)
    ax.set_xticks(range(len(ayat)), ayat)
    ax.set(ylabel='min MFCC+DTW distance to other reciters', xlabel='ayah')
    ax.legend(fontsize=8)
    ax.set_title('Reference spread across reciters: ayah discrimination, NOT error detection', fontsize=9)
    fig.savefig(path, dpi=110)
    plt.close(fig)
    return path


def main(argv=None):
    parser = argparse.ArgumentParser(description='Run reproducible IQRA experiments.')
    parser.add_argument('--root', type=Path, default=manifest.ROOT)
    parser.add_argument('--methods', default=','.join(METHODS))
    parser.add_argument('--reference-spread', action='store_true')
    parser.add_argument('--include-scripted', action='store_true',
                        help='Also evaluate clips recorded with described (scripted) errors; default: natural only')
    parser.add_argument('--out', type=Path, default=OUT)
    args = parser.parse_args(argv)
    sys.stdout.reconfigure(encoding='utf-8')
    methods = {m.strip() for m in args.methods.split(',') if m.strip()}
    if not methods <= set(METHODS):
        parser.error(f'methods: {", ".join(METHODS)}')
    path = args.root/'manifest.csv'
    if not path.is_file():
        print(f'No manifest at {path}. Import references and add participant rows first.')
        return 1
    columns, rows = manifest.load(path)
    check = manifest.validate(args.root, rows, columns)
    errors = [i for i in check['issues'] if i['level'] == 'error']
    if errors:
        for issue in errors[:20]:
            print('error', issue['line'], issue['code'], issue['file'], issue['message'])
        print(f'{len(errors)} manifest errors; fix them first (python -m speech.manifest).')
        return 1
    run = args.out/time.strftime('%Y%m%d-%H%M%S')
    run.mkdir(parents=True, exist_ok=True)
    config = dict(date=time.strftime('%Y-%m-%d %H:%M:%S'), git_commit=git_commit(), manifest=str(path),
                  manifest_sha256=manifest.sha256(path), feature_version=features.VERSION,
                  feature_config=features.CONFIG, taxonomy=manifest.TAXONOMY_VERSION,
                  threshold_rule='minimum (false-positive rate + miss rate) on validation; applied unchanged to test')
    if args.reference_spread:
        spread = reference_spread(args.root, rows)
        write_csv(run/'reference_spread.csv', spread)
        plot_spread(run/'reference_spread.png', spread)
        scored_rows = [r for r in spread if r['same_ayah_min'] is not None and r['other_ayah_min'] is not None]
        summary = dict(kind='reference spread (ayah discrimination across reciters, not error detection)',
                       references=len(spread), ayat=len({r['ayah_id'] for r in spread}),
                       same_ayah_closer=sum(r['same_closer'] for r in scored_rows), compared=len(scored_rows),
                       median_same_ayah=statistics.median([r['same_ayah_min'] for r in scored_rows]) if scored_rows else None,
                       median_nearest_other_ayah=statistics.median([r['other_ayah_min'] for r in scored_rows]) if scored_rows else None)
        (run/'config.json').write_text(json.dumps(dict(config, mode='reference_spread'), indent=1), encoding='utf-8')
        (run/'summary.json').write_text(json.dumps(summary, indent=1), encoding='utf-8')
        print(json.dumps(summary, indent=1))
        print('->', run)
        return 0
    groups = defaultdict(list)
    for row in rows:
        if row['split'] in ('validation', 'test') and row['consent'] == 'yes' and not row['item'] and (
                args.include_scripted or 'elicitation=scripted' not in row['source']):
            groups[row['file']].append(row)
    train = len({r['file'] for r in rows if r['split'] == 'train'})
    scorer = Scorer(args.root, methods, rows)
    clips = []
    for name, group in groups.items():
        digest = check['summary']['checksums'][(args.root/name).resolve()]
        clips.append(scorer.clip(group, digest))
        print(f"{clips[-1]['split']:10} {clips[-1]['label']:9} {name} {clips[-1]['scores']} {' '.join(clips[-1]['notes'])}")
    results = [evaluate(m, clips) for m in METHODS if m in methods]
    correct = [c for c in clips if c['label'] == 'correct' and 'wer' in c]
    asr_quality = dict(clips=len(correct),
                       wer=round(statistics.mean(c['wer'] for c in correct), 4) if correct else None,
                       cer=round(statistics.mean(c['cer'] for c in correct), 4) if correct else None,
                       note='folded text, teacher-labelled correct clips of validation and test')
    config.update(methods=sorted(methods), train_clips_unused=train, include_scripted=args.include_scripted,
                  align_version=align.VERSION,
                  references={a: [r for r, _ in v] for a, v in scorer.refs.items() if not a.startswith(('mads:', 'sounds:'))},
                  sound_rules_version=sound_rules.VERSION)
    write_csv(run/'clips.csv', [{k: v for k, v in c.items()} for c in clips])
    write_csv(run/'summary.csv', [dict(method=r['method'], status=r['status'], threshold=r.get('threshold'),
                                       **{f'test_{k}': v for k, v in (r.get('test') or {}).items()},
                                       rejection_rate=r['rejection_rate'], latency_median_ms=r['latency_ms']['median'])
                                  for r in results])
    (run/'summary.json').write_text(json.dumps(dict(results=results, asr_quality=asr_quality), indent=1,
                                               default=str), encoding='utf-8')
    (run/'config.json').write_text(json.dumps(config, indent=1, default=str), encoding='utf-8')
    plot_scores(run/'scores.png', clips, methods)
    print(json.dumps(dict(results=results, asr_quality=asr_quality), indent=1, default=str))
    if not clips:
        print('No consented validation/test clips in the manifest: nothing to evaluate yet.')
    print('->', run)
    return 0


if __name__ == '__main__':
    sys.exit(main())
