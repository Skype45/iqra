"""Acoustic measurements for ghunnah and qalqalah (research only; no detector uses them).

Positions come from speech.tajwid (rules read from the Uthmani marks) and time spans from the
letter-level forced alignment in speech.align. The signal itself is then measured:

ghunnah (nasal sound held about 2 counts)
  murmur_ms        length of the nasal murmur found in the signal near the letter (0 if none)
  duration_ratio   murmur_ms / median letter length of the same recording (relative to tempo)
  nasal_db         low band (80-400 Hz) minus high band (1-4 kHz) energy over the murmur, minus the
                   recording's voiced median of the same quantity. A nasal murmur keeps low-frequency
                   energy while the mouth is closed, so it is strongly positive.

qalqalah (echoing release of ق ط ب ج د with sukun)
  closure_db       how far energy drops in the letter (the closure) below the window's median
  burst_db         largest energy rise over 10 ms after the closure (relative, gain-independent)
  release_db       loudest 5 ms within 60 ms after the closure, relative to the recording's voiced
                   median: an unreleased stop stays quiet here (used for the score)
  echo_ms          how long energy stays within 12 dB of the release peak (the short bounce)

CTC alignment marks a letter where it is emitted, which is usually at the END of the sound: the
nasal murmur of نّ or the closure of a qalqalah letter lies mostly before the letter's aligned span
(sound-rules-v1 measured the spans directly and could not separate rules from controls). So the
alignment is used only as an anchor, and the sound itself is located in the signal:
  * the nasal murmur is the contiguous run of voiced frames whose low/high band ratio is at least
    NASAL_DB above the recording's voiced median, ending near the anchor;
  * the qalqalah closure is searched from the previous letter's anchor onwards. These measurements are compared with teacher labels in
speech.experiment before anything is shown to learners.
"""
import numpy as np

from speech import tajwid

VERSION = 'sound-rules-v2+' + tajwid.VERSION
NASAL_DB = 10      # murmur threshold above the voiced median (low minus high band)
RATE = 16000
HOP = 80            # 5 ms
WINDOW = 400        # 25 ms
NASAL_TYPES = ('mushaddad', 'ikhfa', 'iqlab', 'idgham', 'ikhfa_shafawi')


def frames_db(signal, hop=HOP, window=WINDOW):
    """(total energy dB, low band dB, high band dB) per hop."""
    x = np.asarray(signal, dtype=np.float64)
    if len(x) < window:
        x = np.pad(x, (0, window-len(x)))
    count = 1 + (len(x)-window)//hop
    index = np.arange(window)[None, :] + hop*np.arange(count)[:, None]
    spectrum = np.abs(np.fft.rfft(x[index]*np.hanning(window), axis=1))**2
    freqs = np.fft.rfftfreq(window, 1/RATE)
    band = lambda lo, hi: 10*np.log10(spectrum[:, (freqs >= lo) & (freqs < hi)].sum(axis=1) + 1e-10)
    return band(0, 8000), band(80, 400), band(1000, 4000)


def _span(start_ms, end_ms, total):
    a = max(0, int(start_ms*RATE/1000/HOP))
    return a, max(a+1, min(total, int(np.ceil(end_ms*RATE/1000/HOP))))


def positions(text, result):
    """Ghunnah and qalqalah positions with their aligned spans (ms). result: speech.align.analyse()."""
    letters = tajwid.letters(text)
    rows = {r['letter']: (k, r) for k, r in enumerate(result['letters']) if 'letter' in r}
    tokens = result['letters']
    nasal, echo, seen = [], [], set()
    for i, x in enumerate(letters):
        if x['ghunnah'] and x['ghunnah_at'] not in seen and x['ghunnah_at'] in rows:
            seen.add(x['ghunnah_at'])
            k, row = rows[x['ghunnah_at']]
            end = row['end_ms']
            # Tanwin with fathah: the written alef after it is not pronounced; the nasal may sit there.
            if x['harakah'] == '\u064b' and k+1 < len(tokens) and tokens[k+1].get('char') == 'ا':
                end = tokens[k+1]['end_ms']
            nasal.append(dict(letter=x['ghunnah_at'], word=x['word'], char=letters[x['ghunnah_at']]['char'],
                              type=x['ghunnah'], start_ms=row['start_ms'], end_ms=end))
        if x['qalqalah'] and i in rows:
            k, row = rows[i]
            echo.append(dict(letter=i, word=x['word'], char=x['char'], type=x['qalqalah'],
                             start_ms=row['start_ms'], end_ms=row['end_ms'], last=k == len(tokens)-1))
    return nasal, echo


