<?php
use Illuminate\Support\Facades\Route;
// Everything except sign-in needs an account.
Route::middleware(App\RequireMember::class)->group(function(){
Route::get('/',function(){return view('quran-companion');});
Route::get('/quran-data',function(){
    try {
        return response()->json(App\StudyCatalog::quran(iqraTable('surahs')->getConnection()));
    } catch (Throwable $error) {
        report($error);
        return response()->json(App\StudyCatalog::practiceData(array_map(fn($f)=>json_decode(file_get_contents(storage_path('app/quran/'.$f.'.json')),true),['quran_uthmani','translation_ms','translation_en'])));
    }
});

require __DIR__.'/speech.php';

require __DIR__.'/sebutan.php';

require __DIR__.'/classroom.php';

require __DIR__.'/notifications.php';
});

require __DIR__.'/community.php';
