"""Arabic text folding and transcript-to-ayah alignment.

Canonical Uthmani text is never changed; folding is used only for matching, and every folded
letter keeps a pointer back to its canonical word (and, for the transcript, its timing).

Folding for matching is deliberately loose. It removes diacritics and Quranic marks, unifies
hamza/ya/ta-marbuta spellings and removes every alef form. Alef is spelled inconsistently between
Uthmani script (dagger alef, hamzat wasl: ٱلْعَٰلَمِينَ) and ASR output (العالمين, "إيا كان"),
and the general ASR cannot be relied on for it. The consequence: long-vowel length (mad) and
hamza-on-alef differences are invisible here. Word alignment is not a tajwid or makhraj check.
"""
import re

DIACRITICS = re.compile('[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]')
LETTER = re.compile('[\u0621-\u063a\u0641-\u064a]')
FOLD = {'آ': 'ا', 'أ': 'ا', 'إ': 'ا', 'ٱ': 'ا', 'ى': 'ي', 'ة': 'ه', 'ؤ': 'ء', 'ئ': 'ء'}
BASMALA = 'بسم الله الرحمن الرحيم'

# Engineering defaults, not calibrated against teacher labels.
UNCERTAIN_MAX_CER = .34     # up to about 1 letter in 3 differs -> "uncertain"
OMISSION_MIN_DELETED = .8   # at least 80% of a word's letters missing -> "possible_omission"
ADDITION_MIN_LETTERS = 3    # shorter extra runs are attached to the neighbouring word


def letters(text):
    """Same result as norm() in public/app-state.js (display/search normalization)."""
    text = DIACRITICS.sub('', text)
    text = re.sub('[آأإٱ]', 'ا', text).replace('ى', 'ي').replace('ة', 'ه')
    return re.sub(r'\s+', ' ', re.sub('[^\u0621-\u063a\u0641-\u064a\\s]', ' ', text)).strip()


def fold_word(chars):
    """Folded letters of one word as (letter, index into chars) pairs."""
    return [(FOLD.get(c, c), k) for k, c in enumerate(chars)
            if not DIACRITICS.match(c) and LETTER.match(FOLD.get(c, c)) and FOLD.get(c, c) != 'ا']


def folded(text):
    return ' '.join(''.join(c for c, _ in fold_word(w)) for w in text.split() if fold_word(w))


def words(text):
    """Canonical words that contain letters (pause marks and symbols are skipped)."""
    return [w for w in text.split() if fold_word(w)]


def strip_basmala(text):
    """Tanzil prefixes ayah 1 of most surahs with the Basmala; return (prefix, rest)."""
    parts = text.split()
    if letters(' '.join(parts[:4])) == letters(BASMALA):
        return ' '.join(parts[:4]), ' '.join(parts[4:])
    return '', text


def _edit_ops(a, b):
    """Minimum edit alignment of two letter lists.

    Returns (edits, ops) with ops ('=', i, j), ('s', i, j), ('d', i, None), ('i', None, j).
    Among alignments with the fewest edits it picks one with the fewest separate insertion or
    deletion runs (cost = (edits, runs), compared lexicographically; three-state DP). This keeps
    extra speech or a skipped word together as one run instead of spreading it over neighbours.
    """
    n, m = len(a), len(b)
    inf = (1 << 30, 1 << 30)
    add = lambda c, e, g: (c[0] + e, c[1] + g)
    # state 0: last op diagonal, 1: insertion, 2: deletion. cost[s][i][j], back[s][i][j] = previous state
    cost = [[[inf]*(m+1) for _ in range(n+1)] for _ in range(3)]
    back = [[[0]*(m+1) for _ in range(n+1)] for _ in range(3)]
    cost[0][0][0] = (0, 0)
    for i in range(n+1):
        for j in range(m+1):
            if i and j:
                options = [cost[s][i-1][j-1] for s in range(3)]
                k = min(range(3), key=options.__getitem__)
                cost[0][i][j], back[0][i][j] = add(options[k], a[i-1] != b[j-1], 0), k
            if j:
                options = [add(cost[0][i][j-1], 1, 1), add(cost[1][i][j-1], 1, 0), add(cost[2][i][j-1], 1, 1)]
                k = min(range(3), key=options.__getitem__)
                cost[1][i][j], back[1][i][j] = options[k], k
            if i:
                options = [add(cost[0][i-1][j], 1, 1), add(cost[1][i-1][j], 1, 1), add(cost[2][i-1][j], 1, 0)]
                k = min(range(3), key=options.__getitem__)
                cost[2][i][j], back[2][i][j] = options[k], k
    state = min(range(3), key=lambda s: cost[s][n][m])
    edits = cost[state][n][m][0]
    ops, i, j = [], n, m
    while i or j:
        previous = back[state][i][j]
        if state == 0:
            i, j = i-1, j-1
            ops.append(('=' if a[i] == b[j] else 's', i, j))
        elif state == 1:
            j -= 1
            ops.append(('i', None, j))
        else:
            i -= 1
            ops.append(('d', i, None))
        state = previous
    return edits, ops[::-1]


