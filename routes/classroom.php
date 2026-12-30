<?php
use App\{Classroom,RequireRole};
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

function portalPage(string $area)
{
    return response()->view('portal', ['area'=>$area,
        'surahs'=>$area === 'teacher' ? iqraTable('surahs')->whereIn('id', App\StudyCatalog::ids())->orderBy('id')->get(['id', 'name', 'ayah_count']) : [],
        'letters'=>$area === 'teacher' ? iqraTable('hijaiyah_letters')->orderBy('id')->get(['id', 'glyph', 'name']) : [],
    ])->header('Cache-Control', 'no-store');
}
function portalJson($data)
{
    return response()->json($data)->header('Cache-Control', 'no-store');
}

// ---- Learner: classes, assignments and recordings the learner chose to send ----
Route::prefix('class')->middleware('throttle:120,1,class')->group(function () {
    Route::get('/', fn() => portalPage('class'));
    Route::get('/data', function () {
        $id = memberId();
        $user = iqraTable('users')->find($id);
        $classes = iqraTable('class_members')->where('class_members.user_id', $id)->join('classes', 'classes.id', '=', 'class_id')
            ->join('users', 'users.id', '=', 'teacher_id')->orderBy('archived')->orderBy('title')
            ->get(['classes.id', 'title', 'archived', 'users.full_name as teacher', 'display_name']);
        $ids = $classes->pluck('id')->all();
        return portalJson([
            'role'=>$user->role, 'name'=>$user->full_name ?? iqraTable('user_settings')->where('user_id', $id)->value('display_name') ?? '',
            'classes'=>$classes, 'assignments'=>Classroom::assignments(fn($q) => $q->whereIn('assignments.class_id', $ids)),
            'submissions'=>Classroom::submissions(iqraTable('submissions')->where('submissions.user_id', $id)
                ->join('assignments', 'assignments.id', '=', 'assignment_id')->whereIn('class_id', $ids)->select('submissions.*')),
            'feedback'=>iqraTable('feedback')->where('user_id', $id)->orderByDesc('id')->limit(50)->get(['class_id', 'body', 'created_at']),
            'application'=>iqraTable('teacher_applications')->where('user_id', $id)->value('status'),
        ]);
    });
    // A general user learns alone. Joining a class starts with switching to a student account, and back only without classes.
    Route::post('/account', function (Request $r) {
        $id = memberId();
        $r->validate(['role'=>'required|in:learner,general']);
        abort_if($r->role === 'general' && iqraTable('class_members')->where('user_id', $id)->exists(), 422, 'Leave your classes first.');
        iqraTable('users')->where('id', $id)->whereIn('role', ['learner', 'general'])->update(['role'=>$r->role]);
        return portalJson(['ok'=>true]);
    });
    Route::post('/join', function (Request $r) {
        $id = memberId();
        $r->validate(['code'=>'required|string|max:12', 'name'=>'required|string|max:100', 'consent'=>'accepted']);
        $class = iqraTable('classes')->where('code', strtoupper(preg_replace('/\s+/', '', $r->code)))->where('archived', false)->first();
        abort_unless($class, 422, 'Class code not found.');
        abort_if((int) $class->teacher_id === $id, 422, 'You teach this class.');
        abort_if(iqraTable('users')->where('id', $id)->value('role') === 'general', 422, 'Switch to a student account first.');
        $joined = iqraTable('class_members')->insertOrIgnore(['class_id'=>$class->id, 'user_id'=>$id,
            'display_name'=>trim($r->name), 'consented_at'=>Classroom::now()]);
        if ($joined) Classroom::notify([$class->teacher_id], 'joined', trim($r->name).' · '.$class->title, "/teacher#class/$class->id/learners");
        return portalJson(['ok'=>true]);
    })->middleware('throttle:15,1,class-join');
    Route::post('/leave', function (Request $r) {
        $r->validate(['class'=>'required|integer']);
        $class = classMember((int) $r->class, memberId());
        abort_unless($class, 404, 'Class not found.');
        removeLearner((int) $r->class, memberId());
        Classroom::notify([$class->teacher_id], 'left', $class->display_name.' · '.$class->title, "/teacher#class/$class->id/learners");
        return portalJson(['ok'=>true]);
    });
    Route::post('/submit', function (Request $r) {
        $id = memberId();
        $r->validate(['assignment'=>'required|integer', 'pcm'=>'nullable|string|max:5120000', 'file'=>'nullable|file']);
        $class = iqraTable('assignments')->where('assignments.id', $r->assignment)->join('classes', 'classes.id', '=', 'assignments.class_id')
            ->join('class_members', 'class_members.class_id', '=', 'classes.id')->where('class_members.user_id', $id)->where('archived', false)->first(['classes.id', 'teacher_id', 'classes.title', 'display_name', 'must_do']);
        abort_unless($class, 404, 'Assignment not found.');
        abort_unless($class->must_do, 422, 'This material does not need an answer.');
        abort_if(iqraTable('submissions')->where(['assignment_id'=>$r->assignment, 'user_id'=>$id])->count() >= Classroom::MAX_ATTEMPTS,
            422, 'You have reached 10 attempts for this assignment.');
        iqraTable('submissions')->insert(['assignment_id'=>$r->assignment, 'user_id'=>$id,
            'recording'=>$r->pcm ? Classroom::store($r->pcm) : null, 'submitted_at'=>Classroom::now()]
            + ($r->hasFile('file') ? Classroom::storeFile($r->file('file')) : []));
        Classroom::notify([$class->teacher_id], 'submitted', $class->display_name.' · '.$class->title, "/teacher#class/$class->id/review");
        return portalJson(['ok'=>true]);
    })->middleware('throttle:20,1,class-submit');
    Route::get('/files/task/{assignment}', function (int $assignment) {
        $row = iqraTable('assignments')->where('assignments.id', $assignment)->join('class_members', 'class_members.class_id', '=', 'assignments.class_id')
            ->where('class_members.user_id', memberId())->first(['file', 'file_name']);
        abort_unless($row, 404);
        return Classroom::download($row->file, $row->file_name);
    });
    Route::get('/files/answer/{submission}', function (int $submission) {
        $row = iqraTable('submissions')->where(['id'=>$submission, 'user_id'=>memberId()])->first();
        abort_unless($row, 404);
        return Classroom::download($row->file, $row->file_name);
    });
    // The learner can take a recording or file back at any time; the teacher's comment stays.
    Route::post('/recordings/{submission}/delete', function (int $submission) {
        $mine = fn() => iqraTable('submissions')->where(['submissions.id'=>$submission, 'user_id'=>memberId()]);
        abort_unless($mine()->exists(), 404);
        Classroom::erase($mine());
        $mine()->update(['recording'=>null, 'file'=>null, 'file_name'=>null]);
        return portalJson(['ok'=>true]);
    });
    Route::get('/recordings/{submission}', function (int $submission) {
        $row = iqraTable('submissions')->where('submissions.id', $submission)->where('submissions.user_id', memberId())->first();
        abort_unless($row, 404);
        return Classroom::play($row->recording);
    });
    Route::post('/apply', function (Request $r) {
        $id = memberId();
        $data = $r->validate(['full_name'=>'required|string|max:100', 'institution'=>'required|string|max:150', 'note'=>'nullable|string|max:500']);
        abort_unless(iqraTable('users')->where('id', $id)->value('role') === 'learner', 422, 'You already have access.');
        iqraTable('teacher_applications')->updateOrInsert(['user_id'=>$id],
            ['note'=>null, ...$data, 'status'=>'pending', 'applied_at'=>Classroom::now(), 'decided_at'=>null]);
        Classroom::notifyAdmins($data['full_name']);
        return portalJson(['ok'=>true]);
    })->middleware('throttle:5,1,class-apply');
});

