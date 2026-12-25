"""Compare ASR engines for word alignment on published murattal recitations (presumed correct).

    python -m speech.evaluate_alignment --engine wav2vec2            # transcribe (slow), then align
    python -m speech.evaluate_alignment --engine wav2vec2 --cached   # re-align saved transcripts
    python -m speech.evaluate_alignment --engine faster-whisper --probe

Outputs in speech/output/: transcripts_<engine>.json, alignment_eval_<engine>.csv, probe_<engine>.csv.

1. Flag rate: every flagged word on a correct recitation is a false alarm *if* the published
   recitation is correct.
2. --probe (deleted-word probe): one interior word is cut out of each clip and the clip is
   transcribed again. A word counts as detected when the alignment flags it in any non-match status.
   Cut points come from the wav2vec2 alignment (transcripts_wav2vec2.json), so every engine is
   probed with identical audio. This is a synthetic edit, not a learner error; it tests whether an
   engine reports missing words or "auto-completes" memorized text.
No real learner errors are included, so neither number is the system's recall on learners.
Reference licences are unverified; use the output for internal evaluation only.
"""
import argparse
import csv
import json
import os
import statistics
import time
from pathlib import Path

from speech import arabic, coverage, quran
from speech.samples import RECITERS

OUT = Path(__file__).parent/'output'
# Reciters outside the comparison reference set, to avoid evaluating only on reference voices.
EXTRA = {'Al-Ghamdi': 'Ghamadi_40kbps', 'As-Sudais': 'Abdurrahmaan_As-Sudais_192kbps'}
CLIPS = {**RECITERS, **EXTRA}


def write_csv(path, rows):
    with path.open('w', newline='', encoding='utf-8-sig') as f:
        writer = csv.DictWriter(f, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)


def transcripts(engine, cached):
    path = OUT/f'transcripts_{engine}.json'
    if cached:
        return json.loads(path.read_text(encoding='utf-8'))
    from speech.asr import transcribe
    from speech.samples import online
    found = {}
    for name, directory in CLIPS.items():
        for ayah in coverage.ayah_ids():
            try:
                audio = online(ayah, directory)
            except Exception as error:  # network or decode failure: report and continue
                print('skip', name, ayah, type(error).__name__)
                continue
            start = time.perf_counter()
            result = transcribe(audio)
            result['seconds'] = round(time.perf_counter() - start, 2)
            result['audio_seconds'] = round(len(audio)/16000, 2)
            found[f'{name}|{ayah}'] = result
            print(name, ayah, f"{result['seconds']}s", result['text'])
    OUT.mkdir(exist_ok=True)
    path.write_text(json.dumps(found, ensure_ascii=False, indent=1), encoding='utf-8')
    return found


def align(ayah, result):
    expected = quran.ayah(ayah)
    return arabic.align_ayah(expected['text'], arabic.heard_letters(result['chars']), expected['optional_basmala'])


