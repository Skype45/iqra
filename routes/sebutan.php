<?php
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Route;

// Hidden until the engine has a trained model: Check is the only recitation page, and old links lead there.
if (!filter_var(env('IQRA_SEBUTAN', false), FILTER_VALIDATE_BOOLEAN)) {
    Route::get('/sebutan', fn() => redirect('/#recitation'));
    Route::any('/sebutan/{path}', fn() => abort(404));
    return;
}

// Pronunciation check by the separate iqra-ai engine (phoneme model). The browser only talks to Laravel.
function sebutanClient(int $timeout)
{
    return Http::baseUrl(rtrim(env('IQRA_SEBUTAN_URL', 'http://127.0.0.1:8100'), '/'))
        ->withHeaders(['X-API-Key'=>(string) env('IQRA_SEBUTAN_KEY', '')])
        ->acceptJson()->connectTimeout(2)->timeout($timeout);
}

// Demo results are invented, so they may only appear on a developer's machine.
function sebutanDemoAllowed(): bool
{
    return app()->environment('local', 'testing');
}

Route::get('/sebutan', function () {
    $quran = json_decode(file_get_contents(storage_path('app/quran/quran_uthmani.json')), true);
    $chapters = array_values(array_filter($quran['chapters'], fn($c)=>$c['id'] === 1 || $c['id'] >= 93));
    return view('sebutan', ['chapters'=>array_map(fn($c)=>['id'=>$c['id'], 'name'=>$c['tr'], 'verses'=>$c['verses']], $chapters)]);
});

Route::get('/sebutan/status', function () {
    try {
        $result = sebutanClient(5)->get('/sebutan/status');
    } catch (ConnectionException $e) {
        return response()->json(['ready'=>false, 'demo'=>false, 'reason'=>'offline']);
    }
    $demo = (bool) $result->json('demo');
    $ready = $result->successful() && $result->json('sedia') === true && (!$demo || sebutanDemoAllowed());
    return response()->json(['ready'=>$ready, 'demo'=>$ready && $demo, 'reason'=>$ready ? null : 'no_model']);
})->middleware('throttle:30,1,sebutan-status');

// One recorded ayah as base64 16 kHz mono signed 16-bit PCM. Neither Laravel nor the engine stores it.
Route::post('/sebutan/nilai', function (Request $request) {
    $payload = $request->validate([
        'pcm' => 'required|string|max:1280000',
        'surah' => 'required|integer|min:1|max:114',
        'ayah' => 'required|integer|min:1|max:286',
    ]);
    $fail = fn(string $code, int $status)=>response()->json(['code'=>$code], $status);
    $pcm = base64_decode($payload['pcm'], true);
    if ($pcm === false || strlen($pcm)%2 || strlen($pcm) < 3200 || strlen($pcm) > 960000) {
        return $fail('invalid_audio', 422);
    }
    try {
        $result = sebutanClient((int) env('IQRA_SEBUTAN_TIMEOUT', 90))
            ->attach('fail', iqraWav($pcm), 'recording.wav', ['Content-Type'=>'audio/wav'])
            ->post('/sebutan/nilai', ['surah'=>$payload['surah'], 'ayah'=>$payload['ayah']]);
    } catch (ConnectionException $e) {
        return $fail('unavailable', 503);
    }
    if (!$result->successful()) {
        return match ($result->status()) {
            404 => $fail('out_of_scope', 404),
            413, 422 => $fail('invalid_audio', 422),
            default => $fail('unavailable', 503), // includes a wrong API key: a server setting, not the learner's fault
        };
    }
    $body = $result->json();
    if (!is_array($body) || !isset($body['status'], $body['kata'], $body['kesalahan'])) return $fail('unavailable', 503);
    if (!empty($body['demo']) && !sebutanDemoAllowed()) return $fail('unavailable', 503);
    // The number stays hidden until the model has been validated against teacher labels.
    if (!filter_var(env('IQRA_SEBUTAN_SKOR', false), FILTER_VALIDATE_BOOLEAN)) $body['skor'] = null;
    return response()->json($body);
})->middleware('throttle:10,1,sebutan');
