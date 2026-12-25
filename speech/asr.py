"""Replaceable ASR adapter. Unconstrained transcription: the model is not told which ayah to expect.

Engines (IQRA_ASR_ENGINE):
  faster-whisper  default; Systran/faster-whisper-small (IQRA_WHISPER), int8 on CPU;
                  word timings (every letter of a word gets the word's span)
  wav2vec2        jonatasgrosman/wav2vec2-large-xlsr-53-arabic (IQRA_ASR), CTC character timings
The default was chosen on the comparison in speech/README.md (fewer false word flags on correct
recitation). wav2vec2 is still loaded for /evaluate sound-classifier features.

transcribe() returns the raw transcript (kept verbatim) and timed characters. The probability is the
engine's own uncalibrated score (wav2vec2: mean softmax maximum over a character's frames; whisper:
word probability). It is not a confidence that the recitation is correct.
"""
from functools import lru_cache
import os

WAV2VEC2_ID = os.getenv("IQRA_ASR", "jonatasgrosman/wav2vec2-large-xlsr-53-arabic")
WHISPER_ID = os.getenv("IQRA_WHISPER", "Systran/faster-whisper-small")
ENGINE = os.getenv("IQRA_ASR_ENGINE", "faster-whisper")
if ENGINE not in ("wav2vec2", "faster-whisper"):
    raise ValueError(f"Unknown IQRA_ASR_ENGINE {ENGINE}")
model_id = WHISPER_ID if ENGINE == "faster-whisper" else WAV2VEC2_ID
THREADS = min(4, os.cpu_count() or 1)


@lru_cache
def load():
    """wav2vec2 processor and model (also used by /evaluate features and the letter classifier)."""
    import torch
    from transformers import Wav2Vec2ForCTC, Wav2Vec2Processor
    torch.set_num_threads(THREADS)
    processor = Wav2Vec2Processor.from_pretrained(WAV2VEC2_ID, local_files_only=True)
    model = Wav2Vec2ForCTC.from_pretrained(WAV2VEC2_ID, local_files_only=True).eval()
    return processor, model


@lru_cache
def load_whisper():
    from faster_whisper import WhisperModel
    return WhisperModel(WHISPER_ID, device="cpu", compute_type="int8", cpu_threads=THREADS, local_files_only=True)


def loaded():
    cache = load_whisper if ENGINE == "faster-whisper" else load
    return cache.cache_info().currsize > 0


def transcribe(audio, offset_ms=0):
    """audio: mono 16 kHz float array. offset_ms is added to all times (e.g. the trimmed lead-in)."""
    if ENGINE == "faster-whisper":
        return transcribe_whisper(audio, offset_ms)
    return transcribe_wav2vec2(audio, offset_ms)


def transcribe_wav2vec2(audio, offset_ms=0):
    import torch
    processor, model = load()
    with torch.inference_mode():
        x = processor(audio, sampling_rate=16000, return_tensors="pt").input_values
        logits = model(x).logits[0]
    frame_ms = model.config.inputs_to_logits_ratio * 1000 / 16000
    best = torch.softmax(logits, -1).max(-1).values
    decoded = processor.batch_decode(logits.argmax(-1)[None], output_char_offsets=True)
    chars = []
    for c in decoded.char_offsets[0]:
        start, end = int(c["start_offset"]), max(int(c["end_offset"]), int(c["start_offset"]) + 1)
        chars.append(dict(char=c["char"], start_ms=round(offset_ms + start*frame_ms),
                          end_ms=round(offset_ms + end*frame_ms),
                          probability=round(float(best[start:end].mean()), 4)))
    return dict(text=decoded.text[0].strip(), chars=chars, model=WAV2VEC2_ID)


def transcribe_whisper(audio, offset_ms=0):
    import numpy as np
    # Deterministic decoding, no prompt and no carried context: the model is not given the ayah.
    segments, _ = load_whisper().transcribe(
        np.asarray(audio, dtype=np.float32), language="ar", task="transcribe", beam_size=5, temperature=0,
        condition_on_previous_text=False, word_timestamps=True, vad_filter=False)
    texts, chars = [], []
    for segment in segments:
        texts.append(segment.text.strip())
        for word in segment.words or []:
            if chars:
                chars.append(dict(char=" "))
            for c in word.word.strip():
                chars.append(dict(char=c, start_ms=round(offset_ms + word.start*1000),
                                  end_ms=round(offset_ms + word.end*1000), probability=round(word.probability, 4)))
    return dict(text=" ".join(texts).strip(), chars=chars, model=WHISPER_ID)
