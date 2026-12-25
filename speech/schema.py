"""Response schema v1. Nullable fields stay null when evidence is unavailable; nothing is invented."""
from typing import Any, Literal

from pydantic import BaseModel, Field

API_VERSION = '1'
SERVICE_VERSION = '1.4.0'


class ApiWarning(BaseModel):
    code: str
    message: str


class AudioQuality(BaseModel):
    status: Literal['ok', 'warning', 'retry'] = Field(description='retry only appears in error bodies')
    issues: list[str]
    input_format: str | None = None
    input_sample_rate: int | None = None
    channels: int | None = None
    duration_ms: int | None = Field(None, description='Uploaded length before trimming')
    trimmed_duration_ms: int | None = None
    leading_trim_ms: int | None = None
    trailing_trim_ms: int | None = None
    clipping_ratio: float | None = None
    peak_dbfs: float | None = None
    rms_dbfs: float | None = None
    snr_db_estimate: float | None = Field(None, description='Rough percentile estimate, not a calibrated SNR')


class ReferenceDistance(BaseModel):
    reference_id: str
    name: str
    source: str
    license: str = Field(description='"unverified" until the source and permission are checked')
    distance: float = Field(description='Uncalibrated DTW cost; lower = more similar by MFCC only')
    duration_ms: int
    duration_ratio: float = Field(description='Learner trimmed duration / reference trimmed duration')


class AcousticDistance(BaseModel):
    status: Literal['uncalibrated']
    minimum: float | None
    references: list[ReferenceDistance]
    feature_config: dict[str, Any]


class Transcript(BaseModel):
    status: Literal['ok', 'empty', 'unavailable']
    text: str
    model: str
    confidence: float | None = Field(None, description='Not produced by the current ASR adapter')


class Timing(BaseModel):
    recording_ms: int | None
    trimmed_ms: int
    pause_count: int = Field(description='Low-energy gaps of at least 300 ms')
    pause_ms: int


class WordAlignment(BaseModel):
    position: int | None = Field(description='1-based canonical word position; null for extra speech')
    after_position: int | None = Field(None, description='For possible_addition: number of words before it')
    expected: str | None = Field(description='Canonical Uthmani word, verbatim')
    heard: str = Field(description='Folded transcript letters aligned to this word')
    status: Literal['match', 'uncertain', 'possible_substitution', 'possible_omission', 'possible_addition']
    char_errors: int
    cer: float | None = Field(description='Folded-letter error rate for this word')
    start_ms: int | None = None
    end_ms: int | None = None
    asr_probability: float | None = Field(None, description='Mean ASR softmax maximum; uncalibrated model score')


class WordSummary(BaseModel):
    expected_words: int
    match: int
    uncertain: int
    possible_substitution: int
    possible_omission: int
    possible_addition: int


class Finding(BaseModel):
    position: int | None = None
    word: str | None = None
    phoneme: str | None = None
    start_ms: int | None = None
    end_ms: int | None = None
    type: str
    confidence: float | None = None
    explanation: str


class Models(BaseModel):
    acoustic: str
    asr: str | None


class CheckResponse(BaseModel):
    api_version: str = API_VERSION
    request_id: str
    ayah_id: str
    mode: Literal['check', 'hafazan']
    status: Literal['uncalibrated'] = Field(
        description='Overall verdict state. "uncalibrated": no threshold has been validated, so no verdict is given')
    model_version: str
    models: Models
    audio_quality: AudioQuality
    transcript: Transcript | None
    word_alignment: list[WordAlignment] | None = Field(
        None, description='Transcript aligned to the canonical words; null unless transcribe=true. Experimental')
    word_summary: WordSummary | None = Field(None, description='Counts only; not a score')
    acoustic_distance: AcousticDistance
    reference_ids: list[str]
    duration_ms: int = Field(description='Learner recording after edge trimming')
    timing: Timing
    scores: dict[str, float] | None = Field(None, description='Null until scores are calibrated against teacher labels')
    findings: list[Finding] = Field(description='Empty when no validated detector produced evidence')
    warnings: list[ApiWarning]
    # Fields kept for existing callers (pre-v1 shape). Prefer the fields above.
    ayah: str
    text: str
    acoustic: dict[str, Any]
    distance: float | None
    comparisons: list[dict[str, Any]]


class ScanCandidate(BaseModel):
    ayah_id: str
    surah: int
    ayah: int
    text: str = Field(description='Canonical Uthmani text, verbatim (Basmala prefix removed)')
    similarity: float = Field(description='Folded-letter similarity of the whole transcript; not a probability')
    partial_similarity: float = Field(description='Similarity when the transcript may be part of this ayah')
    ayah_coverage: float = Field(description='Approximate share of the ayah covered by the transcript')
    repeated_in: list[str] = Field(description='Other ayat in scope whose text equals or contains this one')
    assessable: bool = Field(description='Within assessment coverage, so /check can run')


class ScanResponse(BaseModel):
    api_version: str = API_VERSION
    request_id: str
    status: Literal['match', 'ambiguous', 'no_match']
    reason: Literal['repeated_text', 'close_scores', 'partial', 'low_similarity', 'no_speech'] | None
    needs_confirmation: bool
    message: str | None
    model_version: str
    models: Models
    audio_quality: AudioQuality
    transcript: Transcript
    candidates: list[ScanCandidate]
    scope: dict[str, Any]
    check: CheckResponse | None = Field(None, description='Check result when one assessable ayah matched clearly')
    warnings: list[ApiWarning]


class LetterCompetitor(BaseModel):
    letter: str
    peak: float = Field(description='Peak log-posterior of this letter in the clip (natural log)')
    evidence: float = Field(description='Expected-letter peak minus this peak; positive favours the expected letter')


class LetterResponse(BaseModel):
    api_version: str = API_VERSION
    request_id: str
    status: Literal['clear', 'possible_confusion', 'unclear', 'unsupported']
    reason: Literal['competitor_stronger', 'too_close', 'letter_not_heard', 'no_competitor',
                    'model_unreliable'] | None
    calibrated: bool = Field(False, description='Always false until teacher-labelled letter clips set the thresholds')
    letter: str
    harakah: Literal['fathah', 'kasrah', 'dammah']
    prompt: str
    harakah_checked: bool = Field(description='False: the vowel is not assessed, only the consonant')
    competitor: str | None = Field(description='Strongest competing letter, when one is defined')
    evidence: float | None = Field(description='Expected minus strongest competitor; uncalibrated')
    competitors: list[LetterCompetitor]
    strongest_other: str | None = Field(description='Research only: strongest other consonant in the clip')
    thresholds: dict[str, Any]
    message: str
    model_version: str
    audio_quality: AudioQuality
    warnings: list[ApiWarning]


class ErrorBody(BaseModel):
    code: str
    message: str
    request_id: str
    audio_quality: AudioQuality | None = None


class ErrorResponse(BaseModel):
    detail: ErrorBody


class Health(BaseModel):
    status: Literal['ok', 'degraded']
    api_version: str = API_VERSION
    model_version: str
    models: Models
    asr: dict[str, Any]
    references: dict[str, Any]
    busy: bool
    issues: list[str]


class Coverage(BaseModel):
    api_version: str = API_VERSION
    riwayah: str
    numbering: str
    ayah_ids: list[str]
    assessment: list[dict[str, Any]]
    planned: list[dict[str, Any]]
    detectors: list[dict[str, Any]]
    references: dict[str, dict[str, Any]]