function classMember(int $class, int $user): ?object
{
    return iqraTable('class_members')->where(['class_id'=>$class, 'user_id'=>$user])->join('classes', 'classes.id', '=', 'class_id')
        ->first(['classes.id', 'teacher_id', 'title', 'display_name']);
}
function removeLearner(int $class, int $user): void
{
    $work = fn() => iqraTable('submissions')->where('submissions.user_id', $user)
        ->whereIn('assignment_id', iqraTable('assignments')->where('class_id', $class)->pluck('id'));
    Classroom::erase($work());
    $work()->delete();
    iqraTable('class_members')->where(['class_id'=>$class, 'user_id'=>$user])->delete(); // comments go with it
}
/** Another teacher's class looks exactly like a missing one. */
function taughtClass(int $id): object
{
    $class = iqraTable('classes')->where(['id'=>$id, 'teacher_id'=>memberId()])->first();
    abort_unless($class, 404, 'Class not found.');
    return $class;
}
function taughtSubmission(int $id): object
{
    $row = iqraTable('submissions')->where('submissions.id', $id)->join('assignments', 'assignments.id', '=', 'assignment_id')
        ->join('classes', 'classes.id', '=', 'class_id')->where('teacher_id', memberId())->first(['submissions.*', 'classes.title']);
    abort_unless($row, 404, 'Submission not found.');
    return $row;
}

