<?php
use Illuminate\Support\Facades\Route;
Route::get('/',function(){return view('quran-companion');});
Route::get('/quran-data',function(){
    try {
        return response()->json(App\StudyCatalog::quran(iqraTable('surahs')->getConnection()));
    } catch (Throwable $error) {
        report($error);
        return response()->json(App\StudyCatalog::practiceData(array_map(fn($f)=>json_decode(file_get_contents(storage_path('app/quran/'.$f.'.json')),true),['quran_uthmani','translation_ms','translation_en'])));
    }
});

require __DIR__.'/community.php';

require __DIR__.'/speech.php';

require __DIR__.'/sebutan.php';
