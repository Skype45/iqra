"""Replaceable ASR adapter. Unconstrained transcription: the model is not told which ayah to expect.

transcribe() returns the raw transcript (kept verbatim) and timed characters. The per-character
probability is the mean softmax maximum over the character's frames. It is an uncalibrated model
score, not a confidence that the recitation is correct.
"""
from functools import lru_cache
import os

model_id = os.getenv("IQRA_ASR", "jonatasgrosman/wav2vec2-large-xlsr-53-arabic")


@lru_cache
def load():
    import torch
    from transformers import Wav2Vec2ForCTC, Wav2Vec2Processor
    torch.set_num_threads(min(4, os.cpu_count() or 1))
    processor = Wav2Vec2Processor.from_pretrained(model_id, local_files_only=True)
    model = Wav2Vec2ForCTC.from_pretrained(model_id, local_files_only=True).eval()
    return processor, model


def transcribe(audio, offset_ms=0):
    """audio: mono 16 kHz float array. offset_ms is added to all times (e.g. the trimmed lead-in)."""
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
    return dict(text=decoded.text[0].strip(), chars=chars, model=model_id)