/** The checked fields of a new or edited task, without its file. An edit may keep a due date that has passed. */
function taskData(Request $r, ?object $old = null): array
{
    // A surah or ayah, a letter, or the teacher's own material or exercise, which then needs a title.
    $data = $r->validate(['surah_id'=>'nullable|integer|prohibits:letter_id', 'ayah_no'=>'nullable|integer|min:1', 'letter_id'=>'nullable|integer',
        'title'=>'required_without_all:surah_id,letter_id|nullable|string|max:150', 'instructions'=>'nullable|string|max:2000',
        'link'=>'nullable|url:http,https|max:500', 'file'=>'nullable|file', 'must_do'=>'nullable|boolean',
        'due_on'=>'nullable|date_format:Y-m-d'.($old && $r->due_on === $old->due_on ? '' : '|after_or_equal:'.now('Asia/Kuala_Lumpur')->toDateString())]);
    unset($data['file']);
    $data += array_fill_keys(['surah_id', 'ayah_no', 'letter_id', 'title', 'instructions', 'link', 'due_on'], null);
    $data['must_do'] = $r->boolean('must_do', true);
    if (!$data['must_do']) $data['due_on'] = null;
    if (!empty($data['surah_id'])) {
        $size = in_array((int) $data['surah_id'], App\StudyCatalog::ids(), true) ? iqraTable('surahs')->where('id', $data['surah_id'])->value('ayah_count') : 0;
        abort_if(!$size || ($data['ayah_no'] ?? 1) > $size, 422, 'Choose a surah and ayah from the list.');
    } else {
        $data['ayah_no'] = null;
        abort_unless(empty($data['letter_id']) || iqraTable('hijaiyah_letters')->where('id', $data['letter_id'])->exists(), 422, 'Choose a letter from the list.');
    }
    return $data;
}

