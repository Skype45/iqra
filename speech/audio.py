"""Decoding and audio-quality checks shared by the API, references and offline scripts.

Thresholds here are engineering defaults chosen for software safety. None of them has
been validated against teacher judgements; they only decide whether audio is usable.
"""
from math import gcd

import numpy as np
import soundfile as sf
from scipy.signal import resample_poly

RATE = 16000
MIN_SECONDS, MAX_SECONDS = .1, 30
MIN_RATE, MAX_RATE = 8000, 96000
CLIP_LEVEL = .99
CLIP_REJECT_RATIO = .08      # reject when more than 8% of samples are clipped
CLIP_WARN_RATIO = .001       # warn above 0.1%
SNR_WARN_DB = 10.0           # rough estimate; warn only, never reject. On 35 clean EveryAyah
                             # Al-Fatihah tracks the estimate was >= 15.0 dB (median 19.7).
TRIM_RELATIVE_DB = -30       # leading/trailing trim relative to the loudest 10 ms frame
TRIM_FLOOR = .003            # absolute RMS floor for "active" frames
MIN_ACTIVE_FRAMES = 10       # 100 ms of active audio
FRAME = RATE // 100          # 10 ms


class AudioError(ValueError):
    """Unusable or unsupported audio. status follows the API contract (415 or 422)."""

    def __init__(self, code, message, status=422, quality=None):
        super().__init__(message)
        self.code, self.message, self.status, self.quality = code, message, status, quality


def _db(value):
    return round(float(20*np.log10(max(value, 1e-10))), 1)


def load(source, formats=('WAV', 'MP3')):
    """Return (trimmed mono 16 kHz float32 signal, quality report).

    Only leading and trailing silence is trimmed; internal pauses are kept.
    """
    try:
        handle = sf.SoundFile(source)
    except (RuntimeError, TypeError, OSError) as error:
        raise AudioError('unsupported_media', 'Audio could not be decoded. Send a WAV file.', 415) from error
    with handle as f:
        quality = dict(status='ok', issues=[], input_format=f.format, input_sample_rate=f.samplerate,
                       channels=f.channels)
        if f.format not in formats:
            raise AudioError('unsupported_media', f'Unsupported format {f.format}. Use {"/".join(formats)}.',
                             415, quality)
        if not (MIN_RATE <= f.samplerate <= MAX_RATE and f.channels in (1, 2)):
            raise AudioError('unsupported_media', 'Use mono or stereo audio at 8 to 96 kHz.', 415, quality)
        seconds = f.frames/f.samplerate
        quality['duration_ms'] = round(seconds*1000)
        if not MIN_SECONDS <= seconds <= MAX_SECONDS:
            raise AudioError('invalid_duration', f'Recording must be {MIN_SECONDS} to {MAX_SECONDS} seconds.',
                             422, quality)
        data = f.read(dtype='float32', always_2d=True).mean(axis=1)
    divisor = gcd(RATE, quality['input_sample_rate'])
    data = resample_poly(data, RATE//divisor, quality['input_sample_rate']//divisor)
    if not np.isfinite(data).all():
        raise AudioError('decode_failed', 'Audio contains invalid samples.', 422, quality)
    clipping = float(np.mean(np.abs(data) >= CLIP_LEVEL))
    quality['clipping_ratio'] = round(clipping, 4)
    quality['peak_dbfs'] = _db(float(np.max(np.abs(data), initial=0)))
    if clipping > CLIP_REJECT_RATIO:
        raise AudioError('clipped', 'Recording is too loud and distorted. Move back from the microphone.',
                         422, quality)
    frames = data[:len(data)//FRAME*FRAME].reshape(-1, FRAME)
    rms = np.sqrt(np.mean(frames**2, axis=1))
    active = np.flatnonzero(rms > max(TRIM_FLOOR, rms.max()*10**(TRIM_RELATIVE_DB/20)))
    if len(active) < MIN_ACTIVE_FRAMES:
        raise AudioError('too_quiet', 'No clear voice detected. Record again closer to the microphone.',
                         422, quality)
    start, end = active[0]*FRAME, (active[-1]+1)*FRAME
    trimmed = data[start:end]
    level = rms[active[0]:active[-1]+1]
    # Loud speech frames vs the quietest frames (pauses, closures, edges). Needs enough audio
    # to contain such frames; shorter clips report None rather than a misleading value.
    snr = _db(np.percentile(level, 95)) - _db(np.percentile(rms, 5)) if len(data) >= RATE else None
    quality.update(trimmed_duration_ms=round(len(trimmed)*1000/RATE),
                   leading_trim_ms=round(start*1000/RATE), trailing_trim_ms=round((len(data)-end)*1000/RATE),
                   rms_dbfs=_db(float(np.sqrt(np.mean(trimmed**2)))),
                   snr_db_estimate=None if snr is None else round(snr, 1))
    if clipping > CLIP_WARN_RATIO:
        quality['issues'].append('some_clipping')
    if snr is not None and snr < SNR_WARN_DB:
        quality['issues'].append('low_snr')
    if len(trimmed) < RATE//2:
        quality['issues'].append('very_short')
    if quality['issues']:
        quality['status'] = 'warning'
    return trimmed.astype(np.float32), quality
