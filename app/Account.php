<?php
namespace App;

/** The signed-in member, password reset links and account deletion. */
final class Account
{
    private const RESET_SECONDS = 3600;

    public static function verifyRegistration(): bool
    {
        return app()->environment('production') || env('IQRA_VERIFY_EMAIL', false);
    }

    private static function sign(string $text): string
    {
        return hash_hmac('sha256', $text, config('app.key'));
    }

    /** Changes with the password, so a session started before the change no longer matches. */
    public static function stamp(object $user): string
    {
        return self::sign('session|'.$user->id.'|'.$user->password);
    }

    /** Null, with the session ended, when the account was deleted or its password changed elsewhere. */
    public static function current(): ?object
    {
        if (!$id = session('member')) return null;
        if ($known = request()->attributes->get('iqra.member')) return $known;
        $user = iqraTable('users')->find($id);
        if (!$user || !hash_equals(self::stamp($user), (string) session('stamp'))) {
            session()->invalidate();
            return null;
        }
        request()->attributes->set('iqra.member', $user);
        return $user;
    }

    public static function mailReady(): bool
    {
        return !in_array(config('mail.default'), ['log', 'array'], true);
    }

    /** Signed with the current password hash: the link stops working once it has been used. */
    private static function resetToken(object $user, int $expires): string
    {
        return self::sign("reset|$user->id|$expires|$user->email|$user->password");
    }

    public static function resetLink(object $user): string
    {
        $expires = time() + self::RESET_SECONDS;
        // Always the configured address. The request's Host header could point the link at another site.
        return rtrim(config('app.url'), '/')."/reset/$user->id/$expires/".self::resetToken($user, $expires);
    }

    public static function resetUser(int $id, int $expires, string $token): ?object
    {
        if ($expires < time()) return null;
        $user = iqraTable('users')->find($id);
        return $user && hash_equals(self::resetToken($user, $expires), $token) ? $user : null;
    }

    /** Sets the password only if it is still the one the caller checked. */
    public static function setPassword(object $user, string $password): bool
    {
        return (bool) iqraTable('users')->where(['id'=>$user->id, 'password'=>$user->password])
            ->update(['password'=>password_hash($password, PASSWORD_ARGON2ID)]);
    }

    public static function delete(int $id): void
    {
        $files = iqraTable('users')->getConnection()->transaction(function () use ($id) {
            $admins = iqraTable('users')->where('role', 'admin')->lockForUpdate()->pluck('id');
            abort_if($admins->count() === 1 && (int) $admins[0] === $id, 422, 'Make someone else an admin first.');
            $classes = iqraTable('classes')->where('teacher_id', $id)->lockForUpdate()->get(['id', 'archived']);
            abort_if($classes->contains(fn($c) => !$c->archived), 422, 'Archive your classes first, or ask an admin to do it.');

            $tasks = iqraTable('assignments')->whereIn('class_id', $classes->pluck('id'))->get(['id', 'file']);
            $answers = iqraTable('submissions')->where(fn($q) => $q->where('user_id', $id)->orWhereIn('assignment_id', $tasks->pluck('id')))->get(['recording', 'file']);

            // Notices sent to teachers and admins contain this person's name.
            $joined = iqraTable('class_members')->where('class_members.user_id', $id)->join('classes', 'classes.id', '=', 'class_id')
                ->get(['teacher_id', 'title', 'display_name']);
            foreach ($joined as $class) {
                iqraTable('notifications')->where('user_id', $class->teacher_id)->whereIn('kind', ['joined', 'left', 'submitted'])
                    ->where('subject', mb_substr($class->display_name.' · '.$class->title, 0, 220))->delete();
            }
            $applied = iqraTable('teacher_applications')->where('user_id', $id)->value('full_name');
            if ($applied) iqraTable('notifications')->where(['kind'=>'application', 'subject'=>$applied])->delete();

            iqraTable('participants')->where('member', $id)->delete(); // the only table without a cascade
            iqraTable('users')->where('id', $id)->delete();
            return $tasks->pluck('file')->concat($answers->pluck('recording'))->concat($answers->pluck('file'));
        }, 3);
        // Only once the rows are really gone. iqra:purge-recordings clears anything missed here.
        foreach ($files as $file) Classroom::discard($file);
    }
}
