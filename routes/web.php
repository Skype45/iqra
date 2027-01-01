<?php
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Support\Facades\{RateLimiter,Route};
// Guests are limited per email, with a wider limit per address so a class can sign in together.
RateLimiter::for('sign-in',fn($r)=>session('member')?Limit::perMinute(8)->by('member|'.session('member')):[
 Limit::perMinute(60)->by('ip|'.$r->ip()),
 Limit::perMinute(8)->by('email|'.(is_string($r->email)?strtolower(trim($r->email)):'').'|'.$r->ip())]);
RateLimiter::for('forgot',fn($r)=>[
 Limit::perMinute(30)->by('ip|'.$r->ip()),
 Limit::perHour(5)->by('email|'.(is_string($r->email)?strtolower(trim($r->email)):''))]);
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