def heard_letters(transcript_chars):
    """Fold timed transcript characters. Input: dicts with char and optional start_ms, end_ms, probability."""
    out, token = [], []

    def flush():
        kept = [{**token[k], 'char': letter} for letter, k in fold_word([c['char'] for c in token])]
        if kept:
            # A spoken token's time span includes letters folded away (e.g. a leading alef).
            for key, edge, source in (('start_ms', 0, token[0]), ('end_ms', -1, token[-1])):
                if source.get(key) is not None:
                    kept[edge][key] = source[key]
        out.extend(kept)
        token.clear()
    for c in transcript_chars:
        if c['char'].isspace():
            flush()
        else:
            token.append(c)
    flush()
    return out


def chars_from_text(text):
    return [{'char': c} for c in text]


def align(expected_words, heard):
    """Align canonical words with folded, timed transcript letters.

    Letter-level alignment means ASR word splits and merges ("إيا ك", "وإياكنستعين") do not
    count as errors. Returns (rows, edit_distance); rows follow the canonical word order, with
    extra speech inserted as possible_addition rows.
    """
    expected = [(c, w) for w, word in enumerate(expected_words) for c, _ in fold_word(word)]
    cost, ops = _edit_ops([c for c, _ in expected], [h['char'] for h in heard])
    stats = [dict(errors=0, deleted=0, heard=[]) for _ in expected_words]
    pending = []   # inserted heard letters waiting to be placed
    extras = []    # (after_word_count, letters)

    def place(next_word):
        if not pending:
            return
        before = next_word - 1  # word index on the left; -1 = before the first word
        if len(pending) >= ADDITION_MIN_LETTERS:
            extras.append((before + 1, list(pending)))
        else:
            target = before if before >= 0 else next_word
            if 0 <= target < len(stats):
                stats[target]['errors'] += len(pending)
                stats[target]['heard'].extend(pending)
        pending.clear()
    current = 0
    for op, i, j in ops:
        if op == 'i':
            # Inside a word (both neighbours in the same word) counts towards that word.
            pending.append(heard[j])
            continue
        word = expected[i][1]
        if pending and word == current and i > 0 and expected[i-1][1] == word:
            stats[word]['errors'] += len(pending)
            stats[word]['heard'].extend(pending)
            pending.clear()
        place(word)
        current = word
        if op == 'd':
            stats[word]['errors'] += 1
            stats[word]['deleted'] += 1
        else:
            stats[word]['errors'] += op == 's'
            stats[word]['heard'].append(heard[j])
    place(len(expected_words))

    rows = []
    for w, word in enumerate(expected_words):
        size = len(fold_word(word))
        s = stats[w]
        cer = s['errors']/size
        if not s['errors']:
            status = 'match'
        elif s['deleted'] >= OMISSION_MIN_DELETED*size and len(s['heard']) <= 1:
            status = 'possible_omission'
        elif cer <= UNCERTAIN_MAX_CER:
            status = 'uncertain'
        else:
            status = 'possible_substitution'
        rows.append(_row(w+1, None, word, s['heard'], status, s['errors'], round(cer, 3)))
    for after, extra in sorted(extras, key=lambda e: e[0], reverse=True):
        rows.insert(after, _row(None, after, None, extra, 'possible_addition', len(extra), None))
    return rows, cost


def _row(position, after, expected, heard, status, errors, cer):
    times = [h for h in heard if h.get('start_ms') is not None]
    probs = [h['probability'] for h in heard if h.get('probability') is not None]
    return dict(position=position, after_position=after, expected=expected,
                heard=''.join(h['char'] for h in heard), status=status, char_errors=errors, cer=cer,
                start_ms=min(h['start_ms'] for h in times) if times else None,
                end_ms=max(h['end_ms'] for h in times) if times else None,
                asr_probability=round(sum(probs)/len(probs), 3) if probs else None)


def align_ayah(text, heard, optional_basmala=False):
    """Align an ayah. With optional_basmala, a recited Basmala before the ayah is accepted.

    Returns dict(rows, basmala_recited, edit_distance)."""
    target = words(text)
    rows, cost = align(target, heard)
    result = dict(rows=rows, basmala_recited=False, edit_distance=cost)
    if optional_basmala:
        prefix = words(BASMALA)
        with_basmala, cost_b = align(prefix + target, heard)
        if cost_b < cost:
            kept = [r for r in with_basmala if (r['position'] or r['after_position'] + 1) > len(prefix)]
            for r in kept:
                if r['position']:
                    r['position'] -= len(prefix)
                else:
                    r['after_position'] -= len(prefix)
            result = dict(rows=kept, basmala_recited=True, edit_distance=cost_b)
    return result


def summary(rows):
    counts = dict(expected_words=sum(r['position'] is not None for r in rows))
    for status in ('match', 'uncertain', 'possible_substitution', 'possible_omission', 'possible_addition'):
        counts[status] = sum(r['status'] == status for r in rows)
    return counts
