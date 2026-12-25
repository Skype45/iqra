<?php
namespace App;

use Illuminate\Database\Connection;

final class StudyCatalog
{
    public static function ids(): array
    {
        return [1,...range(93,114)];
    }

    public static function practiceData(array $data): array
    {
        $indexes=array_map(fn($id)=>$id-1,self::ids());
        $data[0]['chapters']=array_map(fn($i)=>$data[0]['chapters'][$i],$indexes);
        foreach ($data as $k=>$source) {
            $data[$k]['text']=array_map(fn($i)=>$source['text'][$i],$indexes);
        }
        return $data;
    }

    public static function schedule(Connection $db, string $date): array
    {
        $existing=$db->table('questions')->where('quiz_date',$date)->orderBy('position_no')->pluck('flashcard_id')->all();
        if (count($existing)===5) return $existing;
        // Match dailyIndex(), shuffled() and dailyRefs() in daily-progress.js, quran-quiz.js and daily-flashcards.js.
        $cards=$db->table('flashcards')->whereIn('surah_id',self::ids())->orderBy('id')->get()->all();
        $seed=$day=intdiv((new \DateTimeImmutable($date,new \DateTimeZone('UTC')))->getTimestamp(),86400);
        for ($i=count($cards)-1;$i>0;$i--) {
            $seed=(1664525*$seed+1013904223)&0xffffffff;
            $j=$seed%($i+1);
            [$cards[$i],$cards[$j]]=[$cards[$j],$cards[$i]];
        }
        $eligible=array_values(array_filter($cards,fn($c)=>$c->word_count>=3 && $c->word_count<=10));
        $db->table('quizzes')->insertOrIgnore(['quiz_date'=>$date]);
        $questions=[];
        foreach (['Identify surah','Missing word','Word order','Meaning','Ayah count'] as $idx=>$type) {
            $card=$eligible[$idx];
            $questions[]=['quiz_date'=>$date,'position_no'=>$idx+1,'question_type'=>$type,
                'flashcard_id'=>$card->id,'missing_word_no'=>$idx===1?1+(($day+1)%$card->word_count):null];
        }
        $db->table('questions')->insertOrIgnore($questions);
        return array_column($questions,'flashcard_id');
    }

    public static function quran(Connection $db): array
    {
        $meta=json_decode(file_get_contents(storage_path('app/quran/catalog-meta.json')),true,512,JSON_THROW_ON_ERROR);
        $ids=self::ids();
        $chapters=$db->table('surahs')->whereIn('id',$ids)->orderBy('id')->get(['id','arabic_name as ar','name as tr','english_name as en','revelation as type','ayah_count as verses']);
        $index=array_flip($ids);
        $data=array_map(fn($m)=>['meta'=>$m,'text'=>[]],$meta);
        $data[0]['chapters']=$chapters;
        $count=0;
        foreach ($db->table('ayahs')->whereIn('surah_id',$ids)->orderBy('surah_id')->orderBy('ayah_no')->cursor() as $row) {
            $k=$index[$row->surah_id];
            $data[0]['text'][$k][]=$row->arabic_text;
            $data[1]['text'][$k][]=$row->translation_ms;
            $data[2]['text'][$k][]=$row->translation_en;
            $count++;
        }
        if ($count!==164 || count($chapters)!==23) throw new \RuntimeException('Incomplete practice catalogue');
        return $data;
    }
}
