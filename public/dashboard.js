const paths = {
 Learn:'M12 2L15 9L22 9L17 14L19 22L12 17L5 22L7 14L2 9L9 9Z',
 Circles:'M10 8a4 4 0 1 1-8 0a4 4 0 1 1 8 0M1 21a5 6 0 0 1 10 0M22 8a4 4 0 1 1-8 0a4 4 0 1 1 8 0M13 21a5 6 0 0 1 10 0',
 // Tabler building-mosque and moon-stars, MIT (tabler-LICENSE.txt)
 Home:'M3 21h7v-2a2 2 0 1 1 4 0v2h7 M4 21v-10 M20 21v-10 M4 16h3v-3h10v3h3 M17 13a5 5 0 0 0 -10 0 M21 10.5c0 -.329 -.077 -.653 -.224 -.947l-.776 -1.553l-.776 1.553a2.118 2.118 0 0 0 -.224 .947a.5 .5 0 0 0 .5 .5h1a.5 .5 0 0 0 .5 -.5 M5 10.5c0 -.329 -.077 -.653 -.224 -.947l-.776 -1.553l-.776 1.553a2.118 2.118 0 0 0 -.224 .947a.5 .5 0 0 0 .5 .5h1a.5 .5 0 0 0 .5 -.5 M12 2a2 2 0 1 0 2 2 M12 6v2',
 Crescent:'M12 3c.132 0 .263 0 .393 0a7.5 7.5 0 0 0 7.92 12.446a9 9 0 1 1 -8.313 -12.454l0 .008 M17 4a2 2 0 0 0 2 2a2 2 0 0 0 -2 2a2 2 0 0 0 -2 -2a2 2 0 0 0 2 -2 M19 11h2m-1 -1v2',
 Read:'M12 6Q7 3 2 5V19Q7 17 12 20Q17 17 22 19V5Q17 3 12 6V20',
 Hafazan:'M4 5Q4 3 7 3H20V21H7Q4 21 4 18ZM4 18Q4 15 7 15H20M10 3V11L13 9L16 11V3',
 Check:'M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0ZM5 10v1a7 7 0 0 0 14 0v-1M12 18v4',
 Search:'M17 10a7 7 0 1 1-14 0a7 7 0 1 1 14 0ZM15 15L21 21',
 Bookmarks:'M5 3H19V21L12 16L5 21Z',
 Progress:'M4 20V13M12 20V4M20 20V9',
 Profile:'M16 8a4 4 0 1 1-8 0a4 4 0 1 1 8 0ZM4 21a8 7 0 0 1 16 0',
 Arrow:'M4 12H20M14 6L20 12L14 18',
 Flame:'M12 22C1 22 3 10 7 8Q7 12 10 12Q14 8 12 2C23 10 23 21 12 22Z'
}
const icon = n => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[n]}"/></svg>`
const labels = {Check:'Check',Progress:'Learning Progress'}
function go(p){
 stopRecording()
 stopLearn()
 stopWord()
 document.body.classList.remove('reading')
 if(document.getElementById('audio')) document.getElementById('audio').onended=null
 cancelSpeech()
 page=p
 window.scrollTo(0,0)
 const name=get('name','').trim()
 $('title').textContent=p==='Home'?'Assalamualaikum'+(name?', '+name:''):labels[p]||p
 displayDates()
 $('actions').innerHTML=`<button aria-label="Search Quran" onclick="go('Search')">${icon('Search')}<span>Search Quran</span></button>${p==='Home'||p==='Progress'?'':appearanceControl()}${member?'':'<a class="authLink" href="/login">Sign in</a>'}<button aria-label="Profile" onclick="go('Profile')">${icon('Profile')}</button>`
 $('nav').innerHTML=names.map((n,i)=>`${i===0?'<small>Menu</small>':n==='Bookmarks'?'<small>Personal</small>':''}<button ${n===(names.includes(p)?p:'Home')?'aria-current="page"':''} onclick="go('${n}')">${icon(n)}${n==='Progress'?'<span><span class="progressPrefix">Learning </span>Progress</span>':labels[n]||n}</button>`).join('')
 $('nav').querySelector('[aria-current]').scrollIntoView({block:'nearest',inline:'nearest'})
 $('streak').innerHTML=icon('Flame')+`<div><b>${streak()} day streak</b><br>Daily activity</div>`
 render()
 if(get('profilePhoto','')) displayPhoto()
}
function home(){
 const n=latestPractice()
 const j=journey()
 const setup=get('goal',null)?'':setupGoal(true)
 return `${nextStepCard()}${learningHome()}
 <div class="homeStart"><div>${garden(j,n)}</div>${setup}</div>${todayPanel()}<h3>Quick access</h3>
 <div class="grid quickAccess">${['Search','Bookmarks','Circles'].map(n=>`<button onclick="go('${n}')"><i>${icon(n)}</i>${n==='Search'?'Read Quran':labels[n]||n}${icon('Arrow')}</button>`).join('')}${member?.role==='general'?'':`<button onclick="location.href='/class'"><i>${icon('Profile')}</i>My class${icon('Arrow')}</button>`}</div>
 <div id="dailyQuote">${dailyQuote()}</div>
 ${weekly(j)}<div class="row"><h3>Achievements</h3><button onclick="go('Progress')">Journey map &rarr;</button></div>${awards(j)}<div class="row"><h3>Explore surahs</h3><button onclick="go('Search')">View all ${icon('Arrow')}</button></div>
 <div class="tabs">${['Popular','Short surahs','Recently opened'].map((t,i)=>`<button aria-pressed="${!i}" onclick="tab(this,${i})">${t}</button>`).join('')}</div>
 <div id="surahs">${list(selection(0))}</div>`
}
const dailyVerses = [
 [94,6],[112,1],[93,5],[103,3],[96,1],[108,2],[97,3],[1,5],[102,8],[99,7],
 [93,11],[100,6],[113,1],[95,4],[94,8],[110,3],[106,4],[114,1],[107,3],[1,6],
 [98,5],[101,6],[109,6],[104,1],[105,1],[111,2],[94,5],[93,10],[1,2],[96,19]
]
function dailyQuote(date=new Date()){
 const index=Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000
 const [n,i]=dailyVerses[index%dailyVerses.length]
 const en=get('translation','ms')==='en'
 return `<section class="quoteCard" aria-labelledby="quoteHeading">
   <div class="quoteTop"><h3 id="quoteHeading">${icon('Read')} Quote of the Day</h3>
   <button onclick="jump(${n},${i})">${esc(Q.chapters[n-1].tr)} · ${n}:${i} ${icon('Arrow')}</button></div>
   <blockquote class="arabic" lang="ar">${esc(Q.text[n-1][i-1])}</blockquote>
   ${islamicDivider()}<p lang="${en?'en':'ms'}">${esc((en?E:M).text[n-1][i-1])}</p>
 </section>`
}
function selection(i){
 return [[1,93,94,96,97,99],[112,113,114,108,103,110],get('recent',[])][i].filter(isPracticeSurah).map(n=>Q.chapters[n-1]).filter(Boolean)
}
function tab(button,i){
 for(const b of button.parentElement.children)b.setAttribute('aria-pressed',b===button)
 $('surahs').innerHTML=list(selection(i))||'<p>Open a surah to see it here.</p>'
}
function list(ch){
 return ch.map(s=>`<button class="surah" onclick="read(${s.id})"><i>${s.id}</i><div>${esc(s.tr)}<div class="muted">${esc(s.en)} · ${s.verses} ayat · ${esc(s.type)}</div></div><span lang="ar">${esc(s.ar)}</span></button>`).join('')
}



