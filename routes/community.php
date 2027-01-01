<?php
use Illuminate\Support\Facades\{Route,DB,Http,Crypt};
use Illuminate\Http\Request;
use Illuminate\Support\Str;

function iqraTable($table){
 config(['database.connections.iqra'=>[
 'driver'=>'mysql','host'=>'127.0.0.1','database'=>env('IQRA_DB','iqra_daily'),
 'username'=>env('IQRA_DB_USER'),'password'=>env('IQRA_DB_PASSWORD'),
 'charset'=>'utf8mb4','collation'=>'utf8mb4_unicode_ci'
 ]]);
 return DB::connection('iqra')->table($table);
}
function memberId(){
 return App\Account::current()?->id??abort(401);
}
function beginAccount($id){
 session()->regenerate(true);
 request()->attributes->remove('iqra.member');
 session(['member'=>$id,'stamp'=>App\Account::stamp(iqraTable('users')->find($id))]);
}
// Where each role starts after signing in.
function roleHome($id){
 return match(iqraTable('users')->find($id)->role??'learner'){'admin'=>'/admin','teacher'=>'/teacher',default=>'/'};
}
function accountState(){
 $id=session('member');
 $state=['csrf'=>csrf_token(),'push'=>!!env('PUSH_CONTACT'),'google'=>googleClient()!==null];
 if(!$id)return $state;
 $row=App\Account::current();
 if(!$row)abort(401); // The session has ended, so the login page opens again.
 return $state+['id'=>$id,'role'=>$row->role??'learner','email'=>$row->email,'password'=>!!$row->password,'revision'=>$row->revision,
 'snapshot'=>$row->snapshot?Crypt::decryptString($row->snapshot):null,'backup'=>!!$row->backup];
}
Route::get('/account',fn()=>response()->json(accountState())->header('Cache-Control','no-store'));
Route::get('/{mode}',function($mode){
 if(session('member'))return redirect('/');
 $errors=['cancelled'=>'Google sign-in cancelled.','existing'=>'Use your existing email and password to sign in.','failed'=>'Google sign-in failed. Try again.'];
 $error=request()->query('login_error');
 return response()->view('auth',[
   'register'=>$mode==='register','google'=>googleClient()!==null,
   'notice'=>$mode==='login'&&request()->query('reset')==='1'?'Password changed. Sign in with your new password.':null,
   'googleError'=>is_string($error)?($errors[$error]??null):null
 ])->header('Cache-Control','no-store');
})->whereIn('mode',['login','register']);

Route::post('/registration-code',function(Request $r){
 abort_unless(App\Account::verifyRegistration(),404);
 $r->validate(['email'=>'required|string|email|max:254']);
 abort_unless(App\Account::mailReady(),503,'Email delivery is not configured.');
 $email=strtolower(trim($r->email));
 $code=(string) random_int(100000,999999);
 $challenge=['email'=>$email,'hash'=>password_hash($code,PASSWORD_DEFAULT),'until'=>time()+600];
 Illuminate\Support\Facades\Mail::raw("Kod IQRA / IQRA code: $code\nSah selama 10 minit. Valid for 10 minutes.\nJangan kongsi kod ini. Do not share this code.",
   fn($mail)=>$mail->to($email)->subject('IQRA | Pengesahan e-mel / Email verification'));
 session(['registration'=>$challenge]);
 return response()->json(['sent'=>true]);
})->middleware('throttle:forgot');

Route::post('/account/{action}',function(Request $r,$action){
 if($action==='logout'){
   session()->invalidate();session()->regenerateToken();return accountState();
 }
 $rules=['email'=>'required|email|max:254','password'=>'required|string|min:6|max:128'];
 if($action==='register' && (!$r->expectsJson()||$r->has('password_confirmation'))) $rules['password'].='|confirmed';
 // Choosing Teacher only files an application: an admin still grants the role.
 $teacher=$action==='register' && $r->role==='teacher';
 if($action==='register')$rules['role']='nullable|in:learner,general,teacher';
 if($teacher)$rules+=['full_name'=>'required|string|max:100','institution'=>'required|string|max:150'];
 $r->validate($rules);
 $email=strtolower(trim($r->email));
 $members=iqraTable('users');
 if($action==='register'){
   if(App\Account::verifyRegistration()){
     $challenge=session('registration');
     $key='registration-attempts:'.hash('sha256',$challenge['hash']??session()->getId());
     if(!$challenge || $challenge['email']!==$email || $challenge['until']<time()
       || Illuminate\Support\Facades\RateLimiter::increment($key,600)>5
       || !is_string($r->verification_code) || !password_verify($r->verification_code,$challenge['hash'])){
       throw Illuminate\Validation\ValidationException::withMessages(['email'=>'Invalid or expired code. Request a new code if needed.']);
     }
     session()->forget('registration');
   }
   $id=$members->insertOrIgnore(['email'=>$email,'password'=>password_hash($r->password,PASSWORD_ARGON2ID)]);
   if(!$id)throw \Illuminate\Validation\ValidationException::withMessages(['email'=>'Unable to register. Try signing in.']);
   $id=$members->where('email',$email)->value('id');
   if($r->role==='general')$members->where('id',$id)->update(['role'=>'general']);
   if($teacher)iqraTable('teacher_applications')->insert(['user_id'=>$id,'full_name'=>trim($r->full_name),'institution'=>trim($r->institution),
     'status'=>'pending','applied_at'=>App\Classroom::now()]);
   if($teacher)App\Classroom::notifyAdmins(trim($r->full_name));
 }else{
   $row=$members->where('email',$email)->first();
   if(!$row?->password || !password_verify($r->password,$row->password))throw \Illuminate\Validation\ValidationException::withMessages(['email'=>'Check your login details.']);
   $id=$row->id;
 }
 beginAccount($id);
 if($r->expectsJson())return accountState();
 if($teacher)return redirect('/class');
 // New accounts start on Profile, where earlier guest progress can be imported.
 return $action==='register'?redirect('/?account=1'):redirect()->intended(roleHome($id));
})->whereIn('action',['register','login','logout'])->middleware('throttle:sign-in');

