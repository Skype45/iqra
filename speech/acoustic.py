"""Descriptive features only. Inputs are trimmed mono 16 kHz floats."""
import numpy as np


def heatmap(matrix, low, high):
    # Reduce the time axis for mobile display only.
    columns = np.array_split(matrix, min(96, len(matrix)))
    values = np.array([x.mean(axis=0) for x in columns])
    return np.clip((values-low)*255/(high-low), 0, 255).astype(np.uint8).tolist()


def features(audio, plot=False):
    signal = audio / max(float(np.max(np.abs(audio))), 1e-6)
    frames = np.lib.stride_tricks.sliding_window_view(signal, 400)[::160]
    energy = np.sqrt(np.mean(frames**2, axis=1))
    active = np.flatnonzero(energy > .07 * energy.max())
    gaps = np.diff(active) - 1
    stats = dict(seconds=round(len(audio)/16000, 3),
                 pauses=int(np.sum(gaps >= 30)),
                 pause_seconds=round(float(gaps[gaps >= 30].sum()) / 100, 2),
                 waveform=[round(float(np.max(np.abs(x))), 3)
                           for x in np.array_split(signal, 96)])
    # 40 triangular filters, excluding the DC coefficient in the DCT.
    hz = np.fft.rfftfreq(400, 1/16000)
    edges = 700 * (np.geomspace(1+60/700, 1+7600/700, 42)-1)
    left, mid, right = (edges[k:k+40, None] for k in range(3))
    bank = np.maximum(0, np.minimum((hz-left)/(mid-left), (right-hz)/(right-mid)))
    power = np.abs(np.fft.rfft(frames * np.hanning(400), 400))**2
    mel = np.log(np.maximum(power @ bank.T, 1e-10))
    dct = np.cos(np.pi/40 * (np.arange(40)[:, None]+.5)*np.arange(1,14))
    mfcc = mel @ dct * np.sqrt(2/40)
    mfcc -= mfcc.mean(axis=0)
    mfcc /= mfcc.std(axis=0)+1e-6
    if plot:
        stats['mel'] = heatmap((mel-mel.max())*10/np.log(10), -80, 0)
        stats['mfcc'] = heatmap(mfcc, -3, 3)
    return stats, mfcc


def distance(a, b):
    # Anti-diagonals allow vectorized DTW with bounded memory.
    n, m = len(a), len(b)
    cost = np.full((n+1, m+1), np.inf)
    steps = np.zeros(cost.shape, dtype=int)
    cost[0,0] = 0
    for k in range(2, n+m+1):
        i = np.arange(max(1,k-m), min(n,k-1)+1)
        j = k-i
        x = np.stack([i-1,i-1,i])
        y = np.stack([j-1,j,j-1])
        idx = (cost[x,y].argmin(axis=0), np.arange(len(i)))
        prev = x[idx], y[idx]
        cost[i,j] = cost[prev]+np.linalg.norm(a[i-1]-b[j-1], axis=1)
        steps[i,j] = steps[prev]+1
    return round(float(cost[n,m]/steps[n,m]), 4)


def compare(audio, references):
    report, source = features(audio, plot=True)
    report['references'] = []
    for label, sample in references:
        stats, other = features(sample)
        report['references'].append(dict(name=label, seconds=stats['seconds'],
            duration_ratio=round(len(audio)/len(sample), 3), dtw=distance(source, other)))
    report['distance'] = min((r['dtw'] for r in report['references']), default=None)
    report['status'] = 'uncalibrated'
    return report
