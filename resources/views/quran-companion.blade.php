<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="csrf-token" content="{{ csrf_token() }}">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="icon" href="/iqra.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/iqra-192.png">
<meta name="theme-color" content="#10594c">
<title>IQRA • Quran companion</title>
<script src="/appearance.js?v={{ filemtime(public_path('appearance.js')) }}"></script>
<script src="/language.js?v={{ filemtime(public_path('language.js')) }}" defer></script>
<link rel="stylesheet" href="/theme.css?v={{ filemtime(public_path('theme.css')) }}">
<link rel="stylesheet" href="/recall.css?v={{ filemtime(public_path('recall.css')) }}">
<link rel="stylesheet" href="/academy.css?v={{ filemtime(public_path('academy.css')) }}">
<link rel="stylesheet" href="/companion.css?v={{ filemtime(public_path('companion.css')) }}">
<link rel="stylesheet" href="/notifications.css?v={{ filemtime(public_path('notifications.css')) }}">
</head>
<body>
<aside>
<h1><img src="/iqra.svg" width="48" height="48" alt="">IQRA<span>’</span></h1>
<nav id="nav" aria-label="Main"></nav>
<footer id="streak"></footer>
</aside>
<main>
<header>
<div><h2 id="title">Assalamualaikum</h2><div id="date"></div></div>
<div class="siteTools"><span data-ui-language></span><span data-bell></span>@include('guide')<div id="actions"></div></div>
</header>
<section id="content">Loading Quran…</section>
</main>
<div id="reward" role="status" hidden></div>
<script src="/account.js?v={{ filemtime(public_path('account.js')) }}" defer></script>
<script src="/study-goals.js?v={{ filemtime(public_path('study-goals.js')) }}" defer></script>
<script src="/memorization-review.js?v={{ filemtime(public_path('memorization-review.js')) }}" defer></script>
<script src="/daily-progress.js?v={{ filemtime(public_path('daily-progress.js')) }}" defer></script>
<script src="/guided-lessons.js?v={{ filemtime(public_path('guided-lessons.js')) }}" defer></script>
<script src="/daily-flashcards.js?v={{ filemtime(public_path('daily-flashcards.js')) }}" defer></script>
<script src="/quran-quiz.js?v={{ filemtime(public_path('quran-quiz.js')) }}" defer></script>
<script src="/garden-achievements.js?v={{ filemtime(public_path('garden-achievements.js')) }}" defer></script>
<script src="/install.js?v={{ filemtime(public_path('install.js')) }}" defer></script>
<script src="/journey.js?v={{ filemtime(public_path('journey.js')) }}" defer></script>
<script src="/pages.js?v={{ filemtime(public_path('pages.js')) }}" defer></script>
<script src="/words.js?v={{ filemtime(public_path('words.js')) }}" defer></script>
<script src="/dashboard.js?v={{ filemtime(public_path('dashboard.js')) }}" defer></script>
<script src="/recall.js?v={{ filemtime(public_path('recall.js')) }}" defer></script>
<script src="/studio.js?v={{ filemtime(public_path('studio.js')) }}" defer></script>
<script src="/academy.js?v={{ filemtime(public_path('academy.js')) }}" defer></script>
<script src="/audio-clip.js?v={{ filemtime(public_path('audio-clip.js')) }}" defer></script>
<script src="/assessment.js?v={{ filemtime(public_path('assessment.js')) }}" defer></script>
<script src="/app-state.js?v={{ filemtime(public_path('app-state.js')) }}" defer></script>
<script src="/quran-reader.js?v={{ filemtime(public_path('quran-reader.js')) }}" defer></script>
<script src="/page-renderer.js?v={{ filemtime(public_path('page-renderer.js')) }}" defer></script>
<script src="/speech-practice.js?v={{ filemtime(public_path('speech-practice.js')) }}" defer></script>
<script src="/recitation-service.js?v={{ filemtime(public_path('recitation-service.js')) }}" defer></script>
<script src="/microphone-settings.js?v={{ filemtime(public_path('microphone-settings.js')) }}" defer></script>
<script src="/app-startup.js?v={{ filemtime(public_path('app-startup.js')) }}" defer></script>
<script src="/notifications.js?v={{ filemtime(public_path('notifications.js')) }}" defer></script>
<div id="scrollLine" aria-hidden="true"></div>
<button id="toTop" hidden aria-label="Back to top" onclick="window.scrollTo({top:0,behavior:reducedMotion.matches?'instant':'smooth'})">&uarr;</button>
<script src="/motion.js?v={{ filemtime(public_path('motion.js')) }}" defer></script>
</body></html>
