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


VERSION = 'mfcc13-dtw-band25-v2'
BAND = .25
CONFIG = dict(sample_rate=16000, window_ms=25, hop_ms=10, window='hann', n_mels=40, fmin_hz=60,
              fmax_hz=7600, n_mfcc=13, includes_c0=False,
              normalization='per-utterance mean and variance per coefficient',
              dtw_metric='euclidean', dtw_normalization='total cost / path length',
              dtw_band=f'slope-adjusted Sakoe-Chiba, {BAND:.0%} of the normalized time axis',
              trim='leading/trailing only, -30 dB relative to the loudest 10 ms frame')


def distance(a, b, band=BAND):
    """Mean Euclidean frame cost along the best warping path.

    Cells (i, j) are allowed when |i*m - j*n| <= band*n*m + max(n, m): a band that follows
    the global diagonal, so overall tempo differences stay allowed but local warping is
    limited. band=None gives unconstrained DTW. Anti-diagonals keep the computation
    vectorized; only the last two diagonals are stored, so memory is O(n + m).
    """
    n, m = len(a), len(b)
    if not n or not m:
        raise ValueError('Empty feature sequence')
    radius = np.inf if band is None else band*n*m + max(n, m)
    prev2, steps2 = np.full(n+1, np.inf), np.zeros(n+1, dtype=np.int64)
    prev2[0] = 0
    prev1, steps1 = np.full(n+1, np.inf), np.zeros(n+1, dtype=np.int64)
    for k in range(2, n+m+1):
        cost, steps = np.full(n+1, np.inf), np.zeros(n+1, dtype=np.int64)
        i = np.arange(max(1, k-m), min(n, k-1)+1)
        j = k-i
        keep = np.abs(i*m - j*n) <= radius
        i, j = i[keep], j[keep]
        if len(i):
            # Same predecessor order as before: diagonal, vertical, horizontal.
            options = np.stack([prev2[i-1], prev1[i-1], prev1[i]])
            counts = np.stack([steps2[i-1], steps1[i-1], steps1[i]])
            pick, column = options.argmin(axis=0), np.arange(len(i))
            cost[i] = options[pick, column] + np.linalg.norm(a[i-1]-b[j-1], axis=1)
            steps[i] = counts[pick, column] + 1
        prev2, steps2, prev1, steps1 = prev1, steps1, cost, steps
    if not np.isfinite(prev1[n]):
        raise ValueError('No warping path inside the band')
    return round(float(prev1[n]/steps1[n]), 4)


def compare(audio, references):
    report, source = features(audio, plot=True)
    report['references'] = []
    for label, sample in references:
        stats, other = features(sample)
        report['references'].append(dict(name=label, seconds=stats['seconds'],
            duration_ratio=round(len(audio)/len(sample), 3), dtw=distance(source, other)))
    report['distance'] = min((r['dtw'] for r in report['references']), default=None)
    report['status'] = 'uncalibrated'
    report['feature_config'] = CONFIG
    report['version'] = VERSION
    return report
