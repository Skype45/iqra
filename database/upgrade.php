<?php
// CLI only. Run after a backup. Schema DDL auto-commits in MySQL.
if (PHP_SAPI!=='cli') exit;
use App\StudyCatalog;
use Illuminate\Support\Facades\Crypt;
use Symfony\Component\Process\Process;

chdir(dirname(__DIR__));
require_once 'vendor/autoload.php';
$app=require 'bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
$name=env('IQRA_DB','iqra_daily');
if (!preg_match('/^[a-zA-Z0-9_]+$/D',$name)) throw new RuntimeException('Invalid database name');
$admin=new PDO("mysql:host=127.0.0.1;dbname=$name;charset=utf8mb4",env('IQRA_ADMIN','root'),env('IQRA_ADMIN_PASSWORD',''));
$catalog=json_decode((new Process(['node','database/content.cjs']))->mustRun()->getOutput(),true,512,JSON_THROW_ON_ERROR);
$data=array_map(fn($f)=>json_decode(file_get_contents("storage/app/quran/$f.json"),true,512,JSON_THROW_ON_ERROR),
    ['quran_uthmani','translation_ms','translation_en']);
$data=StudyCatalog::practiceData($data);
if (count($catalog['cards'])!==164 || count($data[0]['chapters'])!==23) throw new RuntimeException('Unexpected catalogue');
$tables=$admin->query("SHOW FULL TABLES WHERE Table_type='BASE TABLE'")->fetchAll(PDO::FETCH_COLUMN);
if (in_array('members',$tables,true)) {
    if (in_array('users',$tables,true)) throw new RuntimeException('Both account tables exist. Resolve before upgrading.');
    $admin->exec('RENAME TABLE members TO users');
}
foreach (explode(';',file_get_contents('database/iqra.sql')) as $sql) {
    if (trim($sql)!=='') $admin->exec($sql.' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
}
// Accounts created before the teacher and admin areas have no role yet: they become learners.
$columns=$admin->query('SHOW COLUMNS FROM users')->fetchAll(PDO::FETCH_COLUMN);
if (!in_array('role',$columns,true)) $admin->exec("ALTER TABLE users ADD role ENUM('learner','teacher','admin','general') NOT NULL DEFAULT 'learner'");
elseif (!str_contains($admin->query("SHOW COLUMNS FROM users LIKE 'role'")->fetch(PDO::FETCH_ASSOC)['Type'],"'general'")) {
    $admin->exec("ALTER TABLE users MODIFY role ENUM('learner','teacher','admin','general') NOT NULL DEFAULT 'learner'");
}
if (!in_array('full_name',$columns,true)) $admin->exec('ALTER TABLE users ADD full_name VARCHAR(100)');
// Learning materials and file answers.
foreach (['assignments'=>['title'=>'VARCHAR(150)','link'=>'VARCHAR(500)','file'=>'CHAR(40)','file_name'=>'VARCHAR(150)','must_do'=>'BOOLEAN NOT NULL DEFAULT TRUE'],
    'submissions'=>['file'=>'CHAR(40)','file_name'=>'VARCHAR(150)']] as $table=>$fields) {
    $present=$admin->query("SHOW COLUMNS FROM $table")->fetchAll(PDO::FETCH_COLUMN);
    foreach ($fields as $field=>$type) if (!in_array($field,$present,true)) $admin->exec("ALTER TABLE $table ADD $field $type");
}
$admin->exec('ALTER TABLE assignments MODIFY instructions VARCHAR(2000)');
if (!$admin->query("SHOW TABLES LIKE 'members'")->fetchColumn()) {
    $admin->exec('CREATE SQL SECURITY INVOKER VIEW members AS SELECT * FROM users');
}
if (in_array('participants',$tables,true)) {
    $keys=$admin->query("SELECT CONSTRAINT_NAME FROM information_schema.REFERENTIAL_CONSTRAINTS
        WHERE CONSTRAINT_SCHEMA=DATABASE() AND TABLE_NAME='participants'")->fetchAll(PDO::FETCH_COLUMN);
    foreach (['member'=>'users(id)','code'=>'circles(code)'] as $field=>$parent) {
        if (!in_array("participant_$field",$keys,true)) {
            $admin->exec("ALTER TABLE participants ADD CONSTRAINT participant_$field FOREIGN KEY (`$field`) REFERENCES $parent");
        }
    }
}
$db=iqraTable('users')->getConnection();
$db->transaction(function() use ($catalog,$data,$db) {
    $seed=function($table,$keys,$rows) use ($db) {
        foreach (array_chunk($rows,150) as $batch) $db->table($table)->upsert($batch,$keys);
    };
    $levels=[];
    foreach ($catalog['levels'] as $level=>$ids) foreach ($ids as $id) $levels[$id]=$level;
    $surahs=$ayahs=$cards=$letters=$areas=$links=$vowels=[];
    foreach ($data[0]['chapters'] as $k=>$s) {
        $n=$s['id'];
        $surahs[]=['id'=>$n,'arabic_name'=>$s['ar'],'name'=>$s['tr'],'english_name'=>$s['en'],
            'revelation'=>$s['type'],'ayah_count'=>$s['verses'],'practice_level'=>$levels[$n]??null];
        foreach ($data[0]['text'][$k] as $a=>$text) {
            $ayahs[]=['surah_id'=>$n,'ayah_no'=>$a+1,'arabic_text'=>$text,
                'translation_ms'=>$data[1]['text'][$k][$a],'translation_en'=>$data[2]['text'][$k][$a]];
        }
    }
    $seed('surahs',['id'],$surahs);
    $seed('ayahs',['surah_id','ayah_no'],$ayahs);
    foreach ($catalog['cards'] as $k=>[$n,$a,$size]) $cards[]=['id'=>$k+1,'surah_id'=>$n,'ayah_no'=>$a,'word_count'=>$size];
    $seed('flashcards',['id'],$cards);
    foreach ($catalog['letters'] as $k=>$glyph) {
        $letters[]=['id'=>$k+1,'glyph'=>$glyph,'name'=>$catalog['letterNames'][$k],'guidance'=>$catalog['hints'][$k]];
    }
    foreach ($catalog['regions'] as $j=>[$title,$area,$glyphs,$hint]) {
        $areas[]=['id'=>$j+1,'name'=>$title,'area'=>$area,'guidance'=>$hint];
        foreach ($catalog['letters'] as $k=>$glyph) if (str_contains($glyphs,$glyph)) $links[]=['letter_id'=>$k+1,'makhraj_id'=>$j+1];
    }
    foreach ($catalog['vowels'] as $k=>$title) $vowels[]=['id'=>$k+1,'name'=>$title,'symbol'=>$catalog['marks'][$k]];
    $seed('hijaiyah_letters',['id'],$letters);
    $seed('makhraj',['id'],$areas);
    $seed('letter_makhraj',['letter_id','makhraj_id'],$links);
    $seed('harakat',['id'],$vowels);
    StudyCatalog::schedule($db,now('Asia/Kuala_Lumpur')->toDateString());
    foreach ($db->table('users')->whereNotNull('snapshot')->lockForUpdate()->get() as $user) {
        App\LearningRecords::sync($db,$user->id,json_decode(Crypt::decryptString($user->snapshot),true,512,JSON_THROW_ON_ERROR));
    }
});
file_put_contents('storage/app/quran/catalog-meta.json',json_encode(array_column($data,'meta'),JSON_THROW_ON_ERROR));
$stored=StudyCatalog::quran($db);
if (json_decode(json_encode($stored,JSON_THROW_ON_ERROR),true)!=$data) throw new RuntimeException('Quran verification failed');
echo "Verified $name: 23 surahs, 164 ayahs with both translations, 164 practice cards.\n";
