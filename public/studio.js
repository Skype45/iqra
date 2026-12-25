function openSearch(){
 $('content').innerHTML=`
 <div class="discover">
   <small>23 surahs &nbsp; · &nbsp; 164 ayat</small>
   <h2>Explore the Quran</h2>
   <label class="query">${icon('Search')}<input id="query" type="search" dir="auto" aria-label="Search the Quran" placeholder="Surah, keyword or verse (93:5)" oninput="search(this.value)"></label>
   <div class="suggestions">Try ${['Sabar','Mercy','الرحمن','93:5'].map(word=>`<button onclick="findTerm('${word}')">${word}</button>`).join('')}</div>
 </div>
 <div id="results"></div>`
 search('')
}
function findTerm(term){
 $('query').value=term
 search(term)
}
const simplify=s=>s.toLowerCase().replace(/[^a-z]/g,'').replace(/([aeiou])\1+/g,'$1')
function search(value,limit=12){
 const term=value.trim().toLowerCase()
 if(!term){
   $('results').innerHTML=`<h3>Explore by topic</h3><div class="topics">
   ${[['Sabar','Patience'],['Syukur','Gratitude'],['Doa','Prayer'],['Rahmat','Mercy']].map(([ms,en],i)=>`<button onclick="findTerm('${ms}')"><i>${icon(['Progress','Bookmarks','Read','Hafazan'][i])}</i><span>${en}<span class="muted">${ms}</span></span>${icon('Arrow')}</button>`).join('')}</div>
   <h3>Practice surahs</h3><div id="surahs">${list(practiceSurahs())}</div>`
   return
 }
 const ref=term.match(/^(\d+)\s*:\s*(\d+)$/)
 const arabic=norm(term),latin=simplify(term)
 const chapters=ref?[]:practiceSurahs().filter(s=>String(s.id)===term ||
   (arabic && norm(s.ar).includes(arabic)) ||
   (latin && [s.tr,s.en].some(name=>simplify(name).includes(latin))))
 const matches=[]
 practiceSurahs().forEach(({id})=>Q.text[id-1].forEach((text,i)=>{
   const n=id-1
   const ms=M.text[n][i],en=E.text[n][i]
   const english=en.toLowerCase().includes(term)
   if(ref ? +ref[1]===n+1 && +ref[2]===i+1 :
      (arabic && norm(text).includes(arabic)) || ms.toLowerCase().includes(term) || english){
     matches.push([n,i,english?en:ms])
   }
 }))
 $('results').innerHTML=(chapters.length?`<h3>Surahs · ${chapters.length}</h3><div id="surahs">${list(chapters)}</div>`:'')+
 (matches.length?`<h3>Ayat · ${matches.length}</h3>`:'')+
 matches.slice(0,limit).map(([n,i,meaning])=>`<button class="hit" onclick="jump(${n+1},${i+1})">
 <strong>${esc(Q.chapters[n].tr)} · ${n+1}:${i+1} →</strong>
 <span class="arabic" lang="ar">${esc(Q.text[n][i])}</span>${esc(meaning)}</button>`).join('')+
 (matches.length>limit?`<button onclick="search($('query').value,${limit+12})">Show more</button>`:'') ||
 '<article>No matches. Try a surah name or a reference such as 93:5.</article>'
}
function reciterPicker(id){
 const selected=get('reciter','Husary_Muallim_128kbps')
 const choices=[['Husary_Muallim_128kbps','Al-Husary'],['Alafasy_128kbps','Alafasy']]
 return `<label>${id==='practiceReciter'?'Change reciter':'Reciter'}<select id="${id}" onchange="changeReciter(this.value)">
 ${choices.map(([key,name])=>`<option value="${key}" ${key===selected?'selected':''}>${name}</option>`).join('')}
 </select></label>`
}
function changeReciter(value){
 save('reciter',value)
 const audio=$('audio')
 if(!audio?.hasAttribute('src'))return
 const playing=!audio.paused
 audio.pause()
 audio.src=ayahSource(+$('surah').value,+$('verse').value)
 if(playing)startAudio(audio)
}
function updateGoal(){
 const d=journey().log[day()]||daily(),recall=page==='Hafazan'
 $('challenge').textContent=recall?challengeText(d):d.Check.filter(practiceKey).length?'Completed today · '+d.Check.filter(practiceKey).length+' ayat checked':'Check one ayah today to complete this mission.'
 const n=+$('surah').value
 const credited=d[page].filter(key=>key.startsWith(n+':')&&practiceKey(key)).length
 $('challenge').textContent+=' · '+credited*practiceXP[page]+' XP from this surah today'
 $('goalMeter').innerHTML=meter(d[page].filter(practiceKey).length,recall?3:1)
}
function revealAyah(show){
 $('reference').hidden=!show
 $('covered').hidden=show
 $('reveal').textContent=show?'Hide ayah':'Reveal ayah'
}
function playReference(){
 cancelSpeech()
 $('audio').hidden=false
 play(+$('surah').value,+$('verse').value)
}
function moveAyah(delta){
 $('verse').selectedIndex+=delta
 choose(false)
}
function choose(reset=true){
 cancelSpeech()
 if(page==='Check')$('micStatus').textContent=''
 const n=+$('surah').value, verses=Q.text[n-1]
 if(reset)$('verse').innerHTML=verses.map((_,i)=>`<option>${i+1}</option>`).join('')
 const i=+$('verse').value
 $('reference').textContent=learnVerse(n,i)
 if(page==='Hafazan'){
   const audio=$('audio')
   audio.pause()
   audio.onended=null
   audio.removeAttribute('src')
   audio.load()
   audio.hidden=true
   $('prev').disabled=i===1
   $('next').disabled=i===verses.length
 }
 prepareRecall(n,i)
}

