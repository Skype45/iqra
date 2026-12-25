<?php
use Illuminate\Support\Facades\Route;
Route::post('/speech', function (Illuminate\Http\Request $request) {
    $payload = $request->validate([
        'pcm' => 'required|string|max:5120000',
        'target' => 'nullable|integer|min:0|max:28',
        'fatihah' => 'nullable|integer|min:1|max:7',
        'compare_only' => 'sometimes|boolean',
        'reference' => 'nullable|string|max:1280000|prohibited_unless:fatihah,1,2,3,4,5,6,7',
    ]);
    try {
        $client = Illuminate\Support\Facades\Http::connectTimeout(2)->timeout(90);
        if (isset($payload['fatihah']) && !isset($payload['target'])) {
            foreach (['pcm'=>'audio', 'reference'=>'reference'] as $key=>$field) {
                if (!isset($payload[$key])) continue;
                $data = base64_decode($payload[$key], true);
                if ($data === false || strlen($data)%2 || strlen($data)>960000) {
                    return response()->json(['message'=>'Use one ayah up to 30 seconds.'], 422);
                }
                $wav = 'RIFF'.pack('V', 36+strlen($data)).'WAVEfmt '.
                    pack('VvvVVvv',16,1,1,16000,32000,2,16).'data'.pack('V',strlen($data)).$data;
                $client->attach($field, $wav, $field.'.wav', ['Content-Type'=>'audio/wav']);
            }
            $result = $client->post('http://127.0.0.1:8765/check', [
                'ayah'=>sprintf('001%03d', $payload['fatihah']),
                'transcribe'=>empty($payload['compare_only'])?'true':'false',
            ]);
            if ($result->status()===404) {
                return response()->json(['message'=>'Perlu semakan. No matching audio available. Check your connection or add a reference recording.'], 422);
            }
        } else {
            $result = $client->post('http://127.0.0.1:8765/evaluate', $payload);
        }
    } catch (Illuminate\Http\Client\ConnectionException $e) {
        return response()->json(['message'=>'Speech service unavailable. Try the browser microphone or keyboard.'], 503);
    }
    if (!$result->successful()) {
        return response()->json(['message'=>'Unable to process audio. Try a clearer recording.'], 422);
    }
    return response()->json($result->json());
})->middleware('throttle:10,1');
