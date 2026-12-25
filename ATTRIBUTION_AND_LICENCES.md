# Data sources, attribution and licences

The original source files are kept UNMODIFIED in `tools/quran_sources/`.
`tools/build_quran_assets.py` rebuilds `assets/quran/*.json` from them and checks them (114 surahs, 6236 ayahs, verse counts against the standard counts).

| What | Source | Licence / terms |
|---|---|---|
| Quran text (Arabic, Uthmani) | Tanzil Quran Text, tanzil.net (file `uthmani.json`, via github.com/risan/quran-json `data/tanzil`) | Copyright (C) 2007-2021 Tanzil Project, Creative Commons Attribution 3.0. Verbatim copies may be distributed; changing the text is not allowed. The app does not edit the text: the Bismillah that Tanzil puts in front of verse 1 of most surahs is split off only when displaying (shown as the surah header). |
| Surah names, meanings, Makkiyah/Madaniyyah | Tanzil chapter metadata (same package) | Tanzil terms |
| English translation | QuranEnc.com, Noor International Center, v1.1.2 (`english_saheeh.json`) | QuranEnc terms: no modification, credit the publisher and QuranEnc, state the version, no advertising on the content |
| Malay translation | QuranEnc.com, Abdullah Basumayyah, v1.0.0 (`malay_basumayyah.json`) | same QuranEnc terms |
| Arabic font | Amiri Quran (aliftype) | SIL Open Font License 1.1 (`assets/fonts/AmiriQuran-OFL.txt`) |
| Audio recitation | EveryAyah.com (Al-Husary Muallim, Mishary Alafasy) | Check the terms of use on everyayah.com before distributing the app publicly. The app only streams the files. |

Credits are also shown inside the app: Profile > More > Sources and credits.


## Tabler outline icons
The Home and Hijri date icons use the building-mosque and moon-stars paths from Tabler Icons. The paths are combined inline in public/dashboard.js. See public/tabler-LICENSE.txt for the MIT notice.
- https://github.com/tabler/tabler-icons/blob/main/icons/outline/building-mosque.svg
- https://github.com/tabler/tabler-icons/blob/main/icons/outline/moon-stars.svg

## Mushaf page boundaries
The 604 first-ayah references in public/pages.js come from https://api.alquran.cloud/v1/meta (AlQuran Cloud). The text is still rendered from the local Tanzil dataset. Lines reflow with screen width.

## Interactive word reading
Quran.com API v4 supplies per-word audio references, English glosses and transliterations. Audio is streamed from https://audio.qurancdn.com/wbw/ on playback. Audio is selected by spoken word position, excluding pause marks. Four multi-token units use their shared recording. Displayed Quran text continues to come from Tanzil.
