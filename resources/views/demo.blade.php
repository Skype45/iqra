<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="csrf-token" content="{{ csrf_token() }}">
<title>IQRA · Exhibition</title>
<link rel="stylesheet" href="/demo.css">
<script defer src="/demo-qr.js"></script>
<script defer src="/demo.js"></script>
</head>
<body data-ayah="{{ $ayah }}">
<header><button id="home"><img src="/iqra.svg" width="42" alt=""> IQRA</button>
<button id="lang">BM</button><button id="reset">Reset</button></header>
<main tabindex="-1"></main>
<p id="status" role="status"></p>
<footer><a href="/">IQRA</a> · <a href="https://tanzil.net">Tanzil Quran Text © 2007–2021 Tanzil Project · CC BY 3.0</a></footer>
</body></html>