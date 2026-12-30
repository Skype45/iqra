<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<link rel="icon" href="/iqra.svg" type="image/svg+xml">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="csrf-token" content="{{ csrf_token() }}">
<title>IQRA • Pronunciation check</title>
<script src="/appearance.js?v={{ filemtime(public_path('appearance.js')) }}"></script>
<link rel="stylesheet" href="/sebutan.css?v={{ filemtime(public_path('sebutan.css')) }}">
</head>
<body>
<main>
<header><a href="/#recitation" data-t="back"></a><button id="language" type="button" class="plain"></button></header>
<h1 data-t="title"></h1>
<p data-t="intro"></p>
<p id="demo" class="demo" hidden><strong>DEMO</strong> <span data-t="demo"></span></p>
<p id="service" class="notice" role="status" hidden></p>
<section class="card">
<div class="pick">
<label><span data-t="surah"></span><select id="surah">@foreach ($chapters as $c)<option value="{{ $c['id'] }}" data-verses="{{ $c['verses'] }}">{{ $c['id'] }}. {{ $c['name'] }}</option>@endforeach</select></label>
<label><span data-t="ayah"></span><select id="ayah"></select></label>
</div>
<p class="muted" data-t="hidden"></p>
<p class="muted" data-t="scope"></p>
<div class="actions"><button id="record" type="button" disabled></button><button id="send" type="button" hidden data-t="send"></button></div>
<audio id="playback" controls hidden></audio>
<p id="state" role="status" aria-live="polite"></p>
</section>
<section id="result" class="card" hidden tabindex="-1"></section>
<footer class="muted"><p data-t="aid"></p><p data-t="privacy"></p><p><span data-t="credit"></span> <a href="https://tanzil.net" rel="noopener">Tanzil Project</a> (CC BY 3.0)</p></footer>
</main>
<script src="/sebutan.js?v={{ filemtime(public_path('sebutan.js')) }}" defer></script>
</body>
</html>
