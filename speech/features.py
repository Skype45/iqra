"""Feature extraction for research tooling (visualize.py, experiment.py).

MFCCs use exactly the formula of speech/acoustic.py, so offline experiments measure what the
service computes (tested). Pitch is a plain autocorrelation estimate for plots and exploration;
it is not validated and no detector uses it.
"""
import json
from pathlib import Path

import numpy as np

from speech import acoustic

RATE = 16000
WINDOW, HOP = 400, 160           # 25 ms, 10 ms
PITCH_WINDOW = 640               # 40 ms, long enough for two periods at 60 Hz
PITCH_RANGE = (60, 400)          # Hz
VOICING_MIN = .45                # normalized autocorrelation peak for a voiced frame
VERSION = 'features-v1+' + acoustic.VERSION
CONFIG = dict(acoustic.CONFIG, version=VERSION, stft='400-point FFT, Hann, 25 ms / 10 ms',
              log_mel='natural log of 40-band mel power (floor 1e-10)',
              deltas='regression over +/-2 frames on normalized MFCC',
              energy='frame RMS in dBFS of the peak-normalized signal',
              pitch=f'autocorrelation, {PITCH_WINDOW/16:.0f} ms window, {PITCH_RANGE[0]}-{PITCH_RANGE[1]} Hz, '
                    f'voiced if peak >= {VOICING_MIN}; unvalidated',
              input='mono 16 kHz float, leading/trailing silence trimmed by speech.audio.load')


def _frames(signal, size):
    if len(signal) < size:
        signal = np.pad(signal, (0, size-len(signal)))
    return np.lib.stride_tricks.sliding_window_view(signal, size)[::HOP]


def deltas(x, width=2):
    padded = np.pad(x, ((width, width), (0, 0)), mode='edge')
    taps = np.arange(-width, width+1)
    return sum(t*padded[width+t:len(x)+width+t] for t in taps if t) / (2*np.sum(taps[width+1:]**2))


def pitch(signal):
    """F0 in Hz per 10 ms frame (NaN when unvoiced)."""
    frames = _frames(signal, PITCH_WINDOW)
    frames = (frames - frames.mean(axis=1, keepdims=True)) * np.hanning(PITCH_WINDOW)
    spectrum = np.fft.rfft(frames, 2*PITCH_WINDOW)
    ac = np.fft.irfft(np.abs(spectrum)**2)[:, :PITCH_WINDOW]
    ac /= np.maximum(ac[:, :1], 1e-12)
    low, high = RATE//PITCH_RANGE[1], RATE//PITCH_RANGE[0]
    lag = low + ac[:, low:high].argmax(axis=1)
    peak = ac[np.arange(len(ac)), lag]
    f0 = RATE/lag.astype(float)
    f0[peak < VOICING_MIN] = np.nan
    return f0


def extract(signal):
    """dict of numpy arrays: waveform, stft_db, log_mel, mfcc, delta, delta2, energy_db, pitch_hz, times_s."""
    signal = np.asarray(signal, dtype=np.float64)
    if not len(signal) or not np.isfinite(signal).all():
        raise ValueError('Empty or invalid signal')
    normalized = signal / max(float(np.max(np.abs(signal))), 1e-6)
    frames = _frames(normalized, WINDOW)
    power = np.abs(np.fft.rfft(frames*np.hanning(WINDOW), WINDOW))**2
    hz = np.fft.rfftfreq(WINDOW, 1/RATE)
    edges = 700*(np.geomspace(1+60/700, 1+7600/700, 42)-1)
    left, mid, right = (edges[k:k+40, None] for k in range(3))
    bank = np.maximum(0, np.minimum((hz-left)/(mid-left), (right-hz)/(right-mid)))
    log_mel = np.log(np.maximum(power @ bank.T, 1e-10))
    dct = np.cos(np.pi/40*(np.arange(40)[:, None]+.5)*np.arange(1, 14))
    mfcc = log_mel @ dct*np.sqrt(2/40)
    mfcc -= mfcc.mean(axis=0)
    mfcc /= mfcc.std(axis=0)+1e-6
    f0 = pitch(normalized)[:len(frames)]
    return dict(waveform=signal.astype(np.float32),
                stft_db=10*np.log10(np.maximum(power, 1e-10)).astype(np.float32),
                log_mel=log_mel.astype(np.float32), mfcc=mfcc, delta=deltas(mfcc), delta2=deltas(deltas(mfcc)),
                energy_db=20*np.log10(np.maximum(np.sqrt(np.mean(frames**2, axis=1)), 1e-6)),
                pitch_hz=np.pad(f0, (0, len(frames)-len(f0)), constant_values=np.nan),
                times_s=np.arange(len(frames))*HOP/RATE)


def cached(cache_root, digest, signal_fn):
    """extract() result cached under <cache_root>/<VERSION>/<sha256>.npz. signal_fn() is called on a miss."""
    folder = Path(cache_root)/VERSION
    path = folder/f'{digest}.npz'
    if path.is_file():
        with np.load(path) as data:
            return {k: data[k] for k in data.files}
    result = extract(signal_fn())
    folder.mkdir(parents=True, exist_ok=True)
    (folder/'config.json').write_text(json.dumps(CONFIG, indent=1), encoding='utf-8')
    temp = folder/f'{digest}.tmp.npz'
    np.savez_compressed(temp, **result)
    temp.replace(path)
    return result
