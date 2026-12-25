"""Import single-ayah reference recordings into the dataset.

    python -m speech.import_references --ayat 001001-001007                  # EveryAyah, 5 default reciters
    python -m speech.import_references --ayat 112001-112004 --everyayah Husary_128kbps=Al-Hussary
    python -m speech.import_references --ayat 001001-001007 --from-dir D:/minshawi --reciter Al-Minshawi \
        --source "CD, 1998 edition" --license "permission letter 2027-01-10"

For each ayah and reciter:
  reference/original/<reciter>/<ayah>.<ext>   the original bytes, unchanged (local copies keep timestamps)
  reference/<ayah>/<reciter>.wav              derived mono 16 kHz PCM16, resampled only, NOT trimmed
  reference/<ayah>/<reciter>.json             reciter, source, licence, checksums (read by the service)
and one manifest row (split=reference, label=unknown, review_status=unreviewed). Licences are
recorded as given; the default "unverified" means internal research use only. Public download
does not grant redistribution or training rights. The service uses these local files instead of
downloading references at request time. Re-running skips files whose checksums still match.
"""
import argparse
import json
import re
import shutil
import sys
import time
from io import BytesIO
from math import gcd
from pathlib import Path

import httpx
import numpy as np
import soundfile as sf
from scipy.signal import resample_poly

from speech import manifest, samples

RATE = 16000
MAX_BYTES = 20_000_000
EVERYAYAH = 'https://everyayah.com/data/{directory}/{ayah}.mp3'


def slug(name):
    return re.sub(r'[^A-Za-z0-9]+', '-', name).strip('-') or 'reciter'


def ayah_range(text):
    """'001001-001007,112001' -> ['001001', ..., '001007', '112001'] (ranges stay inside one surah)."""
    ids = []
    for part in text.split(','):
        start, _, end = part.strip().partition('-')
        end = end or start
        if not (re.fullmatch(r'\d{6}', start) and re.fullmatch(r'\d{6}', end) and start[:3] == end[:3] <= '114'):
            raise ValueError(f'Bad ayah range {part!r}; use six-digit IDs within one surah')
        ids += [f'{start[:3]}{n:03d}' for n in range(int(start[3:]), int(end[3:])+1)]
    return ids


def derive(raw):
    """Mono 16 kHz float32 from audio bytes, without trimming. Raises ValueError when undecodable."""
    try:
        data, rate = sf.read(BytesIO(raw), dtype='float32', always_2d=True)
    except (RuntimeError, sf.LibsndfileError) as error:
        raise ValueError('undecodable audio') from error
    if not len(data):
        raise ValueError('empty audio')
    data = data.mean(axis=1)
    divisor = gcd(RATE, rate)
    data = resample_poly(data, RATE//divisor, rate//divisor).astype(np.float32)
    if not np.isfinite(data).all():
        raise ValueError('invalid samples')
    return np.clip(data, -1, 1)


def fetch(url):
    with httpx.stream('GET', url, timeout=20, follow_redirects=True) as response:
        response.raise_for_status()
        raw = bytearray()
        for chunk in response.iter_bytes():
            raw.extend(chunk)
            if len(raw) > MAX_BYTES:
                raise ValueError('oversized download')
    return bytes(raw)


def _reader(path):
    def read():
        if path is None:
            raise ValueError('missing file')
        return path.read_bytes()
    return read


def import_one(root, rows, ayah, reciter, source, license, original_name, get_raw, keep_original, force=False):
    """Import one reference. Returns 'imported', 'unchanged' or raises ValueError/httpx.HTTPError."""
    name = slug(reciter)
    original = root/'reference'/'original'/name/original_name
    derived = root/'reference'/ayah/f'{name}.wav'
    relative = derived.relative_to(root).as_posix()
    existing = next((r for r in rows if r['file'] == relative), None)
    if (existing and not force and original.is_file() and derived.is_file()
            and existing['sha256'] == manifest.sha256(derived)):
        return 'unchanged'
    raw = get_raw()
    signal = derive(raw)
    original.parent.mkdir(parents=True, exist_ok=True)
    derived.parent.mkdir(parents=True, exist_ok=True)
    keep_original(original, raw)
    sf.write(derived, signal, RATE, subtype='PCM_16')
    digest = manifest.sha256(derived)
    meta = dict(reciter=reciter, source=source, license=license, riwayah=manifest.RIWAYAH,
                original=original.relative_to(root).as_posix(), original_sha256=manifest.sha256(original),
                sha256=digest, derived='mono 16 kHz PCM16, resampled only, no trimming',
                duration_ms=round(len(signal)*1000/RATE),
                basmala='this track is the Basmala (Tanzil 1:1)' if ayah == '001001' else 'unverified',
                imported=time.strftime('%Y-%m-%d'))
    derived.with_suffix('.json').write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding='utf-8')
    row = existing or {c: '' for c in manifest.COLUMNS + manifest.EXTRA}
    row.update(file=relative, speaker_id=name, surah=str(int(ayah[:3])), ayah=str(int(ayah[3:])),
               riwayah=manifest.RIWAYAH, reciter=reciter, source=source, license=license, split='reference',
               label=row.get('label') or 'unknown', waqaf_context=row.get('waqaf_context') or 'unknown',
               review_status=row.get('review_status') or 'unreviewed', sha256=digest)
    if not existing:
        rows.append(row)
    return 'imported'