def flag_rate(engine, found):
    rows, words, flagged, letter_edits, letters, word_edits = [], 0, 0, 0, 0, 0
    status_totals, per_reciter = {}, {}
    for key, result in found.items():
        name, ayah = key.split('|')
        aligned = align(ayah, result)
        counts = arabic.summary(aligned['rows'])
        expected = arabic.folded(quran.ayah(ayah)['text'])
        ref_words, hyp_words = expected.split(), arabic.folded(result['text']).split()
        edits_w = arabic._edit_ops(ref_words, hyp_words)[0]
        n_flag = counts['expected_words'] - counts['match']
        words += counts['expected_words']
        flagged += n_flag
        letter_edits += aligned['edit_distance']
        letters += len(''.join(ref_words))
        word_edits += edits_w
        for status, n in counts.items():
            status_totals[status] = status_totals.get(status, 0) + n
        w, f = per_reciter.get(name, (0, 0))
        per_reciter[name] = (w + counts['expected_words'], f + n_flag)
        rows.append(dict(engine=engine, reciter=name, ayah=ayah, expected_words=counts['expected_words'],
                         flagged=n_flag, **{k: v for k, v in counts.items() if k != 'expected_words'},
                         folded_cer=round(aligned['edit_distance']/max(1, len(''.join(ref_words))), 3),
                         folded_wer=round(edits_w/max(1, len(ref_words)), 3),
                         asr_seconds=result.get('seconds'), audio_seconds=result.get('audio_seconds'),
                         transcript=result['text']))
    OUT.mkdir(exist_ok=True)
    write_csv(OUT/f'alignment_eval_{engine}.csv', rows)
    times = [r['asr_seconds'] for r in rows if r['asr_seconds'] is not None]
    print(f"[{engine}] clips {len(rows)} | words {words} | flagged {flagged} ({flagged/words:.1%}) | "
          f"folded CER {letter_edits/letters:.1%} | folded WER {word_edits/words:.1%}"
          + (f" | median ASR time {statistics.median(times):.1f}s" if times else ''))
    print('  by status:', {k: v for k, v in status_totals.items() if k != 'expected_words'})
    for name, (w, f) in per_reciter.items():
        print(f'  {name:12s} flagged {f}/{w} ({f/w:.0%})')


def probe_targets():
    """(key, word position, cut start ms, cut end ms) from the wav2vec2 alignment; deterministic."""
    base = json.loads((OUT/'transcripts_wav2vec2.json').read_text(encoding='utf-8'))
    targets = []
    for key, result in base.items():
        rows = [r for r in align(key.split('|')[1], result)['rows'] if r['position']]
        interior = [k for k in range(1, len(rows)-1) if rows[k]['status'] == 'match'
                    and all(rows[x]['start_ms'] is not None for x in (k-1, k, k+1))]
        if not interior:
            continue
        k = min(interior, key=lambda x: abs(x - (len(rows)-1)/2))
        # Cut halfway into the gaps on each side: CTC spikes are narrower than the spoken word.
        start = (rows[k-1]['end_ms'] + rows[k]['start_ms'])//2
        end = (rows[k]['end_ms'] + rows[k+1]['start_ms'])//2
        targets.append((key, rows[k]['position'], start, end))
    return targets


def probe(engine):
    import numpy as np
    from speech.asr import transcribe
    from speech.samples import online
    rows = []
    for key, position, start, end in probe_targets():
        name, ayah = key.split('|')
        audio = online(ayah, CLIPS[name])
        cut = np.concatenate([audio[:start*16], audio[end*16:]])
        aligned = align(ayah, transcribe(cut))['rows']
        words = {r['position']: r for r in aligned if r['position']}
        target = words[position]
        neighbours = [words[p]['status'] for p in (position-1, position+1)]
        rows.append(dict(engine=engine, reciter=name, ayah=ayah, position=position, word=target['expected'],
                         cut_ms=end-start, status=target['status'], detected=target['status'] != 'match',
                         neighbour_flags=sum(s != 'match' for s in neighbours),
                         transcript=' '.join(r['heard'] for r in aligned)))
        print(name, ayah, position, target['status'])
    write_csv(OUT/f'probe_{engine}.csv', rows)
    detected = sum(r['detected'] for r in rows)
    omissions = sum(r['status'] == 'possible_omission' for r in rows)
    print(f"[{engine}] deleted-word probe: {detected}/{len(rows)} detected ({detected/len(rows):.0%}); "
          f"{omissions} reported as possible_omission")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--engine', choices=['wav2vec2', 'faster-whisper'], default='wav2vec2')
    parser.add_argument('--cached', action='store_true', help='re-align saved transcripts only')
    parser.add_argument('--probe', action='store_true', help='also run the deleted-word probe')
    args = parser.parse_args()
    os.environ['IQRA_ASR_ENGINE'] = args.engine  # read by speech.asr at import
    found = transcripts(args.engine, args.cached)
    if not found:
        raise SystemExit('No transcripts')
    flag_rate(args.engine, found)
    if args.probe:
        probe(args.engine)


if __name__ == '__main__':
    main()
