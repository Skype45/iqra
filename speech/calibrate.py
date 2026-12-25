"""Offline exploratory thresholds for expert-labelled, single-ayah recordings."""
import csv
import json
import os
from collections import defaultdict

from speech.samples import ROOT, decode, samples
from speech.acoustic import compare


def metrics(rows, threshold):
    tp = fp = tn = fn = 0
    for distance, error in rows:
        if distance > threshold:
            tp += int(error)
            fp += int(not error)
        else:
            fn += int(error)
            tn += int(not error)
    return dict(tp=tp, fp=fp, tn=tn, fn=fn, precision=tp/max(1,tp+fp),
                recall=tp/max(1,tp+fn), f1=2*tp/max(1,2*tp+fp+fn),
                false_positive_rate=fp/max(1,fp+tn))


def calibrate(groups):
    validation, test = groups['validation'], groups['test']
    if any(len({error for _,error in rows}) != 2 for rows in (validation,test)):
        return {'status':'insufficient labels'}
    values = sorted({x for x,_ in validation})
    candidates = [values[0]-1e-6, *[(a+b)/2 for a,b in zip(values,values[1:])], values[-1]]
    def balanced_error(t):
        m = metrics(validation,t)
        return m['false_positive_rate'] + 1 - m['recall']
    threshold = min(candidates, key=balanced_error)
    return dict(threshold=threshold,validation=metrics(validation, threshold),
                test=metrics(test,threshold))


def main():
    os.environ['IQRA_OFFLINE']='1'
    root = (ROOT/'dataset').resolve()
    speakers, groups, refs = {}, defaultdict(lambda:defaultdict(list)), {}
    rejected = total = 0
    with (root/'metadata.csv').open(encoding='utf-8-sig') as f:
        for row in csv.DictReader(f):
            speaker, split = row['speaker_id'].strip(), row['split']
            if not speaker or split not in ('train','validation','test') or speakers.setdefault(speaker,split)!=split:
                raise ValueError('Missing speaker, invalid split or speaker leakage')
            if row['consent']!='yes' or split=='train':
                continue
            label, context = row['label'], row['context']
            ayah = int(row['ayah'])
            path = (root/row['file']).resolve()
            if (row['surah']!='1' or not 1<=ayah<=7 or label not in ('correct','incorrect')
                    or context!='waqaf' or not path.is_relative_to(root/'participants')):
                raise ValueError('Expected labelled Al-Fatihah waqaf sample under participants/')
            if ayah not in refs:
                refs[ayah] = list(samples(f'001{ayah:03d}'))
                if not refs[ayah]:
                    raise ValueError(f'Missing local references for ayah {ayah}')
            total += 1
            if not path.is_file():
                raise FileNotFoundError(path)
            try:
                audio = decode(path)
            except (RuntimeError, ValueError):
                rejected += 1
                continue
            distance = compare(audio,refs[ayah])['distance']
            groups[ayah][split].append((distance,label=='incorrect'))
    print(json.dumps(dict(ayahs={i:calibrate(g) for i,g in groups.items()},
                          rejected=rejected,total=total),indent=2))


if __name__=='__main__':
    main()
