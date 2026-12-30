<?php
namespace App;

use Closure;
use Illuminate\Http\Request;

// The role is read from the database on every request, so a removed teacher or admin loses access at once.
final class RequireRole
{
    public function handle(Request $request, Closure $next, string $role)
    {
        $user = iqraTable('users')->find(session('member'));
        if (($user->role ?? null) === $role) return $next($request);
        if ($request->isMethod('GET') && str_contains((string) $request->header('Accept'), 'text/html')) {
            return redirect('/');
        }
        return response()->json(['message'=>'You do not have access to this page.'], 403)->header('Cache-Control', 'no-store');
    }
}