// ---- Teacher: own classes only ----
Route::prefix('teacher')->middleware([RequireRole::class.':teacher', 'throttle:240,1,teacher'])->group(function () {
    Route::get('/', fn() => portalPage('teacher'));
    Route::get('/data', function () {
        $classes = iqraTable('classes')->where('teacher_id', memberId())->orderBy('archived')->orderByDesc('id')->get(['id', 'title', 'code', 'archived']);
        $ids = $classes->pluck('id');
        $learners = iqraTable('class_members')->whereIn('class_id', $ids)->groupBy('class_id')->selectRaw('class_id, COUNT(*) AS n')->pluck('n', 'class_id');
        $waiting = iqraTable('submissions')->whereNull('reviewed_at')->join('assignments', 'assignments.id', '=', 'assignment_id')
            ->whereIn('class_id', $ids)->groupBy('class_id')->selectRaw('class_id, COUNT(*) AS n')->pluck('n', 'class_id');
        foreach ($classes as $class) {
            $class->learners = $learners[$class->id] ?? 0;
            $class->waiting = $waiting[$class->id] ?? 0;
        }
        return portalJson(['classes'=>$classes, 'name'=>iqraTable('users')->where('id', memberId())->value('full_name') ?? '']);
    });
    Route::post('/classes', function (Request $r) {
        $r->validate(['title'=>'required|string|max:100', 'name'=>'required|string|max:100']);
        abort_if(iqraTable('classes')->where('teacher_id', memberId())->count() >= 50, 422, 'You have reached 50 classes.');
        iqraTable('users')->where('id', memberId())->update(['full_name'=>trim($r->name)]);
        $id = iqraTable('classes')->insertGetId(['teacher_id'=>memberId(), 'code'=>Classroom::newCode(),
            'title'=>trim($r->title), 'created_at'=>Classroom::now()]);
        return portalJson(['id'=>$id]);
    });
    Route::get('/classes/{class}', function (int $class) {
        $row = taughtClass($class);
        return portalJson(['class'=>$row, 'learners'=>Classroom::summary($class), 'assignments'=>Classroom::assignments(fn($q) => $q->where('assignments.class_id', $class)),
            'submissions'=>Classroom::submissions(iqraTable('submissions')->join('assignments', 'assignments.id', '=', 'assignment_id')
                ->where('class_id', $class)->select('submissions.*'))]);
    });
    Route::post('/classes/{class}/update', function (Request $r, int $class) {
        taughtClass($class);
        $r->validate(['action'=>'required|in:archive,restore,new-code']);
        iqraTable('classes')->where('id', $class)->update($r->action === 'new-code' ? ['code'=>Classroom::newCode()] : ['archived'=>$r->action === 'archive']);
        return portalJson(['ok'=>true]);
    });
    Route::post('/classes/{class}/assignments', function (Request $r, int $class) {
        $row = taughtClass($class);
        abort_if($row->archived, 422, 'This class is archived.');
        $data = taskData($r);
        if ($r->hasFile('file')) $data += Classroom::storeFile($r->file('file'));
        $id = iqraTable('assignments')->insertGetId($data + ['class_id'=>$class, 'created_at'=>Classroom::now()]);
        $task = Classroom::assignments(fn($q) => $q->where('assignments.id', $id))->first();
        Classroom::notify(iqraTable('class_members')->where('class_id', $class)->pluck('user_id'), $data['must_do'] ? 'assignment' : 'material',
            Classroom::label($task).' · '.$row->title.($task->due_on ? ' · '.$task->due_on : ''), '/class#task-'.$id);
        return portalJson(['ok'=>true]);
    });
    Route::post('/assignments/{assignment}/update', function (Request $r, int $assignment) {
        $old = iqraTable('assignments')->where('id', $assignment)->first();
        $class = taughtClass((int) ($old->class_id ?? 0));
        abort_if($class->archived, 422, 'This class is archived.');
        $r->validate(['remove_file'=>'nullable|boolean', 'notify'=>'nullable|boolean']);
        $data = taskData($r, $old);
        // Answers belong to what was asked, so the recitation itself is fixed once somebody has answered.
        $target = fn($task) => [(int) $task['surah_id'], (int) $task['ayah_no'], (int) $task['letter_id']];
        abort_if($target($data) !== $target((array) $old) && iqraTable('submissions')->where('assignment_id', $assignment)->exists(),
            422, 'Students have already answered. The surah, ayah or letter cannot change.');
        if ($r->hasFile('file')) $data = Classroom::storeFile($r->file('file')) + $data;
        elseif ($r->boolean('remove_file')) $data += ['file'=>null, 'file_name'=>null];
        iqraTable('assignments')->where('id', $assignment)->update($data);
        if (array_key_exists('file', $data)) Classroom::discard($old->file);
        $link = '/class#task-'.$assignment;
        // A new due date gets its own reminders.
        if ($data['due_on'] !== $old->due_on) iqraTable('notifications')->where('link', $link)->whereIn('kind', ['due_soon', 'overdue'])->delete();
        if ($r->boolean('notify')) {
            $task = Classroom::assignments(fn($q) => $q->where('assignments.id', $assignment))->first();
            Classroom::notify(iqraTable('class_members')->where('class_id', $class->id)->pluck('user_id'), 'updated',
                Classroom::label($task).' · '.$class->title.($task->due_on ? ' · '.$task->due_on : ''), $link);
        }
        return portalJson(['ok'=>true]);
    });
    Route::post('/assignments/{assignment}/delete', function (int $assignment) {
        $row = iqraTable('assignments')->where('id', $assignment)->first();
        taughtClass((int) ($row->class_id ?? 0));
        Classroom::discard($row->file);
        Classroom::erase(iqraTable('submissions')->where('assignment_id', $assignment));
        iqraTable('assignments')->where('id', $assignment)->delete();
        return portalJson(['ok'=>true]);
    });
    Route::get('/classes/{class}/learners/{learner}', function (int $class, int $learner) {
        taughtClass($class);
        $member = iqraTable('class_members')->where(['class_id'=>$class, 'user_id'=>$learner])->first();
        abort_unless($member, 404, 'Learner not found.');
        return portalJson(['id'=>$learner, 'name'=>$member->display_name] + Classroom::progress($learner) + [
            'feedback'=>iqraTable('feedback')->where(['class_id'=>$class, 'user_id'=>$learner])->orderByDesc('id')->limit(50)->get(['body', 'created_at'])]);
    });
    Route::post('/classes/{class}/learners/{learner}/remove', function (int $class, int $learner) {
        $row = taughtClass($class);
        abort_unless(classMember($class, $learner), 404, 'Learner not found.');
        removeLearner($class, $learner);
        Classroom::notify([$learner], 'removed', $row->title, '/class');
        return portalJson(['ok'=>true]);
    });
    Route::post('/classes/{class}/learners/{learner}/feedback', function (Request $r, int $class, int $learner) {
        $row = taughtClass($class);
        $r->validate(['body'=>'required|string|max:1000']);
        abort_unless(iqraTable('class_members')->where(['class_id'=>$class, 'user_id'=>$learner])->exists(), 404, 'Learner not found.');
        iqraTable('feedback')->insert(['class_id'=>$class, 'user_id'=>$learner, 'body'=>$r->body, 'created_at'=>Classroom::now()]);
        Classroom::notify([$learner], 'comment', $row->title, '/class');
        return portalJson(['ok'=>true]);
    });
    Route::get('/recordings/{submission}', fn(int $submission) => Classroom::play(taughtSubmission($submission)->recording));
    Route::get('/files/task/{assignment}', function (int $assignment) {
        $row = iqraTable('assignments')->where('id', $assignment)->first();
        taughtClass((int) ($row->class_id ?? 0));
        return Classroom::download($row->file, $row->file_name);
    });
    Route::get('/files/answer/{submission}', function (int $submission) {
        $row = taughtSubmission($submission);
        return Classroom::download($row->file, $row->file_name);
    });
    Route::post('/submissions/{submission}/review', function (Request $r, int $submission) {
        $work = taughtSubmission($submission);
        $r->validate(['verdict'=>'required|in:correct,improve', 'comment'=>'nullable|string|max:1000']);
        iqraTable('submissions')->where('id', $submission)->update(['verdict'=>$r->verdict, 'comment'=>$r->comment, 'reviewed_at'=>Classroom::now()]);
        Classroom::notify([$work->user_id], 'review_'.$r->verdict, $work->title, '/class#task-'.$work->assignment_id);
        return portalJson(['ok'=>true]);
    });
});

