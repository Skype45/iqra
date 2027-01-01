<?php
use App\{Account,RequireMember};
use Illuminate\Http\Request;
use Illuminate\Support\Facades\{Mail,Route};
use Illuminate\Validation\ValidationException;

function passwordPage(string $step, array $data = [], int $status = 200)
{
    // The address of a reset page is a secret until it is used.
    return response()->view('password', ['step'=>$step] + $data, $status)
        ->header('Cache-Control', 'no-store')->header('Referrer-Policy', 'no-referrer');
}

// ---- Forgotten password ----
Route::get('/forgot', fn() => passwordPage(Account::mailReady() ? 'ask' : 'unavailable'));
Route::post('/forgot', function (Request $r) {
    $r->validate(['email'=>'required|string|email|max:254']);
    if (!Account::mailReady()) return passwordPage('unavailable');
    $email = strtolower(trim($r->email));
    // Sent after the response, so neither the answer nor its timing tells whether the account exists.
    app()->terminating(fn() => rescue(function () use ($email) {
        $user = iqraTable('users')->where('email', $email)->first();
        if (!$user) return;
        $link = Account::resetLink($user);
        Mail::raw("Buka pautan ini untuk menetapkan kata laluan IQRA yang baharu. Pautan sah selama 1 jam dan hanya boleh digunakan sekali.\n"
            ."Open this link to set a new IQRA password. It works once, for 1 hour.\n\n$link\n\n"
            ."Jika anda tidak memintanya, abaikan e-mel ini.\nIf you did not ask for this, ignore this email.",
            fn($mail) => $mail->to($user->email)->subject('IQRA: kata laluan baharu / new password'));
    }));
    return passwordPage('sent');
})->middleware('throttle:forgot');

Route::get('/reset/{id}/{expires}/{token}', function (int $id, int $expires, string $token) {
    $user = Account::resetUser($id, $expires, $token);
    return $user ? passwordPage('reset', ['email'=>$user->email]) : passwordPage('expired', [], 410);
})->whereNumber(['id', 'expires'])->middleware('throttle:60,1,reset');
Route::post('/reset/{id}/{expires}/{token}', function (Request $r, int $id, int $expires, string $token) {
    $user = Account::resetUser($id, $expires, $token);
    if (!$user) return passwordPage('expired', [], 410);
    $r->validate(['password'=>'required|string|min:6|max:128|confirmed']);
    if (!Account::setPassword($user, $r->password)) return passwordPage('expired', [], 410);
    session()->invalidate();
    return redirect('/login?reset=1');
})->whereNumber(['id', 'expires'])->middleware('throttle:60,1,reset');

// ---- Signed in: change the password or delete the account ----
Route::middleware([RequireMember::class, 'throttle:8,1,account-change'])->group(function () {
    Route::post('/account/password', function (Request $r) {
        memberId();
        $user = Account::current();
        $r->validate(['current'=>'required|string|max:128', 'password'=>'required|string|min:6|max:128|confirmed']);
        if (!$user->password || !password_verify($r->current, $user->password) || !Account::setPassword($user, $r->password)) {
            throw ValidationException::withMessages(['current'=>'Your current password is not correct.']);
        }
        beginAccount($user->id); // this device stays signed in, every other one is signed out
        return response()->json(['csrf'=>csrf_token()])->header('Cache-Control', 'no-store');
    });
    Route::post('/account/delete', function (Request $r) {
        $id = memberId();
        $user = Account::current();
        $r->validate(['confirm'=>'required|string|max:254', 'endpoint'=>'nullable|string|max:2048']);
        // Google accounts have no password here, so they type their email address.
        $sure = $user->password ? password_verify($r->confirm, $user->password) : strtolower(trim($r->confirm)) === $user->email;
        if (!$sure) throw ValidationException::withMessages(['confirm'=>$user->password ? 'Your current password is not correct.' : 'Type your email address exactly.']);
        Account::delete($id);
        if ($r->endpoint) iqraTable('reminders')->where('id', hash('sha256', $r->endpoint))->delete();
        session()->invalidate();
        session()->regenerateToken();
        return response()->json(['csrf'=>csrf_token()])->header('Cache-Control', 'no-store');
    });
});
