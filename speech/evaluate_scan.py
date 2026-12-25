"""Evaluate Scan on published murattal recitations of every ayah in the scan scope.

    python -m speech.evaluate_scan                 # transcribe with the default engine (slow)
    python -m speech.evaluate_scan --cached        # re-score saved transcripts

Writes speech/output/scan_transcripts_<engine>.json and scan_eval_<engine>.csv. The recordings are
correct, complete single ayat by expert reciters, so this measures identification under easy
conditions only; learners, partial recitations and noise are not covered. The critical error is a
confident "match" to the wrong ayah. Reference licences are unverified; internal evaluation only.
"""
import argparse
import csv
import json
import sys
import time
from pathlib import Path

from speech import asr, scan

OUT = Path(__file__).parent/'output'
RECITERS = {'Al-Hussary': 'Husary_128kbps', 'Al-Ghamdi': 'Ghamadi_40kbps'}


def transcripts(cached):
    path = OUT/f'scan_transcripts_{asr.ENGINE}.json'
    if cached:
        return json.loads(path.read_text(encoding='utf-8'))
    from speech.samples import online
    found = {}
    entries, _ = scan.index()
    for name, directory in RECITERS.items():
        for ayah_id, _, _ in entries:
            try:
                audio = online(ayah_id, directory)
            except Exception as error:  # network or decode failure: report and continue
                print('skip', name, ayah_id, type(error).__name__)
                continue
            start = time.perf_counter()
            text = asr.transcribe(audio)['text']
            found[f'{name}|{ayah_id}'] = dict(text=text, seconds=round(time.perf_counter()-start, 2))
            print(name, ayah_id, text)
    OUT.mkdir(exist_ok=True)
    path.write_text(json.dumps(found, ensure_ascii=False, indent=1), encoding='utf-8')
    return found


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--cached', action='store_true')
    args = parser.parse_args()
    sys.stdout.reconfigure(encoding='utf-8')  # Arabic output when redirected on Windows
    rows = []
    _, related = scan.index()
    for key, item in transcripts(args.cached).items():
        name, truth = key.split('|')
        status, reason, shown = scan.decide(scan.rank(item['text']))
        ids = [c['ayah_id'] for c in shown]
        rows.append(dict(reciter=name, ayah=truth, status=status, reason=reason or '',
                         top=ids[0] if ids else '', truth_offered=truth in ids,
                         wrong_match=status == 'match' and ids[0] != truth,
                         repeated=bool(related[truth]), transcript=item['text']))
    OUT.mkdir(exist_ok=True)
    with (OUT/f'scan_eval_{asr.ENGINE}.csv').open('w', newline='', encoding='utf-8-sig') as f:
        writer = csv.DictWriter(f, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)
    total = len(rows)
    count = lambda test: sum(1 for r in rows if test(r))
    print(f'[{asr.ENGINE}] clips {total}')
    print(f"  match, correct ayah     {count(lambda r: r['status']=='match' and not r['wrong_match'])}")
    print(f"  match, WRONG ayah       {count(lambda r: r['wrong_match'])}")
    print(f"  ambiguous, truth offered {count(lambda r: r['status']=='ambiguous' and r['truth_offered'])}"
          f" (not offered {count(lambda r: r['status']=='ambiguous' and not r['truth_offered'])})")
    print(f"  no_match                {count(lambda r: r['status']=='no_match')}")
    reasons = {}
    for r in rows:
        if r['status'] == 'ambiguous':
            reasons[r['reason']] = reasons.get(r['reason'], 0) + 1
    print('  ambiguous by reason:', reasons)
    print(f"  repeated-text ayat never matched to one ayah: "
          f"{count(lambda r: r['repeated'] and r['status']!='match')}/{count(lambda r: r['repeated'])}")
    for r in rows:
        if r['wrong_match'] or r['status'] == 'no_match' or (r['status'] == 'ambiguous' and not r['truth_offered']):
            print('   ', r['reciter'], r['ayah'], r['status'], r['reason'], r['top'], r['transcript'])


if __name__ == '__main__':
    main()
