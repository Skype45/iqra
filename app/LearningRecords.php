<?php
namespace App;

use Illuminate\Database\Connection;

/** Relational reporting records, committed with the encrypted offline/restore snapshot. */
final class LearningRecords
{
    private array $surahs;
    private array $cards;
    private array $rows=[];

    private function __construct(private Connection $db, private int $user)
    {
        $this->surahs=$db->table('surahs')->whereIn('id',StudyCatalog::ids())->get()->keyBy('id')->all();
        foreach ($db->table('flashcards')->whereIn('surah_id',StudyCatalog::ids())->get() as $c) $this->cards[$c->surah_id.':'.$c->ayah_no]=$c->id;
    }

    private static function date(mixed $value): ?string
    {
        if (!is_string($value) || !preg_match('/^(\d{4})-(\d{2})-(\d{2})$/D',$value,$m)) return null;
        return checkdate($m[2],$m[3],$m[1]) && $m[1]>=1970 ? $value : null;
    }

    private function ref(mixed $value): ?array
    {
        if (!is_string($value) || !preg_match('/^([1-9]\d*):([1-9]\d*)$/D',$value,$m)) return null;
        if (!isset($this->surahs[$m[1]]) || $m[2]>$this->surahs[$m[1]]->ayah_count) return null;
        return ['surah_id'=>(int)$m[1],'ayah_no'=>(int)$m[2]];
    }

    private function add(string $table,array $row): void
    {
        $this->rows[$table][]=['user_id'=>$this->user]+$row;
    }

    private function flush(string ...$parents): void
    {
        // Child rows are removed by their cascading foreign keys.
        foreach ($parents as $table) $this->db->table($table)->where('user_id',$this->user)->delete();
        foreach ($this->rows as $table=>$rows) {
            foreach (array_chunk($rows,250) as $chunk) $this->db->table($table)->insert($chunk);
        }
        $this->rows=[];
    }

    public static function sync(Connection $db,int $user,array $s,?array $previous=null): void
    {
        if (!$db->transactionLevel()) throw new \LogicException('Account transaction required');
        $self=new self($db,$user);
        $changed=fn($key)=>$previous===null || ($s[$key]??null)!==($previous[$key]??null);
        $db->table('user_settings')->updateOrInsert(['user_id'=>$user],[
            'display_name'=>mb_substr($s['name']??'',0,255),'theme'=>$s['theme']??'#176b59',
            'reciter'=>$s['reciter']??'Husary_Muallim_128kbps','translation'=>$s['translation']??'ms',
            'daily_target'=>$s['goal']['target']??10,'goal_focus'=>$s['goal']['focus']??0,
            'sounds_enabled'=>$s['learnSounds']??true,'last_surah'=>isset($self->surahs[$s['lastSurah']??1])?($s['lastSurah']??1):1,
            'full_surah'=>$s['fullSurah']??false,'landscape'=>$s['landscape']??0
        ]);
        if ($changed('marks')) {
            foreach (array_unique($s['marks']??[]) as $mark) if ($ref=$self->ref($mark)) $self->add('bookmarks',$ref);
            $self->flush('bookmarks');
        }
        if ($changed('revisionPlan')) {
            foreach ($s['revisionPlan']??[] as $key=>$r) {
                if (!isset($self->cards[$key])) continue;
                $ref=$self->ref($key);
                $self->add('hafazan_progress',$ref+['memorized'=>!empty($r['memorized'])||($r['score']??0)>=80]);
                $self->add('murajaah',$ref+['review_step'=>$r['step']??0,'next_review'=>self::date($r['due']??null)]);
            }
            $self->flush('hafazan_progress');
        }
        if ($changed('foundation')||$changed('lessonStars')) $self->lessons($s);
        if ($changed('days')||$changed('journeyV1')) $self->activity($s);
        if ($changed('scores')) $self->scores($s['scores']??[]);
        if ($changed('pronunciation')) {
            foreach (array_values($s['pronunciation']??[]) as $idx=>$r) {
                $self->add('pronunciation_results',['attempt_no'=>$idx+1,'letter_id'=>$r['target']+1,
                    'attempted_on'=>self::date($r['date']),'assessment'=>$r['assessment']]);
            }
            $self->flush('pronunciation_results');
        }
        if ($changed('quiz')||$changed('quizHistory')||$changed('cardRatings')) $self->practice($s);
    }

