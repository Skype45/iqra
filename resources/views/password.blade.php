<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<link rel="icon" href="/iqra.svg" type="image/svg+xml">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Password · IQRA</title>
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
  @if($step==='ask')
   <h1>Forgot your password?</h1>
   <p>Enter your email address and we will send you a link to set a new password.</p>
   <form action="/forgot" method="post">
    @csrf
    <label>Email address
     <input type="email" name="email" required maxlength="254" autocomplete="email" placeholder="you@example.com" value="{{ old('email') }}">
    </label>
    @if($errors->any())<p id="authError" role="alert">{{ $errors->first() }}</p>@endif
    <button id="authSubmit">Send link</button>
   </form>
  @elseif($step==='sent')
   <h1>Check your email</h1>
   <p role="status">If this address has an account, a link is on its way. It works once, for 1 hour.</p>
  @elseif($step==='unavailable')
   <h1>Forgot your password?</h1>
   <p role="status">This site cannot send email yet. Ask the person who runs it for a reset link.</p>
  @elseif($step==='expired')
   <h1>This link no longer works</h1>
   <p role="alert">It has expired or was already used.</p>
   <p class="authSwitch"><a href="/forgot">Ask for a new link</a></p>
  @else
   <h1>Set a new password</h1>
   <p translate="no">{{ $email }}</p>
   <form method="post">
    @csrf
    <label>New password
     <input type="password" name="password" required minlength="6" maxlength="128" autocomplete="new-password" placeholder="At least 6 characters">
    </label>
    <label>Confirm password
     <input type="password" name="password_confirmation" required minlength="6" maxlength="128" autocomplete="new-password">
    </label>
    <label class="showPassword"><input type="checkbox" id="showPass"> Show password</label>
    @if($errors->any())<p id="authError" role="alert">{{ $errors->first() }}</p>@endif
    <button id="authSubmit">Save password</button>
   </form>
  @endif
   <p class="authSwitch"><a href="/login">Back to sign in</a></p>
  </div>
 </main>
</div>
<script>
document.getElementById('authTheme').innerHTML=appearanceControl()
const show=document.getElementById('showPass')
if(show)show.onchange=()=>{for(const input of document.querySelectorAll('input[name^="password"]'))input.type=show.checked?'text':'password'}
</script>
</body></html>
