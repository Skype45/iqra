<?php
use Illuminate\Support\Facades\{Artisan,Schedule};
use Symfony\Component\Process\Process;
Artisan::command('iqra:reminders {--dry-run}',function(){
 $contact=env('PUSH_CONTACT');
 if(!$contact&&!$this->option('dry-run'))return $this->error('Set PUSH_CONTACT first.');
 foreach(iqraTable('reminders')->get() as $row){
   $now=now($row->zone);
   if($now->format('H:i')!==$row->clock||$now->toDateString()===$row->last_sent)continue;
   if($this->option('dry-run')){$this->info('Reminder due');continue;}
   $process=new Process(['node',base_path('push.cjs'),$contact]);
   $process->setInput($row->endpoint);
   $process->run();
   $status=(int)$process->getOutput();
   $record=iqraTable('reminders')->where('id',$row->id);
   if(in_array($status,[404,410]))$record->delete();
   elseif($status>=200&&$status<300)$record->update(['last_sent'=>$now->toDateString()]);
   else $this->error('Delivery failed: '.$status);
 }
});
// The browser smoke tests register a throwaway account on each run and remove it here.
Artisan::command('iqra:remove-smoke-account {email}',function($email){
 if(!preg_match('/^smoke-[0-9a-f-]{36}@iqra\.invalid$/D',$email)){$this->error('Not a smoke test account.');return 1;}
 $this->info(iqraTable('users')->where('email',$email)->delete().' test account removed');
});
// Admins are appointed from the server only; the admin page can then manage everyone else.
Artisan::command('iqra:make-admin {email}',function($email){
 $user=iqraTable('users')->where('email',strtolower(trim($email)));
 if(!$user->exists()){$this->error('No account with that email. Register in the app first.');return 1;}
 $user->update(['role'=>'admin']);
 $this->info('This account is now an admin. Sign in again to open /admin.');
});
// For sites without email: the person who runs the server passes the link on after checking who is asking.
Artisan::command('iqra:reset-link {email}',function($email){
 $user=iqraTable('users')->where('email',strtolower(trim($email)))->first();
 if(!$user){$this->error('No account with that email.');return 1;}
 $this->line(App\Account::resetLink($user));
});
// Recordings, file answers and notifications are kept for 90 days. Also clears files whose submission no longer exists.
Artisan::command('iqra:purge-recordings',function(){
 iqraTable('submissions')->where('submitted_at','<',now('Asia/Kuala_Lumpur')->subDays(90)->toDateTimeString())->update(['recording'=>null,'file'=>null,'file_name'=>null]);
 $kept=iqraTable('submissions')->whereNotNull('recording')->pluck('recording')
  ->concat(iqraTable('submissions')->whereNotNull('file')->pluck('file'))
  ->concat(iqraTable('assignments')->whereNotNull('file')->pluck('file'))->flip(); // class materials stay with their task
 iqraTable('notifications')->where('created_at','<',now('Asia/Kuala_Lumpur')->subDays(90)->toDateTimeString())->delete();
 $removed=0;
 foreach(glob(App\Classroom::path('*')) as $file){
   // An hour's grace: a file is written just before its database row.
   if(!isset($kept[basename($file)])&&filemtime($file)<time()-3600&&unlink($file))$removed++;
 }
 $this->info($removed.' files removed');
});
Schedule::command('iqra:purge-recordings')->daily();
Schedule::command('iqra:reminders')->everyMinute()->withoutOverlapping(5);