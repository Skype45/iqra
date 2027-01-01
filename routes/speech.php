<?php
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Route;

// The Python speech service stays on a private address; the browser only talks to Laravel.
function iqraSpeechUrl(string $path): string
{
    return rtrim(env('IQRA_SPEECH_URL', 'http://127.0.0.1:8765'), '/').$path;
}

function iqraWav(string $pcm): string
{
    return 'RIFF'.pack('V', 36+strlen($pcm)).'WAVEfmt '.pack('VvvVVvv', 16, 1, 1, 16000, 32000, 2, 16)
        .'data'.pack('V', strlen($pcm)).$pcm;
}

Route::post('/speech', function (Request $request) {
    $payload = $request->validate([
        'pcm' => 'required|string|max:5120000',
        'target' => 'nullable|integer|min:0|max:28',
        'fatihah' => 'nullable|integer|min:1|max:7',
        'compare_only' => 'sometimes|boolean',
        'reference' => 'nullable|string|max:1280000|prohibited_unless:fatihah,1,2,3,4,5,6,7',
    ]);
    try {
        $client = Http::connectTimeout(2)->timeout((int) env('IQRA_SPEECH_TIMEOUT', 90));
        if (isset($payload['fatihah']) && !isset($payload['target'])) {
            foreach (['pcm'=>'audio', 'reference'=>'reference'] as $key=>$field) {
                if (!isset($payload[$key])) continue;
                $data = base64_decode($payload[$key], true);
                if ($data === false || strlen($data)%2 || strlen($data)>960000) {
                    return response()->json(['message'=>'Use one ayah up to 30 seconds.'], 422);
                }
                $client->attach($field, iqraWav($data), $field.'.wav', ['Content-Type'=>'audio/wav']);
            }
            $result = $client->post(iqraSpeechUrl('/check'), [
                'ayah'=>sprintf('001%03d', $payload['fatihah']),
                'transcribe'=>empty($payload['compare_only'])?'true':'false',
            ]);
            if ($result->status()===404) {
                return response()->json(['message'=>'Perlu semakan. No matching audio available. Check your connection or add a reference recording.'], 422);
            }
        } else {
            $result = $client->post(iqraSpeechUrl('/evaluate'), $payload);
        }
    } catch (ConnectionException $e) {
        return response()->json(['message'=>'Speech service unavailable. Try the browser microphone or keyboard.'], 503);
    }
    if (!$result->successful()) {
        return response()->json(['message'=>'Unable to process audio. Try a clearer recording.'], 422);
    }
    return response()->json($result->json());
})->middleware('throttle:10,1,speech');

// Which ayat the service can assess. The service's coverage.json is the single source of truth.
Route::get('/speech/coverage', function () {
    try {
        $result = Http::connectTimeout(2)->timeout(5)->get(iqraSpeechUrl('/coverage'));
    } catch (ConnectionException $e) {
        return response()->json(['available'=>false, 'ayah_ids'=>[]], 503);
    }
    if (!$result->successful()) {
        return response()->json(['available'=>false, 'ayah_ids'=>[]], 503);
    }
    return response()->json(['available'=>true, 'ayah_ids'=>$result->json('ayah_ids') ?? [],
        'detectors'=>$result->json('detectors') ?? []]);
})->middleware('throttle:30,1,speech-coverage');

// Forward one recorded ayah (16 kHz mono signed 16-bit PCM, base64) to the service as WAV. Nothing is stored.
// Service errors keep their code and message: 422 for unusable input, 503 when unavailable or busy.
function iqraForwardRecording(string $pcm, string $path, array $fields)
{
    $data = base64_decode($pcm, true);
    if ($data === false || strlen($data)%2 || strlen($data) < 3200 || strlen($data) > 960000) {
        return response()->json(['message'=>'Record one ayah of up to 30 seconds.', 'code'=>'invalid_audio'], 422);
    }
    try {
        $result = Http::connectTimeout(2)->timeout((int) env('IQRA_SPEECH_TIMEOUT', 90))
            ->attach('audio', iqraWav($data), 'recording.wav', ['Content-Type'=>'audio/wav'])
            ->post(iqraSpeechUrl($path), $fields);
    } catch (ConnectionException $e) {
        return response()->json(['message'=>'Speech service unavailable. Use browser recognition or the keyboard.',
            'code'=>'service_unavailable'], 503);
    }
    if ($result->successful()) {
        return response()->json($result->json());
    }
    $detail = $result->json('detail');
    $body = ['message'=>is_array($detail) ? ($detail['message'] ?? null) : null,
        'code'=>is_array($detail) ? ($detail['code'] ?? 'error') : 'error'];
    if (is_array($detail) && isset($detail['audio_quality'])) $body['audio_quality'] = $detail['audio_quality'];
    if ($result->status() === 503) {
        $body['message'] ??= 'Speech service unavailable. Use browser recognition or the keyboard.';
        return response()->json($body + ['code'=>'service_unavailable'], 503);
    }
    $body['message'] ??= 'Unable to process audio. Try a clearer recording.';
    return response()->json($body, 422);
}

Route::post('/speech/check', function (Request $request) {
    $payload = $request->validate([
        'pcm' => 'required|string|max:1280000',
        'ayah' => ['required', 'string', 'regex:/^\d{6}$/'],
        'mode' => 'sometimes|in:check,hafazan',
    ]);
    return iqraForwardRecording($payload['pcm'], '/check',
        ['ayah'=>$payload['ayah'], 'transcribe'=>'true', 'mode'=>$payload['mode'] ?? 'check']);
})->middleware('throttle:10,1,speech');

// Identify the recited ayah within the practice set; ambiguous results need the learner's choice.
Route::post('/speech/scan', function (Request $request) {
    $payload = $request->validate([
        'pcm' => 'required|string|max:1280000',
        'mode' => 'sometimes|in:check,hafazan',
    ]);
    return iqraForwardRecording($payload['pcm'], '/scan', ['mode'=>$payload['mode'] ?? 'check']);
})->middleware('throttle:10,1,speech');

// Experimental single-letter check for the Learn drills: the letter against its common substitutes.
Route::post('/speech/letter', function (Request $request) {
    $payload = $request->validate([
        'pcm' => 'required|string|max:256000',
        'letter' => 'required|integer|min:0|max:28',
        'harakah' => 'required|in:fathah,kasrah,dammah',
    ]);
    return iqraForwardRecording($payload['pcm'], '/letter',
        ['letter_index'=>$payload['letter'], 'harakah'=>$payload['harakah']]);
})->middleware('throttle:10,1,speech');
