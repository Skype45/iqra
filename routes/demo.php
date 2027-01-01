<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\{Cache, Route};

function demoCatalog(): array
{
    return json_decode(file_get_contents(storage_path('app/quran/quran_uthmani.json')), true);
}

function demoStats(?Closure $update = null): array
{
    $key = 'iqra-exhibition-'.now('Asia/Kuala_Lumpur')->format('Ymd');
    $empty = ['quizzes'=>0, 'checks'=>0, 'scores'=>[]];
    if (!$update) return Cache::get($key, $empty);

    return Cache::lock($key.'-lock', 5)->block(2, function () use ($key, $empty, $update) {
        $stats = Cache::get($key, $empty);
        $update($stats);
        Cache::put($key, $stats, 86400);
        return $stats;
    });
}

Route::get('/demo', fn() => view('demo', ['ayah'=>demoCatalog()['text'][0][0]]));
Route::get('/demo/live', fn() => response()->json(demoStats())->header('Cache-Control','no-store'));

Route::prefix('demo')->middleware('throttle:120,1')->group(function () {
    Route::post('start', function () {
        $chapters = demoCatalog()['chapters'];
        $questions = $key = [];
        foreach (array_slice(shuffleDemoIds(), 0, 5) as $id) {
            $options = array_slice(array_values(array_diff(shuffleDemoIds(), [$id])), 0, 3);
            $options[] = $id;
            shuffle($options);
            $key[] = array_search($id, $options);
            $questions[] = ['number'=>$id+1, 'options'=>array_map(fn($i)=>$chapters[$i]['tr'], $options)];
        }
        $token = bin2hex(random_bytes(16));
        Cache::put('quiz-'.$token, ['key'=>$key,'start'=>microtime(true)], 66);
        return compact('questions','token');
    });

    Route::post('finish', function (Request $request) {
        $data = $request->validate(['token'=>'required|alpha_num|size:32','answers'=>'present|array|list|max:5','answers.*'=>'integer|between:0,3']);
        $id = 'quiz-'.$data['token'];
        $round = Cache::lock($id.'-lock', 5)->get(fn()=>Cache::pull($id));
        abort_unless($round, 410);
        $seconds = ceil(microtime(true)-$round['start']);
        $key = $round['key'];
        $score = count(array_intersect_assoc($key, $data['answers']));
        $stats = demoStats(function (&$stats) use ($score,$seconds) {
            $stats['quizzes']++;
            if ($seconds > 63 || !$score) return;
            $stats['scores'][] = ['guest'=>$stats['quizzes'], 'score'=>$score,'seconds'=>$seconds];
            usort($stats['scores'], fn($a,$b)=>$b['score'] <=> $a['score'] ?: $a['seconds'] <=> $b['seconds']);
            $stats['scores'] = array_slice($stats['scores'],0,10);
        });
        return ['guest'=>$stats['quizzes'],'score'=>$score,'key'=>$key];
    });

    Route::post('check', fn()=>demoStats(function (&$stats) { $stats['checks']++; }));
});

function shuffleDemoIds(): array
{
    $ids = range(0, 113);
    shuffle($ids);
    return $ids;
}
