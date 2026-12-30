<?php
use App\Classroom;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

// In-app notifications for every role. Each member reads and clears only their own.
Route::get('/notifications', function () {
    Classroom::remind(memberId());
    $mine = fn() => iqraTable('notifications')->where('user_id', memberId());
    return response()->json(['unread'=>$mine()->whereNull('read_at')->count(),
        'items'=>$mine()->orderByDesc('created_at')->orderByDesc('id')->limit(30)->get(['id', 'kind', 'subject', 'link', 'created_at', 'read_at'])])
        ->header('Cache-Control', 'no-store');
})->middleware('throttle:240,1,notifications');
Route::post('/notifications/read', function (Request $r) {
    $r->validate(['id'=>'nullable|integer']);
    $mine = iqraTable('notifications')->where('user_id', memberId())->whereNull('read_at');
    if ($r->id) $mine->where('id', $r->id);
    $mine->update(['read_at'=>Classroom::now()]);
    return response()->json(['ok'=>true]);
})->middleware('throttle:120,1,notifications-read');