require __DIR__.'/password.php';

require __DIR__.'/google.php';

Route::post('/sync',function(Request $r){
 $id=memberId();
 $r->validate(['revision'=>'required|integer|min:0','snapshot'=>'required_without:restore|json|max:1500000']);
 abort_unless((int)$r->member===$id,409);
 $db=iqraTable('users')->getConnection();
 return $db->transaction(function() use ($db,$id,$r) {
   $row=$db->table('users')->lockForUpdate()->find($id);
   abort_unless($row && (int)$row->revision===(int)$r->revision,409,'Newer data exists. Review sync in Profile.');
   $restore=$r->boolean('restore');
   abort_if($restore && !$row->backup,422);
   $raw=$restore?Crypt::decryptString($row->backup):$r->snapshot;
   abort_unless(is_string($raw) && str_starts_with(ltrim($raw),'{'),422);
   $state=json_decode($raw,true,512,JSON_THROW_ON_ERROR);
   $before=$row->snapshot?json_decode(Crypt::decryptString($row->snapshot),true,512,JSON_THROW_ON_ERROR):null;
   App\LearningRecords::sync($db,$id,$state,$before);
   $db->table('users')->where('id',$id)->update([
     'revision'=>$row->revision+1,'snapshot'=>$restore?$row->backup:Crypt::encryptString($raw),'backup'=>$row->snapshot]);
   return ['revision'=>$row->revision+1];
 },3);
})->middleware([App\RequireMember::class,'throttle:90,1,sync']);

function contribution($member,$kind){
 $read=iqraTable('daily_activity')->where('user_id',$member)->where('activity','read')->whereIn('surah_id',App\StudyCatalog::ids());
 if($kind==='30 days')return $read->distinct()->pluck('activity_date')->all();
 if($kind==='khatam')return $read->distinct()->get(['surah_id','ayah_no'])
    ->map(fn($r)=>$r->surah_id.':'.$r->ayah_no)->all();
 return $read->get()->map(fn($r)=>$r->activity_date.'-'.$r->surah_id.':'.$r->ayah_no)->all();
}
Route::post('/circles',function(Request $r){
 $id=memberId();
 $r->validate(['action'=>'required|in:list,create,join,share,leave','code'=>'required_unless:action,create,list|nullable|alpha_num|size:24',
 'title'=>'required_if:action,create|string|max:70','kind'=>'required_if:action,create|in:family,friends,khatam,30 days','goal'=>'required_if:action,create|integer|min:1|max:100000']);
 $code=$r->code;
 if($r->action==='create'){
   $code=bin2hex(random_bytes(12));
   iqraTable('circles')->insert(['code'=>$code,'title'=>$r->title,'kind'=>$r->kind,'created'=>time(),
    'goal'=>match($r->kind){'khatam'=>164,'30 days'=>30,default=>$r->goal}]);
 }
 if($r->action!=='list'){
   $circle=iqraTable('circles')->where('code',$code)->first();
   abort_unless($circle,404,'Invite not found.');
   $mine=iqraTable('participants')->where(['member'=>$id,'code'=>$code]);
   if(in_array($r->action,['create','join'])){
     $base=$circle->kind==='khatam'?[]:contribution($id,$circle->kind);
     iqraTable('participants')->insertOrIgnore(['member'=>$id,'code'=>$code,'baseline'=>json_encode($base),'contribution'=>'[]']);
   }elseif($r->action==='leave')$mine->delete();
   else{
     $entry=$mine->first();abort_unless($entry,403);
     $values=array_diff(contribution($id,$circle->kind),json_decode($entry->baseline,true));
     if($circle->kind==='30 days')abort_if(time()>$circle->created+30*86400,422,'Challenge ended.');
     $mine->update(['contribution'=>json_encode(array_values($values))]);
   }
 }
 $rows=iqraTable('circles')->whereIn('code',iqraTable('participants')->where('member',$id)->pluck('code'))->get();
 foreach($rows as $row){
   $lists=iqraTable('participants')->where('code',$row->code)->pluck('contribution');
   $all=[];
   foreach($lists as $list)foreach(json_decode($list,true) as $key)$all[]=$key;
   $row->total=in_array($row->kind,['khatam','30 days'])?count(array_unique($all)):count($all);
   $row->members=$lists->count();
 }
 return $rows;
})->middleware([App\RequireMember::class,'throttle:45,1,circle']);
Route::post('/reminders',function(Request $r){
 $r->validate(['endpoint'=>'required|url:https|max:2048','zone'=>'required|timezone','clock'=>'nullable|date_format:H:i']);
 $key=['id'=>hash('sha256',$r->endpoint)];
 if(!$r->clock)iqraTable('reminders')->where($key)->delete();
 else iqraTable('reminders')->updateOrInsert($key,['endpoint'=>$r->endpoint,'zone'=>$r->zone,'clock'=>$r->clock]);
 return ['ok'=>true];
})->middleware([App\RequireMember::class,'throttle:12,1,reminder']);
