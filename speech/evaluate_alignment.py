"""Measure ASR error and word-flag rates on recitations presumed correct (published murattal tracks).

    python -m speech.evaluate_alignment                 # transcribe (slow), then align
    python -m speech.evaluate_alignment --cached        # re-align saved transcripts only

Writes speech/output/alignment_eval.csv and transcripts.json. Every flagged word on these recordings
is a false alarm *if* the published recitation is correct, so the flag rate is an upper bound on
specificity problems. It says nothing about recall: no incorrect recitations are included. Reference
licences are unverified; use the output for internal evaluation only.
"""
import argparse
import csv
import json
import os
from pathlib import Path

from speech import arabic, coverage, quran
from speech.samples import RECITERS

OUT = Path(__file__).parent/'output'
# Reciters outside the comparison reference set, to avoid evaluating only on reference voices.
EXTRA = {'Al-Ghamdi': 'Ghamadi_40kbps', 'As-Sudais': 'Abdurrahmaan_As-Sudais_192kbps'}


def transcripts(cached):
    path = OUT/'transcripts.json'
    if cached:
        return json.loads(path.read_text(encoding='utf-8'))
    from speech.asr import transcribe
    from speech.samples import online
    found = {}
    for name, directory in {**RECITERS, **EXTRA}.items():
        for ayah in coverage.ayah_ids():
            try:
                result = transcribe(online(ayah, directory))
            except Exception as error:  # report and continue; network or decode failures
                print('skip', name, ayah, type(error).__name__)
                continue
            found[f'{name}|{ayah}'] = result
            print(name, ayah, result['text'])
    OUT.mkdir(exist_ok=True)
    path.write_text(json.dumps(found, ensure_ascii=False, indent=1), encoding='utf-8')
    return found


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--cached', action='store_true')
    args = parser.parse_args()
    rows, totals = [], dict(words=0, flagged=0, letter_edits=0, letters=0, word_edits=0)
    status_totals = {}
    for key, result in transcripts(args.cached).items():
        name, ayah = key.split('|')
        expected = quran.ayah(ayah)
        aligned = arabic.align_ayah(expected['text'], arabic.heard_letters(result['chars']),
                                    expected['optional_basmala'])
        counts = arabic.summary(aligned['rows'])
        ref_letters = ''.join(arabic.folded(expected['text']).split())
        ref_words, hyp_words = arabic.folded(expected['text']).split(), arabic.folded(result['text']).split()
        word_edits = arabic._edit_ops(ref_words, hyp_words)[0]
        flagged = counts['expected_words'] - counts['match']
        totals['words'] += counts['expected_words']
        totals['flagged'] += flagged
        totals['letter_edits'] += aligned['edit_distance']
        totals['letters'] += len(ref_letters)
        totals['word_edits'] += word_edits
        for status, n in counts.items():
            status_totals[status] = status_totals.get(status, 0) + n
        rows.append(dict(reciter=name, ayah=ayah, expected_words=counts['expected_words'], flagged=flagged,
                         **{k: counts[k] for k in counts if k != 'expected_words'},
                         folded_cer=round(aligned['edit_distance']/max(1, len(ref_letters)), 3),
                         folded_wer=round(word_edits/max(1, len(ref_words)), 3), transcript=result['text']))
    if not rows:
        raise SystemExit('No transcripts')
    OUT.mkdir(exist_ok=True)
    with (OUT/'alignment_eval.csv').open('w', newline='', encoding='utf-8-sig') as f:
        writer = csv.DictWriter(f, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)
    print(f"clips {len(rows)} | words {totals['words']} | flagged {totals['flagged']} "
          f"({totals['flagged']/totals['words']:.1%}) | folded CER {totals['letter_edits']/totals['letters']:.1%} "
          f"| folded WER {totals['word_edits']/totals['words']:.1%}")
    print('by status:', {k: v for k, v in status_totals.items() if k != 'expected_words'})
    by_reciter = {}
    for r in rows:
        w, f_ = by_reciter.get(r['reciter'], (0, 0))
        by_reciter[r['reciter']] = (w + r['expected_words'], f_ + r['flagged'])
    for name, (w, f_) in by_reciter.items():
        print(f'  {name:12s} flagged {f_}/{w} ({f_/w:.0%})')
    print('written', OUT/'alignment_eval.csv')


if __name__ == '__main__':
    os.environ.setdefault('PYTHONIOENCODING', 'utf-8')
    main()
