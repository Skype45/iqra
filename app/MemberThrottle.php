<?php
namespace App;

use Illuminate\Routing\Middleware\ThrottleRequests;

// Signed-in members are limited one by one. Counting by address would make a whole class on one Wi-Fi share a limit.
final class MemberThrottle extends ThrottleRequests
{
    protected function resolveRequestSignature($request)
    {
        $member = $request->hasSession() ? $request->session()->get('member') : null;
        return $member ? sha1('member|'.$member) : parent::resolveRequestSignature($request);
    }
}
