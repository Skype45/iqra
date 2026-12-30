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
Schedule::command('iqra:reminders')->everyMinute()->withoutOverlapping(5);