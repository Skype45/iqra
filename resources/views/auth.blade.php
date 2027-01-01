<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<link rel="icon" href="/iqra.svg" type="image/svg+xml">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{{ $register ? 'Register' : 'Sign in' }} · IQRA</title>
<script src="/appearance.js?v={{ filemtime(public_path('appearance.js')) }}"></script>
<script src="/language.js?v={{ filemtime(public_path('language.js')) }}" defer></script>
<link rel="stylesheet" href="/theme.css?v={{ filemtime(public_path('theme.css')) }}">
</head>
<body class="authPage">
<div class="authFrame">
 <div class="authNav">
  <span data-ui-language></span><div id="authTheme"></div>
 </div>
 <main class="authCard">
  <div class="authBanner">
   <a href="/"><img src="/iqra.svg" width="60" height="60" alt="">IQRA’</a>
   <div>Quran Companion</div>
  </div>
  <div class="authBody">
   <h1>{{ $register ? 'Create your account' : 'Welcome back' }}</h1>
   <p>{{ $register ? 'Keep your bookmarks and progress across devices.' : 'Sign in to continue your Quran journey.' }}</p>
   @unless($register)
    <a href="/demo" style="display:block;margin:16px 0;color:#12685e;font-weight:700">Try IQRA as a guest →</a>
   @endunless
   <form action="{{ $register ? '/account/register' : '/account/login' }}" method="post">
    @csrf
    @if($register)
    <fieldset class="rolePick">
     <legend>How will you use IQRA?</legend>
     @foreach (['learner'=>['Student','Learn with a teacher in a class.'],'general'=>['General user','Learn on my own, without a teacher.'],'teacher'=>['Teacher','Teach a class and review learners.']] as $role=>[$label,$about])
     <label><input type="radio" name="role" value="{{ $role }}" @checked(old('role','learner')===$role)> <span><b>{{ $label }}</b><br><span>{{ $about }}</span></span></label>
     @endforeach
    </fieldset>
    <div id="teacherFields" @if(old('role')!=='teacher') hidden @endif>
     <p>An admin checks each teacher account. You can use IQRA as a student while you wait.</p>
     <label>Full name
      <input name="full_name" maxlength="100" autocomplete="name" value="{{ old('full_name') }}">
     </label>
     <label>School or institution
      <input name="institution" maxlength="150" autocomplete="organization" value="{{ old('institution') }}">
     </label>
    </div>
    @endif
    <label>Email address
     <input type="email" name="email" required maxlength="254" autocomplete="email" placeholder="you@example.com" value="{{ old('email') }}">
    </label>
    @if($register && App\Account::verifyRegistration())
    <button type="button" id="sendCode">Send verification code</button>
    <p id="codeStatus" role="status"></p>
    <label>Verification code
     <input name="verification_code" required inputmode="numeric" pattern="[0-9]{6}" autocomplete="one-time-code">
    </label>
    @endif
    <label>Password
     <input type="password" name="password" required minlength="6" maxlength="128" autocomplete="{{ $register ? 'new-password' : 'current-password' }}" placeholder="At least 6 characters">
    </label>
    @if($register)
    <label>Confirm password
     <input type="password" name="password_confirmation" required minlength="6" maxlength="128" autocomplete="new-password">
    </label>
    @endif
    <label class="showPassword"><input type="checkbox" id="showPass"> Show password</label>
    @if($notice && !$errors->any())
     <p role="status">{{ $notice }}</p>
    @endif
    @if($errors->any() || $googleError)
     <p id="authError" role="alert">{{ $errors->first() ?: $googleError }}</p>
    @endif
    <button id="authSubmit">{{ $register ? 'Create account' : 'Sign in' }}</button>
   </form>
   @unless($register)
    <p class="authSwitch"><a href="/forgot">Forgot your password?</a></p>
   @endunless
   @if($google)
    <div class="authOr">or</div>
    <a class="googleEntry" href="/google">Continue with Google</a>
   @endif
   <p class="authSwitch">{{ $register ? 'Already have an account?' : 'New to IQRA?' }}
    <a href="{{ $register ? '/login' : '/register' }}">{{ $register ? 'Sign in' : 'Register' }}</a>
   </p>
  </div>
 </main>
</div>
<script>
document.getElementById('authTheme').innerHTML=appearanceControl()
document.getElementById('sendCode')?.addEventListener('click',async function(){
 const email=this.form.elements.email
 if(!email.reportValidity())return
 const status=document.getElementById('codeStatus')
 this.disabled=true
 try{
   const response=await fetch('/registration-code',{method:'POST',headers:{Accept:'application/json'},
     body:new URLSearchParams({email:email.value,_token:this.form.elements._token.value})})
   status.textContent=response.status===429?'Too many requests. Try again later.':
     response.ok?'Check your email. The code expires in 10 minutes.':'Unable to send code. Please try again later.'
 }catch{status.textContent='Unable to send code. Please try again later.'}
 finally{this.disabled=false}
})
document.getElementById('showPass').onchange=function(){
 for(const input of document.querySelectorAll('input[name^="password"]'))input.type=this.checked?'text':'password'
}
// Teacher details are asked for, and required, only when Teacher is chosen.
function showTeacherFields(){
 const box=document.getElementById('teacherFields')
 if(!box)return
 box.hidden=document.querySelector('[name=role]:checked')?.value!=='teacher'
 for(const input of box.querySelectorAll('input'))input.required=!box.hidden
}
for(const input of document.querySelectorAll('[name=role]'))input.onchange=showTeacherFields
showTeacherFields()
window.addEventListener('pageshow',showTeacherFields)
</script>
</body></html>