function read(n){
 if(!isPracticeSurah(n))return go('Search')
 const nextSurah=practiceSurahs().find(s=>s.id>n)
 save('lastSurah',n)
 save('recent',[n,...get('recent',[]).filter(x=>isPracticeSurah(x)&&x!==n)].slice(0,6))
 const today=journey().log[day()]||daily()
 go('Search')
 document.body.classList.add('reading')
 const s=Q.chapters[n-1], verses=Q.text[n-1].slice()
 let opening=''
 if(n!==1){
   const words=verses[0].split(' ')
   const prefix=words.slice(0,4).join(' ')
   if(norm(prefix)===norm(Q.text[0][0])){
     opening=prefix
     verses[0]=words.slice(4).join(' ')
   }
 }
 const marks=new Set(get('marks',[]))
 $('content').innerHTML=`
 <div class="readerBar">
   <button onclick="go('Search')">← Practice surahs</button>
   ${appearanceControl()}
   <select aria-label="Jump to verse" onchange="document.getElementById('ayah-'+this.value)?.scrollIntoView()">
   <option value="">Go to ayah</option>${verses.map((_,i)=>`<option value="${i+1}">${n}:${i+1}</option>`).join('')}</select>
   <div class="modes"><button id="separate" onclick="readingMode(false)">Verse by Verse</button><button id="continuous" onclick="readingMode(true)">Full Surah</button></div>
 </div>
 <div class="reader">
 <div class="surahHead">
   <span lang="ar">${esc(s.ar)}</span>
   <div><h2>${n}. Surah ${esc(s.tr)}</h2>${esc(s.en)} · ${s.verses} ayat · ${esc(s.type)}</div>
   <div class="readerOptions">
   <button onclick="listen(${n},1,true)">▶ Listen</button>
   <select id="translation" aria-label="Translation" onchange="translationMode(this.value)"><option value="ms">Bahasa Melayu</option><option value="en">English</option></select>
   </div>
 </div>
 <audio hidden id="audio" controls></audio>
 <div id="passage" dir="rtl">${mushafPages(n,opening,verses.map((v,index)=>{
   const i=index+1
   return `<section id="ayah-${i}" class="verse"><div class="folioTop" aria-hidden="true"></div><div class="verseActions" dir="ltr">
   ${n}:${i}<button aria-label="Play ayah ${i}" onclick="listen(${n},${i},false)">▷</button>
   <button id="mark-${i}" aria-label="Bookmark ayah ${i}" aria-pressed="${marks.has(n+':'+i)}" onclick="bookmark(${n},${i})">${icon('Bookmarks')}</button>${taskButton(n,i,today)}
   </div><span lang="ar">${arabicWords(v,n,i)}&nbsp;<bdi class="number">${i.toLocaleString('ar-EG')}</bdi><button class="number markNumber" data-verse="${i}" aria-label="Mark ayah ${i} as read" onclick="markReading(this,${n},${i})" ${today.read.includes(n+':'+i)?'disabled':''}>${i.toLocaleString('ar-EG')}</button></span><div class="meaning" dir="ltr"><p lang="ms">${esc(M.text[n-1][index])}</p><p lang="en">${esc(E.text[n-1][index])}</p>${taskButton(n,i,today,'translation')}</div><div class="folioFoot" aria-hidden="true"></div></section>`
 }))}</div>
 <div class="finishReading">${taskButton(n,0,today)}</div><div class="row"><button onclick="window.scrollTo(0,0)">↑ Top</button>${nextSurah?`<button onclick="read(${nextSurah.id})">Next surah →</button>`:''}</div>
 </div>`
 enableWords()
 translationMode(get('translation','ms'))
 readingMode(get('fullSurah',false),true)
 window.scrollTo(0,0)
}

