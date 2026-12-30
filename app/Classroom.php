<?php
namespace App;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Crypt;
use Symfony\Component\HttpFoundation\HeaderUtils;

/** Shared queries for the learner, teacher and admin pages. */
final class Classroom
{
    public const MAX_ATTEMPTS = 10;
    private const FILE_LIMIT = 10485760; // 10 MB
    private const PCM_LIMIT = 3840000; // 120 seconds, 16 kHz mono 16-bit

    public static function now(): string
    {
        return now('Asia/Kuala_Lumpur')->toDateTimeString();
    }

    /** Tells members about something. An unread notice of the same thing moves up instead of repeating. */
    public static function notify(iterable $users, string $kind, string $subject = '', ?string $link = null): void
    {
        // A failed notice must never undo or block the action itself.
        rescue(function () use ($users, $kind, $subject, $link) {
            foreach ($users as $user) {
                $same = ['user_id'=>$user, 'kind'=>$kind, 'subject'=>mb_substr($subject, 0, 220), 'link'=>$link];
                iqraTable('notifications')->where($same)->whereNull('read_at')->delete();
                iqraTable('notifications')->insert($same + ['created_at'=>self::now()]);
            }
        });
    }

    public static function notifyAdmins(string $name): void
    {
        self::notify(rescue(fn() => iqraTable('users')->where('role', 'admin')->pluck('id'), []), 'application', $name, '/admin#applications');
    }

    public static function path(string $name): string
    {
        return storage_path('app/class-recordings/'.$name);
    }

    public static function newCode(): string
    {
        // No 0/O or 1/I/L: learners often type the code from a whiteboard.
        $letters = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
        do {
            $code = '';
            for ($i = 0; $i < 8; $i++) $code .= $letters[random_int(0, strlen($letters) - 1)];
        } while (iqraTable('classes')->where('code', $code)->exists());
        return $code;
    }

    /** Encrypts one recording outside the public folder and returns its file name. */
    public static function store(string $base64): string
    {
        $pcm = base64_decode($base64, true);
        abort_if($pcm === false || strlen($pcm) % 2 || strlen($pcm) < 3200 || strlen($pcm) > self::PCM_LIMIT,
            422, 'Record between 1 second and 2 minutes.');
        return self::put(iqraWav($pcm));
    }

    private static function put(string $bytes): string
    {
        if (!is_dir(self::path(''))) mkdir(self::path(''), 0700, true);
        $name = bin2hex(random_bytes(20));
        abort_if(file_put_contents(self::path($name), Crypt::encryptString($bytes)) === false, 500);
        return $name;
    }

    /** Stores a Word, PDF or picture file. The contents must match the extension, whatever the browser says. */
    public static function storeFile(UploadedFile $file): array
    {
        abort_unless($file->isValid() && $file->getSize() <= self::FILE_LIMIT, 422, 'Choose a file up to 10 MB.');
        $bytes = file_get_contents($file->getRealPath());
        $type = strtolower($file->getClientOriginalExtension());
        $starts = fn(string $magic) => str_starts_with($bytes, $magic);
        $genuine = match ($type) {
            'pdf' => $starts('%PDF-'),
            'docx' => $starts("PK\x03\x04") && str_contains($bytes, 'word/document.xml'),
            'doc' => $starts("\xD0\xCF\x11\xE0\xA1\xB1\x1A\xE1"),
            'png' => $starts("\x89PNG\r\n\x1A\n"),
            'jpg', 'jpeg' => $starts("\xFF\xD8\xFF"),
            default => false,
        };
        abort_unless($genuine, 422, 'Use a Word, PDF, JPG or PNG file.');
        $base = trim(preg_replace('/[\x00-\x1F\x7F\/\\\\:*?"<>|%]+/u', ' ', pathinfo($file->getClientOriginalName(), PATHINFO_FILENAME)) ?? '');
        return ['file'=>self::put($bytes), 'file_name'=>mb_substr($base === '' ? 'file' : $base, 0, 140).'.'.$type];
    }

    public static function download(?string $name, ?string $title)
    {
        abort_unless($name && is_file(self::path($name)), 404, 'File no longer available.');
        // Always a download: nothing uploaded is ever opened as a page of this site.
        return response(Crypt::decryptString(file_get_contents(self::path($name))), 200, ['Content-Type'=>'application/octet-stream',
            'Content-Disposition'=>HeaderUtils::makeDisposition('attachment', $title, preg_replace('/[^\x20-\x7E]/', '_', $title)),
            'Cache-Control'=>'no-store', 'X-Content-Type-Options'=>'nosniff']);
    }

    public static function play(?string $name)
    {
        abort_unless($name && is_file(self::path($name)), 404, 'Recording no longer available.');
        return response(Crypt::decryptString(file_get_contents(self::path($name))), 200,
            ['Content-Type'=>'audio/wav', 'Cache-Control'=>'no-store', 'X-Content-Type-Options'=>'nosniff']);
    }

    /** Removes the files, for submissions about to be deleted or cleared. */
    public static function erase($submissions): void
    {
        foreach ($submissions->get(['submissions.recording', 'submissions.file']) as $row) {
            self::discard($row->recording);
            self::discard($row->file);
        }
    }

    public static function discard(?string $name): void
    {
        if ($name && is_file(self::path($name))) unlink(self::path($name));
    }

    /** What a task is called in lists and notifications. */
    public static function label(object $task): string
    {
        return $task->title ?? ($task->surah ? $task->surah.($task->ayah_no ? ' · '.$task->ayah_no : '') : (string) $task->letter);
    }

