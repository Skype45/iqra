"""Single-ayah audio loading. Only public reference tracks are cached in RAM."""
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
from io import BytesIO
from math import gcd
import os
from pathlib import Path

import httpx
import numpy as np
import soundfile as sf
from scipy.signal import resample_poly

ROOT = Path(__file__).parent
RECITERS = {
    'Al-Hussary': 'Husary_128kbps',
    'Al-Minshawi': 'Minshawy_Murattal_128kbps',
    'Alafasy': 'Alafasy_128kbps',
    'Al-Muaiqly': 'MaherAlMuaiqly128kbps',
    'Abdul Basit': 'Abdul_Basit_Murattal_192kbps',
}


def decode(source, wav_only=False):
    with sf.SoundFile(source) as f:
        if f.format not in (('WAV',) if wav_only else ('WAV', 'MP3')):
            raise ValueError('Invalid format')
        if not (8000 <= f.samplerate <= 96000 and f.channels in (1,2)
                and .1 <= f.frames/f.samplerate <= 30):
            raise ValueError('Invalid audio dimensions')
        data = f.read(dtype='float32', always_2d=True).mean(axis=1)
        divisor = gcd(16000, f.samplerate)
        data = resample_poly(data, 16000//divisor, f.samplerate//divisor)
    if not np.isfinite(data).all() or np.mean(abs(data) >= .99) > .08:
        raise ValueError('Invalid or clipped audio')
    frames = data[:len(data)//160*160].reshape(-1,160)
    rms = np.sqrt(np.mean(frames**2, axis=1))
    active = np.flatnonzero(rms > max(.003, rms.max()*10**(-30/20)))
    if len(active) < 10:
        raise ValueError('Too quiet')
    return data[active[0]*160:(active[-1]+1)*160]


@lru_cache(maxsize=35)
def online(ayah, directory):
    url = f'https://everyayah.com/data/{directory}/{ayah}.mp3'
    with httpx.stream('GET', url, timeout=6) as response:
        response.raise_for_status()
        raw = bytearray()
        for chunk in response.iter_bytes():
            raw.extend(chunk)
            if len(raw)>5_000_000:
                raise ValueError('Oversized track')
    return decode(BytesIO(raw))


def samples(ayah):
    folder = ROOT/'dataset'/'reference'/ayah
    local = sorted(folder.glob('*.mp3')) + sorted(folder.glob('*.wav'))
    local += sorted((ROOT/'references'/ayah[-1]).glob('*.wav'))
    if local:
        for path in local[:5]:
            try:
                yield path.stem, decode(path)
            except (RuntimeError, ValueError, OSError):
                continue
    elif os.getenv('IQRA_OFFLINE') != '1':
        with ThreadPoolExecutor(max_workers=5) as pool:
            jobs = {name:pool.submit(online, ayah, directory)
                    for name,directory in RECITERS.items()}
            for name, job in jobs.items():
                try:
                    yield name, job.result()
                except (httpx.HTTPError, RuntimeError, ValueError, OSError):
                    continue
