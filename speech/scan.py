"""Identify which ayah was recited, from the transcript alone, within the scan scope.

Scope: the planned practice set in coverage.json (Al-Fatihah and Ad-Duha to An-Nas, 164 ayat).
Similarity is text-only (folded letters, see arabic.py), so it identifies *what* was recited, not
how well. Scores are similarities in [0, 1], not probabilities.

Decision rules (engineering defaults, checked with evaluate_scan.py, not calibrated on learners):
* no_match  - best similarity below MATCH_MIN and no convincing partial match.
* ambiguous - another candidate is within MARGIN of the best; or the best ayah's text is repeated
              elsewhere in scope, identically (Al-Kafirun 3 and 5) or inside a longer ayah
              (Al-Fatihah 3 inside the Basmala, At-Takathur 3 inside 4); or only part of an ayah
              was heard.
              The user must confirm; a repeated phrase is never assigned to one ayah.
* match     - one clear candidate.
"""
from collections import Counter
from functools import lru_cache

from speech import arabic, coverage, quran

MATCH_MIN = .6        # minimum full-ayah similarity for a match
MARGIN = .15          # runner-up within this similarity -> ambiguous
PARTIAL_MIN = .85     # transcript found almost verbatim inside an ayah...
PARTIAL_COVERAGE = .6 # ...but covering less than this share of it -> partial, ambiguous
PREFILTER = 12        # candidates scored exactly after the trigram prefilter
SHOW = 5              # candidates returned


def _letters(text):
    return ''.join(arabic.folded(text).split())


def _trigrams(s):
    s = f'##{s}#'
    return Counter(s[k:k+3] for k in range(len(s)-2))


@lru_cache
def index():
    """Scan scope as (ayah_id, folded letters, trigram counts), plus repeated texts:
    related[ayah_id] = other ayat whose text equals or contains this ayah's text."""
    entries = []
    for entry in coverage.manifest()['planned']:
        for number in range(1, entry['ayat']+1):
            ayah_id = f"{entry['surah']:03d}{number:03d}"
            letters = _letters(quran.ayah(ayah_id)['text'])
            entries.append((ayah_id, letters, _trigrams(letters)))
    related = {ayah_id: [other for other, text, _ in entries if other != ayah_id and letters in text]
               for ayah_id, letters, _ in entries}
    return entries, related


def levenshtein(a, b):
    previous = list(range(len(b)+1))
    for i, ca in enumerate(a, 1):
        current = [i]
        for j, cb in enumerate(b, 1):
            current.append(min(previous[j-1] + (ca != cb), previous[j] + 1, current[j-1] + 1))
        previous = current
    return previous[-1]


def infix_distance(needle, hay):
    """Edits to match needle anywhere inside hay (free gaps at both ends of hay)."""
    previous = [0]*(len(hay)+1)
    for i, cn in enumerate(needle, 1):
        current = [i]
        for j, ch in enumerate(hay, 1):
            current.append(min(previous[j-1] + (cn != ch), previous[j] + 1, current[j-1] + 1))
        previous = current
    return min(previous)


def _cosine(a, b):
    dot = sum(v*b.get(k, 0) for k, v in a.items())
    norm = (sum(v*v for v in a.values()) * sum(v*v for v in b.values())) ** .5
    return dot/norm if norm else 0.


def rank(heard):
    """Ranked candidate dicts for a transcript (raw text). Empty list when nothing was heard."""
    letters = _letters(heard)
    if not letters:
        return []
    variants = [letters]
    basmala = _letters(arabic.BASMALA)
    if letters.startswith(basmala) and len(letters) > len(basmala):
        variants.append(letters[len(basmala):])  # a recited Basmala before ayah 1 of a surah
    entries, related = index()
    grams = [_trigrams(v) for v in variants]
    shortlist = sorted(entries, key=lambda e: -max(_cosine(g, e[2]) for g in grams))[:PREFILTER]
    # Always score the ayat that repeat the leading candidate's text, so they can be offered.
    extra = {a for a in related[shortlist[0][0]]} - {e[0] for e in shortlist}
    shortlist += [e for e in entries if e[0] in extra]
    found = []
    for ayah_id, text, _ in shortlist:
        best = max(variants, key=lambda v: -levenshtein(v, text)/max(len(v), len(text)))
        similarity = 1 - levenshtein(best, text)/max(len(best), len(text))
        inside = infix_distance(best, text)
        partial = 1 - inside/len(best)
        found.append(dict(ayah_id=ayah_id, surah=int(ayah_id[:3]), ayah=int(ayah_id[3:]),
                          similarity=round(similarity, 3), partial_similarity=round(partial, 3),
                          ayah_coverage=round(min(1., max(0, len(best) - inside)/len(text)), 3),
                          repeated_in=related[ayah_id]))
    found.sort(key=lambda c: (-c['similarity'], c['ayah_id']))
    return found


def decide(candidates):
    """Return (status, reason, shown candidates)."""
    if not candidates:
        return 'no_match', 'no_speech', []
    best = candidates[0]
    if best['similarity'] < MATCH_MIN:
        partial = sorted((c for c in candidates if c['partial_similarity'] >= PARTIAL_MIN),
                         key=lambda c: (-c['partial_similarity'], c['ayah_id']))
        if partial:
            return 'ambiguous', 'partial', partial[:SHOW]
        return 'no_match', 'low_similarity', candidates[:SHOW]
    close = [c for c in candidates[1:] if best['similarity'] - c['similarity'] <= MARGIN]
    if best['repeated_in']:
        repeats = [c for c in candidates if c['ayah_id'] in best['repeated_in']]
        rest = [c for c in candidates[1:] if c not in repeats]
        return 'ambiguous', 'repeated_text', ([best] + repeats + rest)[:max(SHOW, 1+len(repeats))]
    if close:
        return 'ambiguous', 'close_scores', candidates[:SHOW]
    if best['ayah_coverage'] < PARTIAL_COVERAGE:
        return 'ambiguous', 'partial', candidates[:SHOW]
    return 'match', None, candidates[:SHOW]