def measure(signal, text, result):
    """dict(version, ghunnah=[...], qalqalah=[...]) for one aligned recording."""
    total, low, high = frames_db(signal)
    n = len(total)
    tempo_ms = (result['tempo_frames'] or 0)*20
    letters = tajwid.letters(text)
    nasal, echo = positions(text, result)
    floor = np.percentile(total, 90) - 25
    ratio = low - high
    carriers = {g['letter'] for g in nasal}
    # Controls on the same recording: ن/م with a short vowel (no ghunnah expected) and other letters
    # with sukun (no qalqalah expected). Correct recitation should separate them from the rule positions.
    nasal_controls, echo_controls = [], []
    tokens = result['letters']
    for k, r in enumerate(tokens):
        if 'letter' not in r or r['letter'] in carriers:
            continue
        x = letters[r['letter']]
        if x['silent'] or x['shadda'] or r['mad']:
            continue
        item = dict(letter=r['letter'], word=x['word'], char=x['char'], type='control',
                    start_ms=r['start_ms'], end_ms=r['end_ms'], last=k == len(tokens)-1)
        if x['char'] in 'نم' and x['harakah'] in (tajwid.FATHA, tajwid.KASRA, tajwid.DAMMA):
            nasal_controls.append(item)
        elif (x['harakah'] == tajwid.SUKUN and not x['qalqalah'] and x['char'] not in 'نماويىلر'
              and not x['ghunnah']):
            echo_controls.append(item)
    voiced = total > floor
    level = float(np.median(total[voiced])) if voiced.any() else float(np.median(total))
    centre = float(np.median(ratio[voiced])) if voiced.any() else 0.0
    starts = {r['letter']: (k, r) for k, r in enumerate(tokens) if 'letter' in r}
    for g in nasal + nasal_controls:
        k, row = starts[g['letter']]
        previous = tokens[k-1]['start_ms'] if k else max(0, row['start_ms'] - 300)
        run = nasal_run(ratio, voiced, centre, previous, row['start_ms'], g['end_ms'] + 60, n)
        g['murmur_ms'] = (run[1] - run[0])*HOP*1000//RATE if run else 0
        g['duration_ratio'] = round(g['murmur_ms']/tempo_ms, 3) if tempo_ms else None
        g['nasal_db'] = round(float(np.median(ratio[run[0]:run[1]])) - centre, 2) if run else None
        g['murmur_start_ms'] = run[0]*HOP*1000//RATE if run else None
        g['murmur_end_ms'] = run[1]*HOP*1000//RATE if run else None
    for q in echo + echo_controls:
        k, row = starts[q['letter']]
        q['search_ms'] = max(tokens[k-1]['start_ms'] if k else 0, row['start_ms'] - 250)
        q.update(qalqalah_window(total, q['search_ms'], q['end_ms'], q['last'], level))
    return dict(version=VERSION, ghunnah=nasal, qalqalah=echo, nasal_controls=nasal_controls,
                echo_controls=echo_controls)


