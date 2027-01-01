<?php
return Illuminate\Foundation\Application::configure(basePath: dirname(__DIR__))->withRouting(commands: __DIR__.'/../routes/console.php', web: __DIR__.'/../routes/web.php')->withMiddleware(function ($middleware) { $middleware->alias(['throttle'=>App\MemberThrottle::class]); })->withExceptions(function ($exceptions) {})->create();
