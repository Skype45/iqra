"""Single-letter check for the Learn drills (experimental, uncalibrated).

A learner records one letter with one harakah (for example ثَ). The clip is passed through the
wav2vec2 Arabic CTC model and the peak log-posterior of the expected letter is compared with the peak
of each letter it is commonly confused with (speech.tajwid.CONFUSABLE: the specification's pairs and
the Malay-speaker pairs, which a teacher has not yet confirmed):

  evidence = peak log P(expected letter) - peak log P(strongest competitor)   (natural log)

States, with PROVISIONAL thresholds that are engineering guesses, not calibrated on teacher labels:
  clear               the expected letter is clearly stronger than every competitor
  possible_confusion  a competitor is clearly stronger: the learner may have said that letter
  unclear             too close to call, or the model heard neither letter strongly
  unsupported         no competitor is defined for this letter, or the model is known to fail on it
                      (UNRELIABLE), so there is nothing trustworthy to compare

The harakah is NOT checked: the model's vowel marks are unreliable, so it only selects the prompt.
The model was trained on general Arabic speech, not on isolated syllables or on learners. None of
these states is a verdict on the learner's pronunciation; a teacher decides.
"""
import numpy as np

from speech import tajwid

VERSION = 'letter-peak-v1+' + tajwid.VERSION
# Same order as public/academy.js `alphabet`; the drill sends the index.
ALPHABET = 'ابتثجحخدذرزسشصضطظعغفقكلمنهويء'
# ASCII names used in session file names and manifest items (letter_<name>_<harakah>_take<n>.wav).
NAMES = ('alif', 'ba', 'ta', 'tha', 'jim', 'hha', 'kha', 'dal', 'dhal', 'ra', 'zay', 'sin', 'shin', 'sad', 'dad',
         'tta', 'zha', 'ain', 'ghain', 'fa', 'qaf', 'kaf', 'lam', 'mim', 'nun', 'ha', 'waw', 'ya', 'hamza')
HARAKAT = {'fathah': tajwid.FATHA, 'kasrah': tajwid.KASRA, 'dammah': tajwid.DAMMA}
PROVISIONAL = dict(margin=2.0, floor=-2.5)  # nats; uncalibrated
HAMZA_SOUNDS = ('ء', 'أ', 'إ', 'ؤ', 'ئ')
VOWEL_LETTERS = set('اوىية') | set(HAMZA_SOUNDS) | {'آ'}
# Letters the model cannot separate from their competitor even in correct expert recitation
# (python -m speech.evaluate_letters --probe). They are reported as unsupported, never as a confusion.
UNRELIABLE = {'ض': 'In correct expert recitation the model often prefers د for ض.'}


def item(letter, harakah):
    """Manifest item for a letter clip, e.g. letter:tha:fathah."""
    return f'letter:{NAMES[ALPHABET.index(letter)]}:{harakah}'


def parse_item(value):
    """(letter, harakah) from a manifest item; None for anything else."""
    parts = (value or '').split(':')
    if len(parts) != 3 or parts[0] != 'letter' or parts[1] not in NAMES or parts[2] not in HARAKAT:
        return None
    return ALPHABET[NAMES.index(parts[1])], parts[2]


def spoken(letter):
    """Vocabulary tokens that count as the expected letter. Alif with a harakah is a hamza sound."""
    return HAMZA_SOUNDS if letter in ('ا', 'ء') else (letter,)


def competitors(letter):
    """Letters the learner may say instead; none for letters without a defined pair."""
    rivals = tajwid.CONFUSABLE.get('ء' if letter == 'ا' else letter, ())
    return tuple(dict.fromkeys('ء' if c in tajwid.HAMZA else c for c in rivals))


def prompt(letter, harakah):
    """Text shown and recorded for the drill, e.g. ثَ. Alif carries a hamza when it has a vowel."""
    base = 'إ' if letter == 'ا' and harakah == 'kasrah' else 'أ' if letter == 'ا' else letter
    return base + HARAKAT[harakah]


def peak(log_probs, vocab, tokens):
    ids = [vocab[t] for t in tokens if t in vocab]
    return float(log_probs[:, ids].max()) if ids else None


def check(letter, harakah, log_probs, vocab, thresholds=PROVISIONAL):
    """Decide one clip from its CTC log-posteriors [frames x vocab]."""
    if letter not in ALPHABET or harakah not in HARAKAT:
        raise ValueError('Unknown letter or harakah')
    expected = peak(log_probs, vocab, spoken(letter))
    rivals = [dict(letter=c, peak=peak(log_probs, vocab, spoken(c))) for c in competitors(letter)]
    rivals = [r for r in rivals if r['peak'] is not None]
    for r in rivals:
        r['evidence'] = round(expected - r['peak'], 3)
        r['peak'] = round(r['peak'], 3)
    consonants = {c: peak(log_probs, vocab, (c,)) for c in set(ALPHABET) - VOWEL_LETTERS if c in vocab}
    others = {c: p for c, p in consonants.items() if c not in spoken(letter)}
    strongest = max(others, key=others.get) if others else None
    result = dict(version=VERSION, letter=letter, harakah=harakah, prompt=prompt(letter, harakah),
                  harakah_checked=False, expected_peak=round(expected, 3) if expected is not None else None,
                  competitors=rivals, strongest_other=strongest,
                  thresholds=dict(thresholds, calibrated=False), evidence=None, competitor=None)
    if expected is None or not rivals:
        return dict(result, status='unsupported', reason='no_competitor')
    if letter in UNRELIABLE:
        return dict(result, status='unsupported', reason='model_unreliable')
    worst = min(rivals, key=lambda r: r['evidence'])
    result.update(evidence=worst['evidence'], competitor=worst['letter'])
    if max(expected, worst['peak']) < thresholds['floor']:
        return dict(result, status='unclear', reason='letter_not_heard')
    if worst['evidence'] >= thresholds['margin']:
        return dict(result, status='clear', reason=None)
    if worst['evidence'] <= -thresholds['margin']:
        return dict(result, status='possible_confusion', reason='competitor_stronger')
    return dict(result, status='unclear', reason='too_close')


def analyse(letter, harakah, audio):
    """check() on raw 16 kHz audio; loads the wav2vec2 model on first use."""
    from speech import align
    log_probs, vocab = align.log_posteriors(np.asarray(audio, dtype=np.float32))
    return check(letter, harakah, log_probs, vocab)
