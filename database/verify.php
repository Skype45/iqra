<?php
// All fixtures use an uncommitted transaction, including calls to the /sync handler.
if (PHP_SAPI!=='cli') exit;
use Illuminate\Http\Request;
use Symfony\Component\HttpKernel\Exception\HttpException;

chdir(dirname(__DIR__));
require 'vendor/autoload.php';
$app=require 'bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
$db=iqraTable('users')->getConnection();
function verify($condition,$description){
    if (!$condition) throw new RuntimeException($description);
}
$id=-random_int(1,1000000000);
$today='2026-12-16';
$catalog=App\StudyCatalog::quran($db);
$files=array_map(fn($f)=>json_decode(file_get_contents("storage/app/quran/$f.json"),true,512,JSON_THROW_ON_ERROR),
    ['quran_uthmani','translation_ms','translation_en']);
verify(json_decode(json_encode($catalog,JSON_THROW_ON_ERROR),true)==App\StudyCatalog::practiceData($files),'practice data and fallback');
verify($catalog[0]['chapters']->pluck('id')->all()===[1,...range(93,114)],'selected chapters');
foreach ($catalog as $edition) verify(count(array_merge(...$edition['text']))===164,'practice ayat');
$db->beginTransaction();
try {
    $db->table('users')->insert(['id'=>$id,'email'=>"test$id@example.invalid"]);
    session(['member'=>$id]);
    $handler=app('router')->getRoutes()->match(Request::create('/sync','POST'))->getAction('uses');
    $send=function($revision,$state) use($handler,$id) {
        $payload=['member'=>$id,'revision'=>$revision]+($state===null?['restore'=>true]:['snapshot'=>json_encode($state,JSON_THROW_ON_ERROR)]);
        return $handler(Request::create('/sync','POST',$payload));
    };
    $state=[
        'name'=>'Test','marks'=>['1:1','114:6','2:255'],'lastSurah'=>92,'days'=>['2026-12-15',$today],
        'foundation'=>['done'=>['0-0-0-0'=>$today,'1-1-1-0'=>$today,'2-17-0-1'=>$today]],
        'lessonStars'=>[112=>3],'revisionPlan'=>['1:1'=>['memorized'=>true,'step'=>1,'due'=>'2026-12-18']],
        'journeyV1'=>['log'=>[$today=>['read'=>['1:1'],'Hafazan'=>['1:1'],'xp'=>22]]],
        'scores'=>[['date'=>$today,'mode'=>'Check','type'=>'ayah','name'=>'Al-Faatiha','ayah'=>1,'score'=>75,
            'errors'=>[2=>['type'=>'missed','expected'=>'الله']]]],
        'pronunciation'=>[['target'=>17,'assessment'=>'unavailable','date'=>$today]],
        'quizHistory'=>['2026-12-15'=>['answers'=>[true]]],
        'quiz'=>['date'=>$today,'answers'=>[false,true],'cards'=>[true,false]],
        'cardRatings'=>[$today=>['112:1'=>true]]
    ];
    verify($send(0,$state)['revision']===1,'first save');
    $owned=fn($table)=>$db->table($table)->where('user_id',$id);
    foreach (['user_settings'=>1,'bookmarks'=>2,'daily_streaks'=>2,'daily_activity'=>2,
        'learning_progress'=>4,'hafazan_progress'=>1,'murajaah'=>1,'recitation_results'=>1,
        'recitation_errors'=>1,'pronunciation_results'=>1,'quiz_results'=>3,'flashcard_progress'=>3] as $table=>$expected) {
        verify($owned($table)->count()===$expected,$table);
    }
    verify($owned('daily_streaks')->max('consecutive_days')===2,'streak');
    verify($owned('user_settings')->value('last_surah')===1,'ignore unsupported last surah');
    verify($owned('recitation_errors')->value('expected_word')==='الله','Unicode');
    verify($owned('quiz_results')->where('correct',false)->count()===1,'quiz answers');
    verify(contribution($id,'30 days')===[$today],'circle days');
    verify(contribution($id,'khatam')===['1:1'],'circle readings');
    verify(contribution($id,'ayat')===[$today.'-1:1'],'circle contributions');
    verify(json_decode(accountState()['snapshot'],true)===$state,'account load');
    try {
        $send(0,$state);
        throw new RuntimeException('stale save accepted');
    } catch(HttpException $e) {verify($e->getStatusCode()===409,'revision conflict');}
    $send(1,['name'=>'Changed']);
    verify(!$owned('bookmarks')->exists() && !$owned('murajaah')->exists() && !$owned('recitation_errors')->exists(),'remove stale records');
    $send(2,null);
    verify($owned('bookmarks')->count()===2 && $owned('murajaah')->count()===1,'restore records');
    verify(json_decode(accountState()['snapshot'],true)===$state,'restore snapshot');
} finally {
    $db->rollBack();
}
verify(!$db->table('users')->where('id',$id)->exists(),'rollback');
echo "Account, records, conflict and restore passed. Test transaction rolled back.\n";
