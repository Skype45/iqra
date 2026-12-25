"""Labelled feature plots for real recordings (spec step B). Needs matplotlib (requirements-research.txt).

    python -m speech.visualize speech/dataset/participants/p01/001002_a.wav --ayah 001002
    python -m speech.visualize learner.wav --reference speech/dataset/reference/001002/Al-Hussary.wav
    python -m speech.visualize --manifest-ayah 001002          # every reference of that ayah

Each PNG shows waveform, log-Mel spectrogram, MFCC, energy and pitch, plus the DTW cost matrix and
warping path when a reference is given. The title records the file, its sha256, the ayah and the
feature version, so a figure can be traced to its input. Plots describe recordings; they are not
evidence of correctness, and synthetic signals must not be used as experimental figures.
Output goes to speech/output/plots/ (gitignored) unless --out is given.
"""
import argparse
import sys
from pathlib import Path

import numpy as np

from speech import acoustic, features, manifest
from speech.audio import AudioError, load

OUT = Path(__file__).parent/'output'/'plots'


def dtw_path(a, b, band=acoustic.BAND):
    """(cost matrix, path, mean cost) with the same band and step rules as acoustic.distance.

    Full matrices, for display of short clips only; the service uses the O(n+m) version."""
    n, m = len(a), len(b)
    radius = np.inf if band is None else band*n*m + max(n, m)
    local = np.linalg.norm(a[:, None, :]-b[None, :, :], axis=2)
    total = np.full((n+1, m+1), np.inf)
    steps = np.zeros((n+1, m+1), dtype=np.int64)
    move = np.zeros((n+1, m+1), dtype=np.int8)
    total[0, 0] = 0
    for k in range(2, n+m+1):  # anti-diagonals, vectorized as in acoustic.distance
        i = np.arange(max(1, k-m), min(n, k-1)+1)
        j = k-i
        keep = np.abs(i*m - j*n) <= radius
        i, j = i[keep], j[keep]
        if not len(i):
            continue
        options = np.stack([total[i-1, j-1], total[i-1, j], total[i, j-1]])
        counts = np.stack([steps[i-1, j-1], steps[i-1, j], steps[i, j-1]])
        pick, column = options.argmin(axis=0), np.arange(len(i))
        total[i, j] = options[pick, column] + local[i-1, j-1]
        steps[i, j] = counts[pick, column] + 1
        move[i, j] = pick
    if not np.isfinite(total[n, m]):
        raise ValueError('No warping path inside the band')
    path, i, j = [], n, m
    while i and j:
        path.append((i-1, j-1))
        i, j = ((i-1, j-1), (i-1, j), (i, j-1))[move[i, j]]
    return local, path[::-1], round(float(total[n, m]/steps[n, m]), 4)


def figure(path, ayah='', label='', reference=None, out=OUT):
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    signal, quality = load(str(path), ('WAV', 'MP3', 'FLAC', 'OGG'))
    f = features.extract(signal)
    digest = manifest.sha256(path)
    rows = 5 if reference is not None else 4
    fig, axes = plt.subplots(rows, 1, figsize=(10, 2.3*rows+1), constrained_layout=True)
    t = np.arange(len(signal))/features.RATE
    axes[0].plot(t, signal, lw=.4, color='#176b59')
    axes[0].set(title='Waveform (leading/trailing silence trimmed: '
                      f"{quality['leading_trim_ms']} ms / {quality['trailing_trim_ms']} ms)",
                xlabel='seconds', ylabel='amplitude', xlim=(0, t[-1] if len(t) else 1))
    extent = (0, f['times_s'][-1] if len(f['times_s']) else 1)
    image = axes[1].imshow(f['log_mel'].T, origin='lower', aspect='auto', cmap='magma',
                           extent=(*extent, 0, f['log_mel'].shape[1]))
    axes[1].set(title='Log-Mel spectrogram (40 bands, 60-7600 Hz)', xlabel='seconds', ylabel='mel band')
    fig.colorbar(image, ax=axes[1], label='log power')
    image = axes[2].imshow(f['mfcc'].T, origin='lower', aspect='auto', cmap='coolwarm', vmin=-3, vmax=3,
                           extent=(*extent, 1, 14))
    axes[2].set(title='MFCC 1-13 (per-utterance normalized)', xlabel='seconds', ylabel='coefficient')
    fig.colorbar(image, ax=axes[2], label='z-score')
    axes[3].plot(f['times_s'], f['energy_db'], lw=.8, color='#444')
    axes[3].set(title='Energy and pitch (pitch: autocorrelation estimate, unvalidated)', xlabel='seconds',
                ylabel='energy dBFS', xlim=extent)
    twin = axes[3].twinx()
    twin.plot(f['times_s'], f['pitch_hz'], '.', ms=2, color='#c0392b')
    twin.set_ylabel('F0 Hz', color='#c0392b')
    if reference is not None:
        ref_signal, _ = load(str(reference), ('WAV', 'MP3', 'FLAC', 'OGG'))
        ref = features.extract(ref_signal)
        local, warp, cost = dtw_path(f['mfcc'], ref['mfcc'])
        axes[4].imshow(local.T, origin='lower', aspect='auto', cmap='viridis')
        axes[4].plot(*zip(*warp), color='white', lw=1)
        axes[4].set(title=f'DTW frame cost and path vs {Path(reference).name} (normalized cost {cost}, '
                          'uncalibrated)', xlabel='recording frame (10 ms)', ylabel='reference frame')
    fig.suptitle(f"{Path(path).name}   sha256 {digest[:12]}   ayah {ayah or '?'}   {label}\n"
                 f'{features.VERSION}   real recording; descriptive, not an assessment', fontsize=9)
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    target = out/f"{Path(path).stem}_{ayah or 'ayah'}_{digest[:8]}{'_dtw' if reference is not None else ''}.png"
    fig.savefig(target, dpi=110)
    plt.close(fig)
    return target


def main(argv=None):
    parser = argparse.ArgumentParser(description='Plot features of real recordings.')
    parser.add_argument('files', nargs='*', type=Path)
    parser.add_argument('--ayah', default='')
    parser.add_argument('--label', default='')
    parser.add_argument('--reference', type=Path)
    parser.add_argument('--manifest-ayah', help='Plot every manifest reference of this ayah')
    parser.add_argument('--root', type=Path, default=manifest.ROOT)
    parser.add_argument('--out', type=Path, default=OUT)
    args = parser.parse_args(argv)
    jobs = [(p, args.ayah, args.label) for p in args.files]
    if args.manifest_ayah:
        _, rows = manifest.load(args.root/'manifest.csv')
        jobs += [(args.root/r['file'], args.manifest_ayah, r['reciter']) for r in rows
                 if f"{int(r['surah']):03d}{int(r['ayah']):03d}" == args.manifest_ayah and r['split'] == 'reference']
    if not jobs:
        parser.error('Give files or --manifest-ayah')
    failed = 0
    for path, ayah, label in jobs:
        try:
            print(figure(path, ayah, label, args.reference, args.out))
        except (AudioError, ValueError, OSError) as error:
            failed += 1
            print(f'failed {path}: {error}')
    return 1 if failed else 0


if __name__ == '__main__':
    sys.exit(main())
