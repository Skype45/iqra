"""Canonical Quran text (Tanzil Uthmani, CC BY 3.0, used verbatim) for expected words."""
from functools import lru_cache
import json
import os
from pathlib import Path

from speech import arabic

DEFAULT = Path(__file__).parent.parent/'storage'/'app'/'quran'/'quran_uthmani.json'


@lru_cache
def text():
    data = json.loads(Path(os.getenv('IQRA_QURAN_TEXT', DEFAULT)).read_text(encoding='utf-8'))
    if len(data['text']) != 114 or sum(map(len, data['text'])) != 6236:
        raise ValueError('Quran text must contain 114 surahs and 6236 ayat')
    return data


def ayah(ayah_id):
    """Return dict(text, words, optional_basmala) for a six-digit ayah ID, without the Basmala prefix."""
    surah, number = int(ayah_id[:3]), int(ayah_id[3:])
    verses = text()['text'][surah-1]
    if not 1 <= number <= len(verses):
        raise KeyError(ayah_id)
    verse = verses[number-1]
    optional = surah not in (1, 9) and number == 1
    if optional:
        verse = arabic.strip_basmala(verse)[1]
    return dict(text=verse, words=arabic.words(verse), optional_basmala=optional)