def nasal_run(ratio, voiced, centre, lo_ms, anchor_ms, hi_ms, n, gap=2):
    """(start, end) frames of the nasal murmur nearest the anchor within [lo_ms, hi_ms], or None."""
    lo, hi = _span(lo_ms, hi_ms, n)
    mask = (ratio[lo:hi] > centre + NASAL_DB) & voiced[lo:hi]
    runs, start, quiet = [], None, 0
    for t, on in enumerate(mask):
        if on:
            start = t if start is None else start
            quiet = 0
        elif start is not None:
            quiet += 1
            if quiet > gap:
                runs.append((start, t - quiet + 1))
                start, quiet = None, 0
    if start is not None:
        runs.append((start, len(mask) - quiet))
    anchor = _span(anchor_ms, anchor_ms, n)[0]
    # At least 20 ms, and centred before the anchor (+40 ms): a sound that ends after this letter's
    # emission belongs to the next letter, which CTC emits at the end of that sound.
    runs = [(a + lo, b + lo) for a, b in runs if b - a >= 4 and (a + b)/2 + lo <= anchor + 8]
    if not runs:
        return None
    return min(runs, key=lambda r: (max(0, r[0] - anchor, anchor - r[1]), -(r[1] - r[0])))


def qalqalah_window(total, start_ms, end_ms, last=False, level=None):
    """closure_db, burst_db, release_db, echo_ms for one qalqalah letter (energy contour, dB per 5 ms).
    level: the recording's voiced median energy (release_db is relative to it)."""
    n = len(total)
    a, b = _span(start_ms - 20, end_ms + (200 if last else 40), n)
    e = total[a:b]
    empty = dict(closure_db=None, burst_db=None, release_db=None, echo_ms=None)
    if len(e) < 6:
        return empty
    search = max(1, int(len(e)*.7))
    low = int(np.argmin(e[:search]))
    after = e[low:low+14]
    rise = after[2:] - after[:len(after)-2]
    if not len(rise):
        return dict(empty, closure_db=round(float(np.median(e) - e[low]), 2), burst_db=0.0, echo_ms=0)
    jump = int(np.argmax(rise))
    peak_at = low + jump + 2
    peak = e[peak_at:min(len(e), peak_at+6)].max()
    tail = e[peak_at:]
    held = np.argmax(tail < peak - 12) if np.any(tail < peak - 12) else len(tail)
    release = float(e[low+1:low+13].max()) if low+1 < len(e) else float(e[low])
    return dict(closure_db=round(float(np.median(e) - e[low]), 2), burst_db=round(float(rise[jump]), 2),
                release_db=round(release - (level if level is not None else float(np.median(e))), 2),
                echo_ms=int(held*HOP*1000/RATE))


def ghunnah_score(found, reference):
    """Largest |log(duration ratio / reference median)| at ghunnah positions the references share.
    reference: {letter index: [duration ratios]}. None when nothing compares."""
    deviations = [abs(np.log(g['duration_ratio']/np.median(reference[g['letter']])))
                  for g in found if g['duration_ratio'] and reference.get(g['letter'])]
    return round(float(max(deviations)), 4) if deviations else None


def qalqalah_score(found, reference):
    """Largest release deficit in dB: reference median release_db minus this release_db (positive =
    quieter release than the reciters). reference: {letter index: [release_db]}."""
    deficits = [float(np.median(reference[q['letter']])) - q['release_db']
                for q in found if q['release_db'] is not None and reference.get(q['letter'])]
    return round(max(deficits), 3) if deficits else None


def unreleased(signal, start_ms, end_ms, last=False):
    """Probe edit: from the closure to the end of the search window the signal is replaced by the
    recording's own background noise, as if the stop were held and never released. start_ms is the
    search start (measure() stores it as search_ms). Timing is unchanged, so the alignment still applies."""
    total, _, _ = frames_db(signal)
    a, b = _span(start_ms - 20, end_ms + (200 if last else 40), len(total))
    search = max(1, int((b-a)*.7))
    low = a + int(np.argmin(total[a:a+search]))
    s, t = low*HOP, min(len(signal), b*HOP)
    if t - s < 4*HOP:
        return None
    out = np.array(signal, dtype=np.float32, copy=True)
    quiet = int(np.argmin(total))*HOP
    floor = np.resize(out[quiet:quiet+WINDOW], t-s)
    out[s:t] = floor
    return out
