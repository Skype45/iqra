<?php
use Illuminate\Support\Facades\{Route,Http};
use Illuminate\Http\Request;
use Illuminate\Support\Str;

function googleClient(){
 $path=storage_path('app/google-client.json');
 $config=is_file($path)?(json_decode(file_get_contents($path),true)['web']??[]):[];
 $client=env('GOOGLE_CLIENT_ID')?:($config['client_id']??null);
 $secret=env('GOOGLE_CLIENT_SECRET')?:($config['client_secret']??null);
 $callback=request()->getSchemeAndHttpHost().'/google/callback';
 $allowed=env('GOOGLE_REDIRECT_URI')===$callback||in_array($callback,$config['redirect_uris']??[],true);
 if(!$client||!$secret||!$allowed)return null;
 return ['client_id'=>$client,'client_secret'=>$secret,'redirect_uri'=>$callback];
}

Route::get('/google',function(){
 $config=googleClient();
 if(!$config)return redirect('/login?login_error=failed');
 session(['oauth_state'=>Str::random(48)]);
 return redirect()->away('https://accounts.google.com/o/oauth2/v2/auth?'.http_build_query([
 'client_id'=>$config['client_id'],'redirect_uri'=>$config['redirect_uri'],
 'response_type'=>'code','scope'=>'openid email','state'=>session('oauth_state')]));
});
Route::get('/google/callback',function(Request $r){
 $state=session()->pull('oauth_state');
 $config=googleClient();
 if(!$config||!$state||!is_string($r->state)||!hash_equals($state,$r->state))return redirect('/login?login_error=failed');
 if($r->error==='access_denied')return redirect('/login?login_error=cancelled');
 if(!is_string($r->code)||!$r->code)return redirect('/login?login_error=failed');
 try{
   $token=Http::timeout(12)->asForm()->post('https://oauth2.googleapis.com/token',$config+[
     'code'=>$r->code,'grant_type'=>'authorization_code'])->throw()->json('access_token');
   if(!is_string($token)||!$token)return redirect('/login?login_error=failed');
   $info=Http::timeout(12)->withToken($token)->get('https://openidconnect.googleapis.com/v1/userinfo')->throw()->json();
 }catch(\Illuminate\Http\Client\HttpClientException $e){
   return redirect('/login?login_error=failed');
 }
 if(($info['email_verified']??false)!==true||empty($info['sub'])||!filter_var($info['email']??'',FILTER_VALIDATE_EMAIL))return redirect('/login?login_error=failed');
 $email=strtolower($info['email']);
 $id=iqraTable('users')->where('google_id',$info['sub'])->value('id');
 $new=!$id;
 if($new){
   iqraTable('users')->insertOrIgnore(['email'=>$email,'google_id'=>$info['sub']]);
   $id=iqraTable('users')->where('google_id',$info['sub'])->value('id');
   if(!$id)return redirect('/login?login_error=existing');
 }
 beginAccount($id);
 return $new?redirect('/?account=1'):redirect()->intended(roleHome($id));
})->middleware('throttle:60,1,google');