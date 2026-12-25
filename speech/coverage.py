"""Assessment coverage, read from coverage.json (the single source of truth)."""
import json
from functools import lru_cache
from pathlib import Path

PATH = Path(__file__).parent/'coverage.json'


@lru_cache
def manifest():
    data = json.loads(PATH.read_text(encoding='utf-8'))
    for entry in data['assessment'] + data['planned']:
        if not (1 <= entry['surah'] <= 114 and 1 <= entry['ayat'] <= 286):
            raise ValueError(f'Invalid coverage entry {entry}')
    return data


def ayah_ids():
    return [f"{s['surah']:03d}{a:03d}" for s in manifest()['assessment'] for a in range(1, s['ayat']+1)]


def supported(ayah):
    return ayah in set(ayah_ids())


def detectors():
    return manifest()['detectors']
