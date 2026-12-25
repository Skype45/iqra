"""Expected tajwid context read from the Tanzil Uthmani text (rule-based, research use only).

letters(text) splits an ayah into letters with their marks and annotates:
  * the spelling used as a forced-alignment target for the wav2vec2 Arabic model (alef wasla and
    the superscript (dagger) alef are spelled as alef; small waw/ya of silah are not spelled);
  * expected mad letters and their type, for recitation that stops (waqaf) at the end of the ayah:
      tabii     natural mad, 2 counts
      muttasil  maddah, hamza follows in the same word, 4-5 counts
      munfasil  maddah at the end of a word, next word starts with hamza, 2-5 counts (Hafs: 4-5)
      lazim     maddah, shaddah or sukun follows in the same word, 6 counts
      far_i     other maddah
      arid      in the last word, one letter before the stop: 2, 4 or 6 counts (choice of reciter)
      dropped   mad letter before alef wasla: not lengthened in connected reading
  * letters with a likely competitor: the specification's pairs (ح/ه, ع/hamza, ق/ك, ص/س) and the
    substitutions Malay-speaking adult learners are commonly reported to make (ث→س, ذ→ز, ظ→ز/ذ,
    ض→د, ط→ت, خ→ك/ح, غ→ر). The learner pairs are a teaching hypothesis that a qualified teacher must
    confirm on pilot recordings (LEARNER_PAIRS_CONFIRMED stays False until then).

  * expected ghunnah (nasal sound held about 2 counts), with ghunnah_at = index of the letter whose
    segment carries it:
      mushaddad      ن or م with shaddah
      ikhfa          nun sakinah or tanwin before ت ث ج د ذ ز س ش ص ض ط ظ ف ق ك
      iqlab          nun sakinah or tanwin before ب (pronounced as a hidden mim)
      idgham         nun sakinah or tanwin before ي ن م و in the next word (carried by that letter)
      ikhfa_shafawi  mim sakinah before ب
    Not ghunnah: izhar before the throat letters, idgham without ghunnah before ل ر, a nun or tanwin
    at the stop;
  * expected qalqalah on ق ط ب ج د: sughra with a written sukun, kubra on the last letter at the
    stop (waqaf), where the vowel is dropped.

These are textbook rules applied to the written marks. They do not cover every case (for example
silah after hā' al-kināyah is only flagged, sakt and other riwayat are ignored); a qualified teacher
should check any use beyond Al-Fatihah.
"""
FATHA, DAMMA, KASRA, SUKUN, SHADDA = '\u064e', '\u064f', '\u0650', '\u0652', '\u0651'
TANWIN = {'\u064b': 'fathatan', '\u064c': 'dammatan', '\u064d': 'kasratan'}
MADDAH = '\u0653'
DAGGER_ALEF = '\u0670'
WASLA = '\u0671'
SILENT = '\u06df'          # small high rounded zero: letter not pronounced
SILAH = {'\u06e5': 'و', '\u06e6': 'ي'}
HAMZA = ('ء', 'أ', 'إ', 'ؤ', 'ئ', 'آ')
SPEC_PAIRS = {'ح': ('ه',), 'ه': ('ح',), 'ع': HAMZA, 'ق': ('ك',), 'ك': ('ق',), 'ص': ('س',), 'س': ('ص',),
              **{h: ('ع',) for h in HAMZA}}
# Target letter -> the easier letter a Malay-speaking learner may say instead (directional).
LEARNER_PAIRS = {'ث': ('س',), 'ذ': ('ز',), 'ظ': ('ز', 'ذ'), 'ض': ('د',), 'ط': ('ت',), 'خ': ('ك', 'ح'),
                 'غ': ('ر',)}
LEARNER_PAIRS_CONFIRMED = False
CONFUSABLE = {**SPEC_PAIRS, **LEARNER_PAIRS}
COUNTS = dict(tabii=(2, 2), muttasil=(4, 5), munfasil=(4, 5), lazim=(6, 6), far_i=(4, 6), arid=(2, 6))
VOWEL_FOR = {'ا': FATHA, 'ى': FATHA, 'و': DAMMA, 'ي': KASRA}
QALQALAH = 'قطبجد'
IKHFA = 'تثجدذزسشصضطظفقك'
IDGHAM_GHUNNAH = 'ينمو'
VERSION = 'tajwid-rules-v3'


def _is_letter(ch):
    return '\u0621' <= ch <= '\u064a' or ch in (WASLA, DAGGER_ALEF)