    /** Reminds one learner, once each, about required work due by tomorrow or missed in the last week. */
    public static function remind(int $user): void
    {
        rescue(function () use ($user) {
            $today = now('Asia/Kuala_Lumpur');
            $due = iqraTable('assignments')->join('classes', 'classes.id', '=', 'assignments.class_id')
                ->join('class_members', 'class_members.class_id', '=', 'classes.id')->where('class_members.user_id', $user)
                ->where('archived', false)->where('must_do', true)
                ->whereBetween('due_on', [$today->copy()->subDays(7)->toDateString(), $today->copy()->addDay()->toDateString()])
                ->whereRaw('due_on >= DATE(consented_at)')
                ->whereNotExists(fn($q) => $q->selectRaw('1')->from('submissions')->whereColumn('assignment_id', 'assignments.id')->where('submissions.user_id', $user))
                ->pluck('classes.title', 'assignments.id');
            if ($due->isEmpty()) return;
            $sent = iqraTable('notifications')->where('user_id', $user)->whereIn('kind', ['due_soon', 'overdue'])->get(['kind', 'link'])
                ->map(fn($n) => $n->kind.$n->link)->flip();
            foreach (self::assignments(fn($q) => $q->whereIn('assignments.id', $due->keys())) as $task) {
                $kind = $task->due_on < $today->toDateString() ? 'overdue' : 'due_soon';
                $link = '/class#task-'.$task->id;
                if (!isset($sent[$kind.$link])) self::notify([$user], $kind, self::label($task).' · '.$due[$task->id].' · '.$task->due_on, $link);
            }
        });
    }

    /** Tasks without the internal file name. */
    public static function assignments(\Closure $only)
    {
        return iqraTable('assignments')->tap($only)
            ->leftJoin('surahs', 'surahs.id', '=', 'assignments.surah_id')
            ->leftJoin('ayahs', fn($j) => $j->on('ayahs.surah_id', '=', 'assignments.surah_id')->on('ayahs.ayah_no', '=', 'assignments.ayah_no'))
            ->leftJoin('hijaiyah_letters', 'hijaiyah_letters.id', '=', 'assignments.letter_id')
            ->orderByDesc('assignments.id')
            ->get(['assignments.*', 'surahs.name as surah', 'ayahs.arabic_text as text', 'hijaiyah_letters.glyph', 'hijaiyah_letters.name as letter'])
            ->map(function ($row) {
                $row->has_file = $row->file !== null;
                unset($row->file);
                return $row;
            });
    }

    /** Submissions without the internal file name. */
    public static function submissions($query)
    {
        return $query->orderByDesc('submissions.id')->get()->map(function ($row) {
            $row->has_recording = $row->recording !== null;
            $row->has_file = $row->file !== null;
            unset($row->recording, $row->file);
            return $row;
        });
    }

    /** One line per learner for the class table. */
    public static function summary(int $class)
    {
        $members = iqraTable('class_members')->where('class_id', $class)->orderBy('display_name')->get(['user_id', 'display_name', 'consented_at']);
        $ids = $members->pluck('user_id');
        $week = now('Asia/Kuala_Lumpur')->subDays(6)->toDateString();
        $count = fn($query) => $query->whereIn('user_id', $ids)->groupBy('user_id')->selectRaw('user_id, COUNT(*) AS n')->pluck('n', 'user_id');
        $last = iqraTable('daily_streaks')->whereIn('user_id', $ids)->groupBy('user_id')->selectRaw('user_id, MAX(activity_date) AS d')->pluck('d', 'user_id');
        $days = $count(iqraTable('daily_streaks')->where('activity_date', '>=', $week));
        $memorized = $count(iqraTable('hafazan_progress')->where('memorized', true));
        $checks = $count(iqraTable('recitation_results')->where('mode', 'Check'));
        return $members->map(fn($m) => ['id'=>$m->user_id, 'name'=>$m->display_name, 'joined'=>substr($m->consented_at, 0, 10),
            'last_active'=>$last[$m->user_id] ?? null, 'days'=>$days[$m->user_id] ?? 0,
            'memorized'=>$memorized[$m->user_id] ?? 0, 'checks'=>$checks[$m->user_id] ?? 0]);
    }

    /** What the teacher sees about one learner. Letter results stay labelled experimental on the page. */
    public static function progress(int $user): array
    {
        $own = fn($table) => iqraTable($table)->where($table.'.user_id', $user);
        $today = now('Asia/Kuala_Lumpur')->toDateString();
        return [
            'lessons'=>$own('learning_progress')->where('module', '!=', 'Lesson path')->count(),
            'memorized'=>$own('hafazan_progress')->where('memorized', true)->count(),
            'reviews_due'=>$own('murajaah')->where('next_review', '<=', $today)->count(),
            'quiz_correct'=>$own('quiz_results')->where('correct', true)->count(),
            'quiz_total'=>$own('quiz_results')->count(),
            'letters'=>$own('pronunciation_results')->where('assessment', 'review')
                ->join('hijaiyah_letters', 'hijaiyah_letters.id', '=', 'letter_id')->groupBy('letter_id', 'glyph', 'name')
                ->orderByDesc('n')->limit(6)->selectRaw('glyph, name, COUNT(*) AS n')->get(),
            'words'=>$own('recitation_errors')->whereNotNull('expected_word')->groupBy('expected_word')
                ->orderByDesc('n')->limit(6)->selectRaw('expected_word AS word, COUNT(*) AS n')->get(),
            'recent'=>$own('recitation_results')->where('mode', 'Check')->join('surahs', 'surahs.id', '=', 'surah_id')
                ->orderByDesc('attempt_no')->limit(10)->get(['attempted_on', 'surahs.name as surah', 'ayah_no', 'word_score']),
        ];
    }
}