// ---- Admin: accounts and classes. No learning records, comments or recordings. ----
function adminLog(int $target, string $action): void
{
    iqraTable('admin_log')->insert(['actor_id'=>memberId(), 'target_id'=>$target, 'action'=>$action, 'created_at'=>Classroom::now()]);
}
Route::prefix('admin')->middleware([RequireRole::class.':admin', 'throttle:120,1,admin'])->group(function () {
    Route::get('/', fn() => portalPage('admin'));
    Route::get('/data', function (Request $r) {
        $r->validate(['q'=>'nullable|string|max:100', 'role'=>'nullable|in:learner,general,teacher,admin']);
        $users = iqraTable('users')->orderByRaw("FIELD(role,'admin','teacher','learner','general')")->orderByDesc('id');
        if ($r->q) $users->where(fn($w) => $w->where('email', 'like', '%'.addcslashes($r->q, '%_\\').'%')->orWhere('full_name', 'like', '%'.addcslashes($r->q, '%_\\').'%'));
        if ($r->role) $users->where('role', $r->role);
        $roles = iqraTable('users')->groupBy('role')->selectRaw('role, COUNT(*) AS n')->pluck('n', 'role');
        return portalJson([
            'me'=>memberId(), 'counts'=>['learners'=>$roles['learner'] ?? 0, 'general'=>$roles['general'] ?? 0, 'teachers'=>$roles['teacher'] ?? 0, 'classes'=>iqraTable('classes')->where('archived', false)->count()],
            'applications'=>iqraTable('teacher_applications')->where('status', 'pending')->join('users', 'users.id', '=', 'user_id')
                ->orderBy('applied_at')->get(['user_id', 'email', 'teacher_applications.full_name', 'institution', 'note', 'applied_at']),
            'users'=>$users->limit(50)->get(['id', 'email', 'full_name', 'role']),
            'classes'=>iqraTable('classes')->join('users', 'users.id', '=', 'teacher_id')->orderBy('archived')->orderByDesc('classes.id')->limit(100)
                ->get(['classes.id', 'title', 'archived', 'users.full_name as teacher', 'users.email'])
                ->each(fn($c) => $c->learners = iqraTable('class_members')->where('class_id', $c->id)->count()),
            'log'=>iqraTable('admin_log')->leftJoin('users as actor', 'actor.id', '=', 'actor_id')->join('users as target', 'target.id', '=', 'target_id')
                ->orderByDesc('admin_log.id')->limit(30)->get(['action', 'created_at', 'actor.email as actor', 'target.email as target']),
        ]);
    });
    Route::post('/applications/{user}', function (Request $r, int $user) {
        $r->validate(['decision'=>'required|in:approved,rejected']);
        iqraTable('users')->getConnection()->transaction(function () use ($r, $user) {
            $application = iqraTable('teacher_applications')->where(['user_id'=>$user, 'status'=>'pending'])->lockForUpdate()->first();
            abort_unless($application, 404, 'Application not found.');
            iqraTable('teacher_applications')->where('user_id', $user)->update(['status'=>$r->decision, 'decided_at'=>Classroom::now()]);
            // Only a student or general user is promoted: an application must never lower an admin.
            if ($r->decision === 'approved') iqraTable('users')->where('id', $user)->whereIn('role', ['learner', 'general'])->update(['role'=>'teacher', 'full_name'=>$application->full_name]);
            adminLog($user, 'Teacher application '.$r->decision);
        });
        Classroom::notify([$user], $r->decision, '', $r->decision === 'approved' ? '/teacher' : '/class');
        return portalJson(['ok'=>true]);
    });
    Route::post('/users/{user}/role', function (Request $r, int $user) {
        $r->validate(['role'=>'required|in:learner,general,teacher,admin']);
        // Nobody changes their own role, so at least one admin always remains.
        abort_if($user === memberId(), 422, 'You cannot change your own role.');
        abort_unless(iqraTable('users')->where('id', $user)->exists(), 404, 'Account not found.');
        // A general user is never followed by a teacher.
        abort_if($r->role === 'general' && iqraTable('class_members')->where('user_id', $user)->exists(), 422, 'This learner is still in a class.');
        iqraTable('users')->getConnection()->transaction(function () use ($r, $user) {
            iqraTable('users')->where('id', $user)->update(['role'=>$r->role]);
            iqraTable('teacher_applications')->where('user_id', $user)->delete();
            adminLog($user, 'Role changed to '.$r->role);
        });
        Classroom::notify([$user], 'role_'.$r->role, '', ['learner'=>'/', 'general'=>'/', 'teacher'=>'/teacher', 'admin'=>'/admin'][$r->role]);
        return portalJson(['ok'=>true]);
    });
    Route::post('/classes/{class}/archive', function (Request $r, int $class) {
        $r->validate(['archived'=>'required|boolean']);
        $row = iqraTable('classes')->where('id', $class)->first();
        abort_unless($row, 404, 'Class not found.');
        iqraTable('classes')->where('id', $class)->update(['archived'=>$r->boolean('archived')]);
        adminLog((int) $row->teacher_id, $r->boolean('archived') ? 'Class archived' : 'Class restored');
        Classroom::notify([$row->teacher_id], $r->boolean('archived') ? 'class_archived' : 'class_restored', $row->title, "/teacher#class/$class");
        return portalJson(['ok'=>true]);
    });
});
