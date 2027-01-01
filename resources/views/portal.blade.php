<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<link rel="icon" href="/iqra.svg" type="image/svg+xml">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="csrf-token" content="{{ csrf_token() }}">
<title>{{ ['class'=>'My class','teacher'=>'Teacher','admin'=>'Admin'][$area] }}</title>
<script src="/appearance.js?v={{ filemtime(public_path('appearance.js')) }}"></script>
<script src="/language.js?v={{ filemtime(public_path('language.js')) }}" defer></script>
<link rel="stylesheet" href="/theme.css?v={{ filemtime(public_path('theme.css')) }}">
<link rel="stylesheet" href="/portal.css?v={{ filemtime(public_path('portal.css')) }}">
<link rel="stylesheet" href="/notifications.css?v={{ filemtime(public_path('notifications.css')) }}">
</head>
<body class="portal" data-area="{{ $area }}">
<main>
<header>
<a class="brand" href="/" aria-label="Open the learning app"><img src="/iqra.svg" width="40" height="40" alt=""><span translate="no">IQRA’</span></a>
<div class="portalTools"><span data-bell></span><span data-ui-language></span><a href="/">Learning app</a><button type="button" class="plain" data-do="signOut">Sign out</button></div>
@include('guide')
</header>
<h2>{{ ['class'=>'My class','teacher'=>'Teacher','admin'=>'Admin'][$area] }}</h2>
<p id="notice" role="status" aria-live="polite"></p>
<section id="portal">Loading…</section>
</main>
<script type="application/json" id="catalog">@json(['surahs'=>$surahs,'letters'=>$letters])</script>
<script src="/audio-clip.js?v={{ filemtime(public_path('audio-clip.js')) }}" defer></script>
<script src="/notifications.js?v={{ filemtime(public_path('notifications.js')) }}" defer></script>
<script src="/portal.js?v={{ filemtime(public_path('portal.js')) }}" defer></script>
</body>
</html>