function translationMode(language){
 $('translation').value=language
 $('passage').dataset.language=language
 save('translation',language)
}

function readingMode(full,initial=false){
 stopWord()
 const passage=$('passage')
 const offset=document.querySelector('.readerBar').offsetHeight+10
 const current=!initial && passage.getBoundingClientRect().top<offset &&
   Array.from(passage.querySelectorAll('.verse')).find(el=>el.getBoundingClientRect().bottom>offset)
 passage.classList.toggle('full',full)
 $('translation').hidden=full
 $('continuous').setAttribute('aria-pressed',full)
 $('separate').setAttribute('aria-pressed',!full)
 save('fullSurah',full)
 if(current) current.scrollIntoView()
}

function listen(n,i,continuous){
 stopWord()
 const audio=$('audio')
 audio.hidden=false
 audio.onended=continuous && i<Q.text[n-1].length ? ()=>listen(n,i+1,true) : null
 play(n,i)
}

function displayDates(){
 const date=new Date()
 const box=$('date')
 const locale=document.documentElement?.lang==='ms'?'ms-MY':'en-GB'
 box.textContent=date.toLocaleDateString(locale,{dateStyle:'full'})
 const format=new Intl.DateTimeFormat(locale+'-u-ca-islamic-umalqura',{day:'numeric',month:'long',year:'numeric'})
 if(format.resolvedOptions().calendar==='islamic-umalqura'){
   box.innerHTML+=`<span class="hijri" title="Umm al-Qura calendar · Local dates may differ">${icon('Crescent')}${esc(format.format(date))}</span>`
 }
}
function islamicDivider(){
 return `<div class="illumination" aria-hidden="true"><svg viewBox="0 0 160 26">
 <path d="M1 13H53l6-4 6 4-6 4-6-4 M159 13H107l-6-4-6 4 6 4 6-4"/>
 <path d="M72 5h16v16H72z M80 1.7 91.3 13 80 24.3 68.7 13Z"/>
 <path fill="currentColor" d="M80 9 84 13 80 17 76 13Z"/></svg></div>`
}
function gardenLanterns(){
 return [[126,43,.94],[158,22,.64]].map(([x,y,size])=>`
 <g transform="translate(${x} 0)" stroke="#f7ce86" stroke-width="1.2" fill="none">
 <g class="fanous">
 <path d="M0 0V${y}"/>
 <g transform="translate(0 ${y}) scale(${size})">
 <path fill="#164843" d="M0 0Q-2 5-10 10L-8 30 0 36 8 30 10 10Q2 5 0 0Z"/>
 <path class="lanternLight" fill="#ffe6a4" d="M0 9Q-6 14-5 19L-4 27H4L5 19Q6 14 0 9Z"/>
 <path d="M-12 11H12M-10 30H10M0 36V41"/><circle cy="42" r="1.5" fill="#ffdf99"/>
 </g></g></g>`).join('')
}

function mushafPages(n,opening,verses){
 // Keep a shared mushaf page number when a surah starts mid-page.
 let page=practicePages[n]
 let first=0,html=''
 while(first<verses.length){
   const end=first===0 && pageBreaks[n]?pageBreaks[n]-1:verses.length
   const intro=first===0
     ? (opening?`<div lang="ar" class="opening">${arabicWords(opening,1,1)}</div>`:'')+islamicDivider()
     :''
   html+=`<div class="folio" data-page="${page}">
    <div class="folioTop" aria-hidden="true"></div>
    ${intro}<div class="folioText">${verses.slice(first,end).join(' ')}</div>
    <div class="folioFoot"><span aria-label="Page ${page}">${page.toLocaleString('ar-EG')}</span></div>
   </div>`
   first=end
   page++
 }
 return html
}