function openProfile(){
 const j=journey()
 const color=get('theme','#176b59')
 const palette={Emerald:'#176b59',Ocean:'#236282',Indigo:'#55469b',Rose:'#a33c62',Amber:'#925a18'}
 $('content').innerHTML=`
 <section class="identity">
   <button id="monogram" aria-label="Change profile picture" onclick="$('photoFile').click()"></button>
   <div class="idText"><small>Level ${level(j)} &nbsp; · &nbsp; ${j.xp} XP</small>
   <h2 id="displayName"></h2>
   ${meter(j.xp%250,250)}${250-j.xp%250} XP to level ${level(j)+1}</div>
 </section>
 <div class="profileStats">
 ${[['Flame',streak(),'Day streak','Progress'],['Read',Object.keys(j.read).filter(practiceKey).length,'Ayat read','Progress'],['Bookmarks',get('marks',[]).filter(practiceKey).length,'Bookmarks','Bookmarks']].map(([symbol,count,label,target])=>`<button onclick="go('${target}')"><i>${icon(symbol)}</i><span><b>${count}</b>${label}</span>${icon('Arrow')}</button>`).join('')}
 </div>
 <div class="settings">
 <article>
 <h3>${icon('Profile')} Personal details</h3>
 <input hidden id="photoFile" type="file" accept="image/jpeg,image/png,image/webp" onchange="changePhoto(this)">
 <div class="photoTools">
 <button id="pickPhoto" onclick="$('photoFile').click()">Upload photo</button>
 <button id="removePhoto" onclick="removePhoto()">Remove photo</button>
 </div>
 <div class="photoHint">JPG, PNG or WebP · Up to 5 MB · Cropped to centre</div>
 <label>Display name<input id="profileName" autocomplete="nickname" placeholder="Your name" value="${esc(get('name',''))}" oninput="updateIdentity(this.value)"></label>
 <label>Website language<span data-ui-language></span></label>
 <fieldset><legend>Display mode</legend>${appearanceControl()}</fieldset>
 <fieldset><legend>Accent colour</legend>
 <div class="palette">${Object.entries(palette).map(([title,hex])=>`<button title="${title}" aria-label="${title}" style="background:${hex}" data-color="${hex}" onclick="chooseAccent(this.dataset.color)"></button>`).join('')}
 <input id="customAccent" aria-label="Custom accent colour" title="Custom colour" type="color" value="${esc(color)}" oninput="chooseAccent(this.value)"></div>
 </fieldset>
 </article>
 <article>
 <h3>${icon('Read')} Reading preferences</h3>
 ${reciterPicker('profileReciter')}
 <label>Reading mode<select id="profileMode" onchange="save('fullSurah',this.value==='full')"><option value="verse">Verse by Verse</option><option value="full">Full Surah</option></select></label>
 <label>Verse translation<select id="profileLanguage" onchange="save('translation',this.value)"><option value="ms">Bahasa Melayu</option><option value="en">English</option></select></label>
 </article></div>
 <p class="saveNote">✓ Changes save automatically ${member?'to your account':'in this browser'}.</p>
 <article class="credits"><details><summary>Quran sources &amp; translation credits</summary>${[Q,M,E].map(d=>`<p>${esc(d.meta.credit)}</p>`).join('')}</details></article>`
 $('profileMode').value=get('fullSurah',false)?'full':'verse'
 $('profileLanguage').value=get('translation','ms')
 updateIdentity($('profileName').value,false)
 chooseAccent(color,false)
}
function chooseAccent(color,persist=true){
 if(persist) save('theme',color)
 document.body.style.setProperty('--accent',color)
 $('customAccent').value=color
 document.querySelectorAll('.palette [data-color]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.color===color))
}
function updateIdentity(value,persist=true){
 const name=value.trim()
 if(persist) save('name',name)
 $('displayName').setAttribute('translate',name?'no':'yes')
 $('displayName').textContent=name||'Quran reader'
 $('monogram').textContent=name.split(/\s+/).slice(0,2).map(part=>Array.from(part)[0]).join('').toUpperCase()
 if(!name) $('monogram').innerHTML=icon('Profile')
 displayPhoto()
}
function displayPhoto(){
 const src=get('profilePhoto','')
 const hasPhoto=typeof src==='string' && src.startsWith('data:image/jpeg;base64,')
 const header=document.querySelector('#actions [aria-label="Profile"]')
 if(header) header.innerHTML=icon('Profile')
 for(const target of [header,$('monogram')]){
   if(!target || !hasPhoto) continue
   const image=new Image()
   image.src=src
   image.alt=''
   target.replaceChildren(image)
 }
 if($('pickPhoto')){
   $('pickPhoto').textContent=hasPhoto?'Change photo':'Upload photo'
   $('removePhoto').hidden=!hasPhoto
 }
}
async function changePhoto(input){
 const file=input.files[0]
 input.value=''
 if(!file)return
 if(!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size>5*1024*1024)
   return notify('Choose a JPG, PNG or WebP up to 5 MB.')
 let bitmap
 try{
   bitmap=await createImageBitmap(file)
   if(!input.isConnected)return
   const size=Math.min(bitmap.width,bitmap.height)
   const canvas=document.createElement('canvas')
   canvas.width=canvas.height=320
   const ctx=canvas.getContext('2d')
   ctx.fillStyle='#fff2d4'
   ctx.fillRect(0,0,320,320)
   ctx.drawImage(bitmap,(bitmap.width-size)/2,(bitmap.height-size)/2,size,size,0,0,320,320)
   save('profilePhoto',canvas.toDataURL('image/jpeg',0.87))
   displayPhoto()
   notify('Profile photo saved')
 }catch{
   notify('Could not save photo. Check the file and browser storage.')
 }finally{bitmap?.close()}
}
function removePhoto(){
 save('profilePhoto',null)
 updateIdentity($('profileName').value,false)
 notify('Profile photo removed')
}

function openBookmarks(){
 $('content').innerHTML=`
 <div class="discover library">
   <small>My collection</small>
   <h2 id="savedCount"></h2>
   <label class="query">${icon('Search')}<input id="savedQuery" type="search" dir="auto" aria-label="Search bookmarks" placeholder="Search by surah, ayah or meaning" oninput="showBookmarks()"></label>
 </div>
 <div class="savedBar"><strong id="matchCount" role="status"></strong>
 <select id="savedOrder" aria-label="Sort bookmarks" onchange="showBookmarks()">
 <option value="new">Newest first</option><option value="old">Oldest first</option><option value="surah">Surah order</option>
 </select></div>
 <div id="undoMark" hidden></div>
 <div id="savedList"></div>`
 showBookmarks()
}

function showBookmarks(){
 const marks=get('marks',[]).filter(practiceKey)
 const query=$('savedQuery').value.trim().toLowerCase()
 const arabic=norm(query),latin=simplify(query)
 const en=get('translation','ms')==='en'
 const items=marks.map(key=>key.split(':').map(Number)).filter(([n,i])=>{
   const s=Q.chapters[n-1]
   if(/^\d+:\d+$/.test(query)) return n+':'+i===query
   return !query || (n+':'+i).includes(query) ||
     (latin && simplify(s.tr).includes(latin)) ||
     (arabic && norm(s.ar+' '+Q.text[n-1][i-1]).includes(arabic)) ||
     [s.en,M.text[n-1][i-1],E.text[n-1][i-1]].some(t=>t.toLowerCase().includes(query))
 })
 if($('savedOrder').value==='new')items.reverse()
 if($('savedOrder').value==='surah')items.sort(([a,b],[c,d])=>a-c||b-d)
 const count=new Set(marks.map(key=>key.split(':')[0])).size
 $('savedCount').textContent=marks.length+(marks.length===1?' saved ayah':' saved ayat')
 $('matchCount').textContent=query?items.length+' results':count+(count===1?' surah':' surahs')
 $('savedList').innerHTML=items.map(([n,i])=>`
 <article class="savedCard">
 <div class="savedTop"><i>${icon('Bookmarks')}</i><div><strong>${esc(Q.chapters[n-1].tr)}</strong><div class="muted">${esc(Q.chapters[n-1].en)} · ${n}:${i}</div></div>
 <button class="removeMark" aria-label="Remove bookmark ${n}:${i}" onclick="removeMark(${n},${i})">Remove</button></div>
 <div class="arabic" lang="ar">${esc(Q.text[n-1][i-1])}</div>
 <p lang="${en?'en':'ms'}">${esc((en?E:M).text[n-1][i-1])}</p>
 <button class="openMark" onclick="jump(${n},${i})">Read ayah ${icon('Arrow')}</button>
 </article>`).join('') || (marks.length?
 '<article>No matching bookmarks. <button onclick="openBookmarks()">Clear search</button></article>':
 `<article class="emptyMarks">${icon('Bookmarks')}<h3>Save an ayah for later</h3><p>Tap the bookmark icon in Verse by Verse mode to keep an ayah here.</p><button onclick="go('Search')">Browse surahs ${icon('Arrow')}</button></article>`)
}

function removeMark(n,i){
 const key=n+':'+i
 const index=get('marks',[]).indexOf(key)
 if(index<0)return
 bookmark(n,i)
 const bar=$('undoMark')
 bar.hidden=false
 bar.innerHTML=`Bookmark ${key} removed <button>Undo</button>`
 bar.querySelector('button').onclick=()=>{
   const marks=get('marks',[])
   if(!marks.includes(key))marks.splice(index,0,key)
   save('marks',marks)
   bar.hidden=true
   showBookmarks()
 }
 showBookmarks()
}