def main(argv=None):
    parser = argparse.ArgumentParser(description='Import reference recordings with checksums.')
    parser.add_argument('--ayat', required=True, help='e.g. 001001-001007,112001-112004')
    parser.add_argument('--root', type=Path, default=manifest.ROOT)
    parser.add_argument('--everyayah', action='append', metavar='DIRECTORY=RECITER',
                        help='EveryAyah directory and reciter name; default: the service reciters')
    parser.add_argument('--from-dir', type=Path, help='Local folder with <ayah_id>.wav/.mp3 files')
    parser.add_argument('--reciter', help='Reciter name for --from-dir')
    parser.add_argument('--source', help='Source description for --from-dir')
    parser.add_argument('--license', default='unverified')
    parser.add_argument('--force', action='store_true', help='Re-import even when checksums match')
    args = parser.parse_args(argv)
    sys.stdout.reconfigure(encoding='utf-8')
    root = args.root.resolve()
    root.mkdir(parents=True, exist_ok=True)
    path = root/'manifest.csv'
    columns, rows = manifest.load(path) if path.is_file() else (manifest.COLUMNS + manifest.EXTRA, [])
    jobs = []
    if args.from_dir:
        if not (args.reciter and args.source):
            parser.error('--from-dir needs --reciter and --source')
        for ayah in ayah_range(args.ayat):
            found = [p for p in (args.from_dir/f'{ayah}{ext}' for ext in ('.wav', '.mp3', '.flac')) if p.is_file()]
            local = found[0] if found else None
            jobs.append((ayah, args.reciter, args.source, local.name if local else f'{ayah}.wav',
                         _reader(local), (lambda dest, raw, p=local: shutil.copy2(p, dest))))
    else:
        pairs = [item.split('=', 1) for item in args.everyayah] if args.everyayah else \
            [(d, n) for n, d in samples.RECITERS.items()]
        for ayah in ayah_range(args.ayat):
            for directory, reciter in pairs:
                url = EVERYAYAH.format(directory=directory, ayah=ayah)
                jobs.append((ayah, reciter, f'https://everyayah.com/data/{directory}/', f'{ayah}.mp3',
                             (lambda u=url: fetch(u)), (lambda dest, raw: dest.write_bytes(raw))))
    counts = dict(imported=0, unchanged=0, failed=0)
    for ayah, reciter, source, original_name, get_raw, keep in jobs:
        try:
            outcome = import_one(root, rows, ayah, reciter, source, args.license, original_name, get_raw, keep,
                                 args.force)
        except (ValueError, OSError, httpx.HTTPError) as error:
            outcome = 'failed'
            print(f'failed    {ayah} {reciter}: {error}')
        counts[outcome] += 1
        if outcome == 'imported':
            print(f'imported  {ayah} {reciter}')
    manifest.save(path, rows, columns)
    print(counts, '->', path)
    result = manifest.validate(root, rows, columns)
    dupes = [i for i in result['issues'] if i['code'] in ('duplicate_audio', 'corrupt_audio', 'file_missing')]
    for issue in dupes:
        print(issue['level'], issue['code'], issue['file'], issue['message'])
    return 1 if counts['failed'] or dupes else 0


if __name__ == '__main__':
    sys.exit(main())
