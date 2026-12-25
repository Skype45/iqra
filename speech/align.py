"""Letter-level forced alignment and segment measurements (research use only; no detector uses them).

The canonical letters of the ayah (speech.tajwid.target) are force-aligned to the character
posteriors of the wav2vec2 Arabic CTC model (20 ms frames) with a Viterbi search. From the
alignment:

  mad duration ratio   frames of each expected mad letter / median frames of the ordinary letters
                       of the same recording. Relative to the reciter's own tempo, so fast and slow
                       recitation are comparable. A ratio, not a count of harakat.
  letter evidence      for letters with a likely competitor (speech.tajwid.CONFUSABLE): peak log-posterior
                       of the expected letter minus the peak log-posterior of its competitor within
                       the letter's segment (natural log). Positive favours the expected letter.

Forced alignment always places every expected letter somewhere, even if it was not said, so these
are measurements to compare against teacher labels, not proof that a letter was pronounced.
"""
import numpy as np

from speech import tajwid

FRAME_MS = 20
VERSION = 'ctc-align-v1+' + tajwid.VERSION


def log_posteriors(audio):
    """(log-probabilities [frames x vocab], vocab dict) from the wav2vec2 Arabic model."""
    import torch
    from speech import asr
    processor, model = asr.load()
    with torch.inference_mode():
        x = processor(np.asarray(audio, dtype=np.float32), sampling_rate=16000, return_tensors='pt').input_values
        logits = model(x).logits[0]
    return torch.log_softmax(logits, -1).numpy().astype(np.float64), processor.tokenizer.get_vocab()


def viterbi(log_probs, ids, blank=0):
    """CTC forced alignment. Returns the state index per frame (state 2k+1 = token k, even = blank)."""
    frames, labels = len(log_probs), len(ids)
    ext = np.full(2*labels+1, blank)
    ext[1::2] = ids
    states = len(ext)
    skip = np.zeros(states, dtype=bool)
    skip[3::2] = ext[3::2] != ext[1:-2:2]  # may jump over a blank between different tokens
    if frames < labels + int(np.sum(~skip[3::2])):
        raise ValueError('Recording too short for the expected text')
    score = np.full(states, -np.inf)
    score[0], score[1] = log_probs[0, ext[0]], log_probs[0, ext[1]]
    back = np.zeros((frames, states), dtype=np.int8)
    for t in range(1, frames):
        stay = score
        step = np.concatenate(([-np.inf], score[:-1]))
        jump = np.where(skip, np.concatenate(([-np.inf, -np.inf], score[:-2])), -np.inf)
        options = np.stack([stay, step, jump])
        back[t] = options.argmax(axis=0)
        score = options.max(axis=0) + log_probs[t, ext]
    state = states-1 if score[-1] >= score[-2] else states-2
    if not np.isfinite(score[state]):
        raise ValueError('No alignment found')
    path = np.empty(frames, dtype=np.int64)
    for t in range(frames-1, -1, -1):
        path[t] = state
        state -= back[t, state]
    return path


def segments(path, labels):
    """Per token: dict(start, end, emit) in frames. A token spans from its first frame to the next token's."""
    first = np.full(labels, -1)
    emit = np.zeros(labels, dtype=np.int64)
    for t, state in enumerate(path):
        if state % 2:
            k = state // 2
            emit[k] += 1
            if first[k] < 0:
                first[k] = t
    out = []
    for k in range(labels):
        end = first[k+1] if k+1 < labels else len(path)
        out.append(dict(start=int(first[k]), end=int(end), emit=int(emit[k])))
    return out


def analyse(text, audio=None, log_probs=None, vocab=None):
    """Align one ayah. Returns dict(version, letters=[...], mads=[...], evidence=[...], tempo_frames)."""
    letters = tajwid.letters(text)
    tokens, index = tajwid.target(letters)
    if log_probs is None:
        log_probs, vocab = log_posteriors(audio)
    ids = [vocab.get(t, vocab.get('<unk>')) for t in tokens]
    spans = segments(viterbi(log_probs, ids, vocab.get('<pad>', 0)), len(ids))
    rows = []
    for k, (token, i) in enumerate(zip(tokens, index)):
        span = spans[k]
        row = dict(token=token, start_ms=span['start']*FRAME_MS, end_ms=span['end']*FRAME_MS,
                   frames=span['end']-span['start'], emit=span['emit'])
        if i is not None:
            x = letters[i]
            row.update(letter=i, word=x['word'], char=x['char'], mad=x['mad'])
            if x['confusable']:
                frames = log_probs[span['start']:max(span['end'], span['start']+1)]
                expected = frames[:, [vocab[c] for c in (x['target'],) if c in vocab]].max()
                rival = frames[:, [vocab[c] for c in x['confusable'] if c in vocab]].max()
                row['evidence'] = round(float(expected - rival), 3)
                row['competitor'] = '/'.join(x['confusable'])
        rows.append(row)
    ordinary = [r['frames'] for r in rows if 'letter' in r and not r['mad']]
    tempo = float(np.median(ordinary)) if ordinary else None
    mads = [dict(letter=r['letter'], word=r['word'], char=r['char'], type=r['mad'], frames=r['frames'],
                 duration_ms=r['frames']*FRAME_MS, ratio=round(r['frames']/tempo, 3) if tempo else None)
            for r in rows if r.get('mad') and r['mad'] not in ('dropped', 'silah')]
    evidence = [dict(letter=r['letter'], word=r['word'], char=r['char'], competitor=r['competitor'],
                     evidence=r['evidence']) for r in rows if 'evidence' in r]
    return dict(version=VERSION, tempo_frames=tempo, letters=rows, mads=mads, evidence=evidence)


SCORED_MADS = ('tabii', 'muttasil', 'munfasil', 'lazim', 'far_i')  # arid length is the reciter's choice


def mad_score(mads, reference_ratios):
    """Largest |log(ratio / reference median)| over mad positions that the references also have.

    reference_ratios: {letter index: [ratios of reference recordings]}. None when nothing compares."""
    deviations = [abs(np.log(m['ratio']/np.median(reference_ratios[m['letter']])))
                  for m in mads if m['type'] in SCORED_MADS and m['ratio'] and reference_ratios.get(m['letter'])]
    return round(float(max(deviations)), 4) if deviations else None


def letter_score(evidence):
    """Strongest competitor evidence: max over confusable letters of -(expected - competitor)."""
    return round(-min(e['evidence'] for e in evidence), 3) if evidence else None


def cached(cache_root, digest, text, signal_fn):
    """analyse() cached under <cache_root>/<VERSION>/<sha256>.json; signal_fn() is called on a miss."""
    import json
    from pathlib import Path
    folder = Path(cache_root)/VERSION.replace('+', '_')
    path = folder/f'{digest}.json'
    if path.is_file():
        return json.loads(path.read_text(encoding='utf-8'))
    result = analyse(text, signal_fn())
    folder.mkdir(parents=True, exist_ok=True)
    temp = folder/f'{digest}.tmp.json'
    temp.write_text(json.dumps(result, ensure_ascii=False), encoding='utf-8')
    temp.replace(path)
    return result