def letters(text):
    """List of dicts per letter: word, char, target, harakah, shadda, maddah, silent, silah, mad, confusable."""
    out = []
    for w, word in enumerate(text.split()):
        for ch in word:
            if ch == DAGGER_ALEF and out and out[-1]['word'] == w and out[-1]['char'] == 'ى':
                out[-1]['dagger'] = True  # alef maqsura with superscript alef: one long ā
            elif _is_letter(ch) and ch != 'ـ':
                out.append(dict(word=w, char=ch, target='ا' if ch in (WASLA, DAGGER_ALEF) else ch,
                                harakah=None, shadda=False, maddah=False, silent=False, silah=None,
                                mad=None, confusable=None))
            elif out and out[-1]['word'] == w:
                last = out[-1]
                if ch in (FATHA, DAMMA, KASRA, SUKUN):
                    last['harakah'] = ch
                elif ch in TANWIN:
                    last['harakah'] = ch
                elif ch == SHADDA:
                    last['shadda'] = True
                elif ch == MADDAH:
                    last['maddah'] = True
                elif ch == SILENT:
                    last['silent'] = True
                elif ch in SILAH:
                    last['silah'] = SILAH[ch]
    for x in out:
        x.update(ghunnah=None, ghunnah_at=None, qalqalah=None)
    words = max((x['word'] for x in out), default=-1) + 1
    for i, x in enumerate(out):
        same = lambda j: 0 <= j < len(out) and out[j]['word'] == x['word']
        prev = out[i-1] if same(i-1) else None
        nxt = out[i+1] if same(i+1) else None
        first_of_next = next((y for y in out[i+1:] if y['word'] == x['word']+1), None)
        if x['char'] in CONFUSABLE and not x['silent'] and x['char'] != WASLA:
            x['confusable'] = CONFUSABLE[x['char']]
        if x['silah']:
            x['mad'] = 'silah'  # flagged only: the long vowel shares the hā' segment
        if x['char'] == 'ى' and prev is not None and prev['harakah'] == KASRA:
            x['target'] = 'ي'  # Uthmani writes final yā' without dots (فِى): a long ī
            vowel = KASRA
        else:
            vowel = VOWEL_FOR.get('ا' if x['char'] == DAGGER_ALEF else x['char'])
        is_mad = (vowel and prev is not None and not x['silent'] and not x['shadda']
                  and x['harakah'] is None and (prev['harakah'] == vowel or x['char'] == DAGGER_ALEF))
        if not is_mad:
            continue
        maddah = x['maddah'] or prev['maddah']
        last_word = x['word'] == words-1
        if maddah:
            if nxt and (nxt['shadda'] or nxt['harakah'] == SUKUN):
                x['mad'] = 'lazim'
            elif nxt and nxt['char'] in HAMZA:
                x['mad'] = 'muttasil'
            elif nxt is None and first_of_next and first_of_next['char'] in HAMZA:
                x['mad'] = 'munfasil'
            else:
                x['mad'] = 'far_i'
        elif nxt is None and first_of_next and first_of_next['char'] == WASLA:
            x['mad'] = 'dropped'
        elif last_word and nxt is not None and not same(i+2):
            x['mad'] = 'arid'
        else:
            x['mad'] = 'tabii'
    return nasal_and_echo(out)


def nasal_and_echo(out):
    """Annotate ghunnah and qalqalah positions in place (called by letters())."""
    spoken = [i for i, x in enumerate(out) if not x['silent'] and x['char'] != DAGGER_ALEF]
    last = spoken[-1] if spoken else None
    following = {a: b for a, b in zip(spoken, spoken[1:])}
    for i, x in enumerate(out):
        if x['silent']:
            continue
        j = following.get(i)
        nxt = out[j] if j is not None else None
        sakin = x['harakah'] in (None, SUKUN) and not x['shadda']
        if x['char'] in 'نم' and x['shadda']:
            x['ghunnah'], x['ghunnah_at'] = 'mushaddad', i
        elif nxt is not None and nxt['char'] != WASLA and (
                (x['char'] == 'ن' and sakin) or x['harakah'] in TANWIN):
            if nxt['char'] in IKHFA:
                x['ghunnah'], x['ghunnah_at'] = 'ikhfa', i
            elif nxt['char'] == 'ب':
                x['ghunnah'], x['ghunnah_at'] = 'iqlab', i
            elif nxt['char'] in IDGHAM_GHUNNAH and nxt['word'] != x['word']:
                x['ghunnah'], x['ghunnah_at'] = 'idgham', j
        elif x['char'] == 'م' and sakin and nxt is not None and nxt['char'] == 'ب':
            x['ghunnah'], x['ghunnah_at'] = 'ikhfa_shafawi', i
        if x['char'] in QALQALAH:
            if i == last and x['harakah'] != '\u064b':
                x['qalqalah'] = 'kubra'
            elif x['harakah'] == SUKUN:
                x['qalqalah'] = 'sughra'
    return out


def target(letters_):
    """(tokens, index) for forced alignment: spelled characters with '|' between words, and for each
    token the index of its letter in letters_ (None for word delimiters)."""
    tokens, index, word = [], [], None
    for i, x in enumerate(letters_):
        if word is not None and x['word'] != word:
            tokens.append('|')
            index.append(None)
        word = x['word']
        tokens.append(x['target'])
        index.append(i)
    return tokens, index
