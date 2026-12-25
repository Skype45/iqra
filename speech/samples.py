"""Single-ayah reference loading. Only public reference tracks are cached in RAM.

Local references: speech/dataset/reference/<ayah>/<reciter>.wav|mp3, up to five per ayah.
An optional sidecar <reciter>.json may give {"reciter", "source", "license"}; without it
the licence is reported as "unverified". The older speech/references/<1-7>/ layout is
still read for Al-Fatihah only.
"""
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
from io import BytesIO
import json
import os
from pathlib import Path

import httpx

from speech.audio import load

ROOT = Path(__file__).parent
MAX_REFERENCES = 5
RECITERS = {
    'Al-Hussary': 'Husary_128kbps',
    'Al-Minshawi': 'Minshawy_Murattal_128kbps',
    'Alafasy': 'Alafasy_128kbps',
    'Al-Muaiqly': 'MaherAlMuaiqly128kbps',
    'Abdul Basit': 'Abdul_Basit_Murattal_192kbps',
}


def decode(source, wav_only=False):
    """Trimmed mono 16 kHz signal. Raises ValueError (AudioError) for unusable audio."""
    return load(source, ('WAV',) if wav_only else ('WAV', 'MP3'))[0]


def offline():
    return os.getenv('IQRA_OFFLINE') == '1'


def local_files(ayah):
    folder = ROOT/'dataset'/'reference'/ayah
    files = sorted(folder.glob('*.mp3')) + sorted(folder.glob('*.wav'))
    if ayah.startswith('001'):
        files += sorted((ROOT/'references'/str(int(ayah[3:]))).glob('*.wav'))
    return files


def _sidecar(path):
    try:
        meta = json.loads(path.with_suffix('.json').read_text(encoding='utf-8'))
        return meta if isinstance(meta, dict) else {}
    except (OSError, ValueError):
        return {}


def local_licenses(ayah):
    """Licence strings of the local references the service would use for this ayah."""
    return [str(_sidecar(path).get('license', 'unverified')) for path in local_files(ayah)[:MAX_REFERENCES]]


@lru_cache(maxsize=35)
def online(ayah, directory):
    url = f'https://everyayah.com/data/{directory}/{ayah}.mp3'
    with httpx.stream('GET', url, timeout=6) as response:
        response.raise_for_status()
        raw = bytearray()
        for chunk in response.iter_bytes():
            raw.extend(chunk)
            if len(raw) > 5_000_000:
                raise ValueError('Oversized track')
    return decode(BytesIO(raw))


def references(ayah):
    """List of dicts: id, name, source, license, audio. Empty when nothing is usable."""
    found = []
    local = local_files(ayah)
    if local:
        for path in local[:MAX_REFERENCES]:
            try:
                audio = decode(path)
            except (RuntimeError, ValueError, OSError):
                continue
            meta = _sidecar(path)
            found.append(dict(id=f'{ayah}/{path.stem}', name=str(meta.get('reciter', path.stem)),
                              source=str(meta.get('source', 'local file')),
                              license=str(meta.get('license', 'unverified')), audio=audio))
    elif not offline():
        with ThreadPoolExecutor(max_workers=MAX_REFERENCES) as pool:
            jobs = {name: (directory, pool.submit(online, ayah, directory))
                    for name, directory in RECITERS.items()}
            for name, (directory, job) in jobs.items():
                try:
                    audio = job.result()
                except (httpx.HTTPError, RuntimeError, ValueError, OSError):
                    continue
                found.append(dict(id=f'{ayah}/everyayah-{directory}', name=name,
                                  source=f'https://everyayah.com/data/{directory}/',
                                  license='unverified', audio=audio))
    return found


def samples(ayah):
    """(name, audio) pairs, kept for calibrate.py and older callers."""
    for ref in references(ayah):
        yield ref['name'], ref['audio']