    private function lessons(array $s): void
    {
        foreach ($s['foundation']['done']??[] as $key=>$date) {
            if (!preg_match('/^([0-3])-(\d{1,2})-([0-2])-([0-4])$/D',$key,$m) || $m[2]>28) continue;
            $this->add('learning_progress',['lesson_key'=>$key,'module'=>['Hijaiyah','Harakat','Makhraj','Practice'][$m[1]],
                'letter_id'=>$m[2]+1,'harakat_id'=>$m[1]==1?$m[3]+1:null,'makhraj_id'=>$m[1]==2?$m[4]+1:null,
                'surah_id'=>null,'stars'=>null,'completed_on'=>self::date($date)]);
        }
        foreach ($s['lessonStars']??[] as $id=>$stars) {
            if (!isset($this->surahs[$id])) continue;
            $this->add('learning_progress',['lesson_key'=>"path-$id",'module'=>'Lesson path','letter_id'=>null,
                'harakat_id'=>null,'makhraj_id'=>null,'surah_id'=>$id,'stars'=>$stars,'completed_on'=>null]);
        }
        $this->flush('learning_progress');
    }

    private function activity(array $s): void
    {
        $log=$s['journeyV1']['log']??[];
        $dates=array_unique(array_merge($s['days']??[],array_keys($log)));
        sort($dates);
        $last=null;
        foreach ($dates as $date) {
            if (!self::date($date)) continue;
            $day=strtotime($date.' UTC');
            $streak=$last!==null && $day-$last===86400?$streak+1:1;
            $last=$day;
            $entry=$log[$date]??[];
            $this->add('daily_streaks',['activity_date'=>$date,'consecutive_days'=>$streak,'xp'=>$entry['xp']??0,
                'reading_target'=>$entry['target']??null]);
            foreach (['read','translation','Hafazan','Check'] as $kind) {
                foreach (array_unique($entry[$kind]??[]) as $key) {
                    if ($ref=$this->ref($key)) $this->add('daily_activity',$ref+['activity_date'=>$date,'activity'=>$kind]);
                }
            }
        }
        $this->flush('daily_streaks');
    }

    private function scores(array $scores): void
    {
        $ids=array_column($this->surahs,'id','name');
        foreach (array_values($scores) as $idx=>$r) {
            $n=$r['surah']??$ids[$r['name']??'']??null;
            if (!isset($this->surahs[$n])) continue;
            $this->add('recitation_results',['attempt_no'=>$idx+1,'attempted_on'=>self::date($r['date']??null),
                'mode'=>$r['mode']??'Check','test_type'=>$r['type']??'ayah','surah_id'=>$n,
                'ayah_no'=>empty($r['ayah'])?null:$r['ayah'],'word_score'=>$r['score'],'sequence_score'=>$r['sequence']??null]);
            foreach ($r['errors']??[] as $pos=>$error) {
                $this->add('recitation_errors',['attempt_no'=>$idx+1,'word_position'=>(int)$pos,
                    'error_type'=>$error['type'],'expected_word'=>$error['expected']??null]);
            }
        }
        $this->flush('recitation_results');
    }

    private function practice(array $s): void
    {
        $history=$s['quizHistory']??[];
        if (isset($s['quiz']['date'])) $history[$s['quiz']['date']]=$s['quiz'];
        foreach ($history as $date=>$q) {
            if (!self::date($date)) continue;
            $ids=StudyCatalog::schedule($this->db,$date);
            foreach (array_slice($q['answers']??[],0,5) as $j=>$correct) {
                $this->add('quiz_results',['quiz_date'=>$date,'position_no'=>$j+1,'correct'=>(bool)$correct]);
            }
            foreach (array_slice($q['cards']??[],0,5) as $j=>$known) {
                $this->add('flashcard_progress',['studied_on'=>$date,'flashcard_id'=>$ids[$j],'deck'=>'daily','remembered'=>(bool)$known]);
            }
        }
        foreach ($s['cardRatings']??[] as $date=>$ratings) {
            if (!self::date($date)) continue;
            foreach ($ratings as $key=>$known) {
                if (isset($this->cards[$key])) $this->add('flashcard_progress',['studied_on'=>$date,
                    'flashcard_id'=>$this->cards[$key],'deck'=>'surah','remembered'=>(bool)$known]);
            }
        }
        $this->flush('quiz_results','flashcard_progress');
    }
}
