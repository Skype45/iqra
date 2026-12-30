<?php
namespace App;

use Closure;
use Illuminate\Http\Request;

// The app is for signed-in members only. Pages go to the login screen; data requests get a 401.
final class RequireMember
{
    public function handle(Request $request, Closure $next)
    {
        if (session('member')) return $next($request);
        if ($request->isMethod('GET') && str_contains((string) $request->header('Accept'), 'text/html')) {
            return redirect()->guest('/login');
        }
        return response()->json(['message'=>'Sign in again.'], 401)->header('Cache-Control', 'no-store');
    }
}
