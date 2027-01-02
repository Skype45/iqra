const fs=require('fs'),assert=require('node:assert/strict'),vm=require('vm')
const data=['quran_uthmani','translation_ms','translation_en'].map(n=>require('./storage/app/quran/'+n+'.json'))
const store={},elements={}
const context=vm.createContext({
 data,assert,console,appearanceControl:()=>'',setTimeout(){},clearTimeout(){},
 window:{addEventListener(){},scrollTo(){}},document:{body:{classList:{add(){},remove(){}}},
 querySelector:()=>({offsetHeight:60}),
 getElementById(id){return elements[id]??={parentElement:{},addEventListener(){},remove(){},dataset:{},classList:{toggle(){}},setAttribute(){},querySelector(){return {scrollIntoView(){}}}}}},
 localStorage:{getItem:k=>store[k],setItem:(k,v)=>store[k]=v}
})
for(const name of ['words','pages','account','study-goals','memorization-review','daily-progress','guided-lessons','daily-flashcards','quran-quiz','garden-achievements','journey','dashboard','recall','studio','academy','assessment','app-state','quran-reader','page-renderer','speech-practice','recitation-service','microphone-settings','app-startup']){
 vm.runInContext(fs.readFileSync('public/'+name+'.js','utf8').split('Promise.all([fetch(')[0],context)
}
vm.runInContext(`
loadPracticeData(data)
go('Home')
assert.match($('content').innerHTML,/Daily missions/)
assert(!names.includes('Read'))
assert.doesNotMatch($('content').innerHTML,/Scan Quran/)
go('Search')
assert.match($('results').innerHTML,/Practice surahs/)
assert.equal(($('results').innerHTML.match(/class="surah"/g)||[]).length,23)
search('2:255')
assert.match($('results').innerHTML,/No matches/)
save('lastSurah',2)
save('recent',[2,93,92])
assert.equal(latestPractice(),1)
assert.equal(selection(2).length,1)
assert.ok(dailyVerses.every(([n,i])=>isPracticeSurah(n)&&Q.text[n-1][i-1]))
read(2)
assert.equal(page,'Search')
read(1)
assert.ok($('content').innerHTML.includes('read(93)'))
assert.equal(journey().xp,0)
assert.deepEqual(get('days',[]),[])
earn('read',1,1,7)
earn('read',1,1,7)
assert.equal(journey().xp,0)
earn('read',2,1,3)
earn('Check',92,1)
earn('Hafazan',2,1)
assert.equal(journey().xp,0)
assert.equal(journey().log[day()].read.length,7)
earn('read',93,1,3)
earn('translation',1,1)
earn('Check',1,1)
earn('Hafazan',1,1,3)
earn('Hafazan',1,1,3)
assert.equal(journey().xp,75)
assert.equal(done(journey().log[day()]),true)
const j=journey()
j.log.yesterday=j.log[day()]
delete j.log[day()]
save('journeyV1',j)
earn('read',1,1,7)
assert.equal(journey().xp,75)
assert.equal(level(journey()),1)
assert.equal(Object.keys(journey().read).length,10)
const map=surahMap(journey())
const counts=Array.from(map.matchAll(/(\\d+) \\/ (\\d+)<br>/g))
assert.equal(counts.length,23)
assert.equal(counts.reduce((sum,x)=>sum+Number(x[2]),0),164)
assert.equal(counts.reduce((sum,x)=>sum+Number(x[1]),0),10)
go('Progress')
assert.match($('content').innerHTML,/164 ayat/)
assert.equal(wordSource('2:2',4),'')
assert.equal(ayahSource(92,1),'')
assert.equal(Q.text[1],undefined)
assert.equal(learnVerse(2,255),'')
assert.ok(wordSource('112:1',0).endsWith('112_001_001.mp3'))
for(const {id:n} of practiceSurahs()){
 read(n)
 const displayed=Array.from($('content').innerHTML.matchAll(/class="qWord"[^>]*>([^<]*)</g),m=>m[1]).join(' ')
 assert.equal(displayed,Q.text[n-1].join(' '))
 assert.equal(($('content').innerHTML.match(/class="verse"/g)||[]).length,Q.text[n-1].length)
}
save('goal',{target:3,focus:0})
assert.equal(daily().target,3)
assert.equal(missions(daily())[0][1],3)
assert.equal(missions(journey().log[day()])[0][1],10)
$('surah').value=1
$('verse').value=2
scheduleReview(90)
assert.equal(reviewList()[0][1].step,0)
scheduleReview(98)
assert.equal(reviewList()[0][1].step,0)
const plan=get('revisionPlan',{})
assert.deepEqual(Array.from(practiceSurahs(),s=>s.id),[1,...Array.from({length:22},(_,i)=>93+i)])
plan['2:1']={due:day(),score:90}
plan['92:1']={due:day(),score:90}
plan['1:2'].due=day()
save('revisionPlan',plan)
assert.deepEqual(reviewList().map(([key])=>key),['1:2'])
scheduleReview(95)
assert.equal(reviewList()[0][1].step,1)
scheduleReview(65)
assert.equal(reviewList()[0][1].step,0)
// Learn is the pronunciation path; memorisation and meaning activities moved to Hafazan.
assert.doesNotMatch(learnPage(),/Flashcards|Daily quiz|Daily reflection/)
assert.match(learnPage(),/1 · Letters.*2 · Words.*3 · Ayah/s)
assert.match(memoryActivities(),/Flashcards.*Daily quiz.*Daily reflection/s)
assert.equal(practiceSurahs().length,23)
for(const {id} of practiceSurahs()){
 startCards(id)
 assert.equal(deck.queue.length,Q.text[id-1].length)
 assert.ok($('games').innerHTML.includes(ayahSource(id,1)))
}
startCards(92)
assert.equal(deck.n,114)
startCards(108)
rateCard(false)
rateCard(true)
rateCard(true)
repeatCards()
assert.deepEqual(deck.queue,[1])
assert.equal(learnVerse(1,1),Q.text[0][0])
assert.equal(learnVerse(93,1).split(' ').length,1)
startCards()
const cards=deck.refs
assert.equal(cards.length,5)
rateCard(false)
startCards()
assert.equal(deck.seen,1)
for(let round=0;round<5;round++){
 showGame()
 assert.equal(puzzle.n,cards[round][0])
 assert.equal(puzzle.i,cards[round][1])
 assert.equal(puzzle.v,learnVerse(...cards[round]))
 const review=quizFeedback(false,'other answer',puzzle)
 assert.match(review,/Keep going!/)
 assert.ok(review.includes(esc(puzzle.answer)))
 assert.ok(review.includes('other answer'))
 if(round===2){
   const unused=puzzle.options.slice()
   for(const word of puzzle.v.split(' ')){
     const index=unused.indexOf(word)
     assert(index>=0)
     unused[index]=null
     answerGame(index,{})
   }
 }else answerGame(puzzle.options.indexOf(puzzle.answer))
 assert.match($('games').innerHTML,/MashaAllah!/)
 assert.ok($('games').innerHTML.includes(esc(puzzle.answer)))
}
assert.equal(quizState().answers.filter(Boolean).length,5)
assert.equal(quizState().cards[0],false)
assert.equal(get('cardRatings',{})[day()]['108:1'],false)
const completed=quizState()
save('quiz',{date:'2025-01-01',answers:[true],cards:[false]})
saveQuiz(completed)
assert.equal(get('quizHistory',{})['2025-01-01'].answers[0],true)
save('quiz',{...completed,answers:[true,false,true,false,true]})
showGame()
assert.ok($('games').innerHTML.includes('startCards(0,[1,3])'))
save('quiz',completed)
assert.equal(get('collection',[]).length,1)
for(const {id} of practiceSurahs()){
 beginLesson(id)
 for(const t of lesson.tasks){
   assert.equal(t.choices.length,3)
   assert(t.choices.includes(t.answer))
   checkLesson(t.choices.findIndex(x=>x!==t.answer))
   drawLesson()
   checkLesson(t.choices.indexOf(t.answer))
   advanceLesson()
 }
 assert.equal(trailScores()[id],0)
 beginLesson(id)
 for(const t of lesson.tasks){
   checkLesson(t.choices.indexOf(t.answer))
   advanceLesson()
 }
 assert.equal(trailScores()[id],3)
}
showTrail()
assert($('games').innerHTML.includes('69 / 69'))
Object.assign($('audio'),{pause(){},load(){},removeAttribute(){},play(){return Promise.resolve()}})
$('recBar').style={}
$('surah').value='1'
$('verse').value='1'
go('Hafazan')
assert.doesNotMatch($('content').innerHTML,/recTabs|recTest|id="mic"|id="keyboard"/)
assert.equal($('reference').hidden,false)
revealAyah(false)
assert.equal($('reference').hidden,true)
$('repeats').value='3'
playMemory()
$('audio').onended()
assert.equal($('round').textContent,'2 / 3')
$('audio').onended()
$('audio').onended()
assert.equal($('round').textContent,'✓')
markMemorized()
assert.ok(get('revisionPlan',{})['1:1'].memorized)
assert.ok($('memorized').disabled)
assert.doesNotMatch(reviewPanel(),/NaN|80%/)
window.isSecureContext=true
globalThis.navigator={}
$('scope').options=[{}]
$('testType').value='ayah'
go('Check')
assert.doesNotMatch($('content').innerHTML,/recTabs|Meaning|Memorize|listenTools|recallTab/)
assert.match($('content').innerHTML,/Start recitation/)
$('surah').value='1'
$('verse').value='1'
$('recBar').style={}
$('recBar').children=[{classList:{contains:()=>false}}]
$('reference').textContent=$('heard').value=Q.text[0][0]
evaluateText()
assert.match($('results').innerHTML,/100%/)
assert.doesNotMatch($('results').innerHTML,/Your transcript/)
assert.match($('results').innerHTML,/Continue to Ayah 2/)
assert.ok($('recCount').textContent.startsWith('1 / 7'))
assert.equal(($('results').innerHTML.match(/<br>correct/g)||[]).length,4)
$('recBar').children[0].classList.contains=()=>true
evaluateText()
assert.ok($('results').innerHTML.includes('already counted'))
$('heard').value=$('reference').textContent.split(' ')[0]
evaluateText()
assert.ok($('results').innerHTML.includes('Try again'))
assert.ok(Object.values(get('scores',[]).at(-1).errors).some(e=>e.type==='missed'))
assert.ok(!$('results').innerHTML.includes('Continue to Ayah'))
assert.ok($('recCount').textContent.startsWith('1 / 7'))
// Service-checked recitation: server word statuses, tentative labels, saved model version.
{
 const reference=$('reference').textContent,heard=$('heard').value
 $('reference').textContent=Q.text[0][1]
 $('heard').value='الحمد لله رب العالمين'
 evaluateText(false)
 assert.match($('results').innerHTML,/All words matched/)
 assert.match($('results').innerHTML,/--score:100%/)
 assert.doesNotMatch($('results').innerHTML,/Word match compares/)
 $('heard').value='الحمد لله رب العالمون'
 evaluateText(false)
 assert.match($('results').innerHTML,/How to reach 100%/)
 assert.doesNotMatch($('results').innerHTML,/--score:100%/)
 $('reference').textContent=reference
 $('heard').value=heard
}
assert.equal(serviceMode(),false)
serviceAyat=new Set(['001001'])
micNotice()
assert.match($('micPrivacy').textContent,/browser's speech recognition/)
const row=(position,expected,heard,status)=>({position,expected,heard,status,start_ms:100,end_ms:400})
const serviceResult={ayah_id:'001001',model_version:'iqra-speech-test',models:{asr:'test-asr'},
 transcript:{text:'بسم الله الرحيم'},word_summary:{expected_words:4,match:3},
 word_alignment:[row(1,'بِسْمِ','بسم','match'),row(2,'ٱللَّهِ','لله','match'),row(3,'ٱلرَّحْمَٰنِ','','possible_omission'),row(4,'ٱلرَّحِيمِ','لرحيم','match')],
 findings:[{position:3,word:'ٱلرَّحْمَٰنِ',type:'possible_omission',start_ms:null,end_ms:null}],
 audio_quality:{status:'ok'},acoustic_distance:{references:[{name:'Al-Hussary',distance:3.5}]},
 warnings:[{code:'low_snr'},{code:'asr_unvalidated'}]}
assert.deepEqual(serviceWords(serviceResult.word_alignment).map(w=>w.kind),[0,0,3,0])
showServiceResult({...serviceResult,word_summary:{expected_words:3,match:3},
 word_alignment:[...serviceResult.word_alignment.filter(w=>w.status==='match'),row(null,null,'رب','possible_addition')]},false)
assert.match($('results').innerHTML,/--score:75%/)
assert.match($('results').innerHTML,/An extra word was detected/)
showServiceResult(serviceResult,true)
const serviceScore=get('scores',[]).at(-1)
assert.equal(serviceScore.score,75)
assert.equal(serviceScore.source,'service')
assert.equal(serviceScore.model_version,'iqra-speech-test')
assert.equal(serviceScore.ayah_id,'001001')
assert.deepEqual(Object.values(serviceScore.errors),[{type:'missed',expected:'ٱلرَّحْمَٰنِ'}])
assert.match($('results').innerHTML,/Possibly missed/)
assert.doesNotMatch($('results').innerHTML,/Word match compares your recitation|Padanan perkataan membandingkan/)
assert.match($('results').innerHTML,/Recording analysis .experimental./)
assert.match($('results').innerHTML,/Background noise is high/)
assert.match($('results').innerHTML,/Not calibrated and not a pronunciation score/)
assert.doesNotMatch($('results').innerHTML,/<br>wrong/)
assert.throws(()=>showServiceResult({...serviceResult,transcript:{text:''}},true),/No Arabic speech/)
// Flagged words link to drills of letters learners often confuse.
assert.match($('results').innerHTML,/Letters to practise/)
assert.match($('results').innerHTML,/practiseLetter\\(5\\)/)
assert.deepEqual(lettersToPractise(['ٱلرَّحْمَٰنِ','أَعُوذُ']),[5,28,17,8])
assert.deepEqual(lettersToPractise(['بِسْمِ']),[11])
assert.equal(letterLinks(['مِن']),'')
// Scan: needs the service, offers every ambiguous candidate, and a chosen ayah becomes an ordinary ayah test.
const pageBeforeScan=page
page='Check'
$('testType').value='scan'
serviceAvailable=false
assert.equal(scanUnavailable(),true)
assert.match($('micStatus').textContent,/Scan needs the IQRA speech service/)
window.MediaRecorder=function(){}
globalThis.navigator={mediaDevices:{getUserMedia(){}}}
serviceAvailable=true
assert.equal(serviceMode(),true)
assert.equal(scanUnavailable(),false)
const scanCandidate=(surah,ayah)=>({ayah_id:String(surah).padStart(3,'0')+String(ayah).padStart(3,'0'),surah,ayah,text:Q.text[surah-1][ayah-1],assessable:false})
const scanResult={status:'ambiguous',reason:'repeated_text',candidates:[scanCandidate(109,3),scanCandidate(109,5)],
 transcript:{text:norm(Q.text[108][2])}}
const choices=scanChoices(scanResult)
assert.equal((choices.match(/chooseScan\\(/g)||[]).length,2)
assert.match(choices,/chooseScan\\('109003'\\)/)
assert.match(choices,/will not choose for you/)
lastScan={pcm:'',persist:true,result:scanResult}
document.createElement=()=>({})
$('micStatus').replaceChildren=(...parts)=>$('micStatus').parts=parts
chooseScan('999999')
assert.equal($('testType').value,'scan')
$('recBar').children=Array.from({length:6},()=>({classList:{contains:()=>false}}))
chooseScan('109005')
assert.equal($('testType').value,'ayah')
assert.equal(+$('surah').value,109)
assert.equal(+$('verse').value,5)
assert.equal($('micStatus').parts[0].textContent,'Identified ayah')
assert.equal($('micStatus').parts[1].translate,false)
assert.match($('micStatus').parts[1].textContent,/ · 5$/)
serviceAvailable=false
delete window.MediaRecorder
page=pageBeforeScan
serviceAyat=null
const beforeFull=journey().xp
$('surah').value='112'
practiceResult(sequenceReport(112,learnVerse(112,1)))
assert.equal(journey().xp,beforeFull+15)
const full=sequenceReport(112,[1,2,3,4].map(i=>learnVerse(112,i)).join(' '))
practiceResult(full)
practiceResult(full)
assert.equal(journey().xp,beforeFull+60)
assert.ok($('challenge').textContent.includes('60 XP'))
assert.equal(alphabet.length,29)
assert.equal(hints.length,29)
assert.equal(Object.values(levels).flat().length,23)
for(const n of Object.values(levels).flat()){
 const lines=Q.text[n-1].map((_,k)=>learnVerse(n,k+1))
 assert.equal(sequenceReport(n,lines.join(' ')).sequence,100)
}
assert.ok(sequenceReport(112,[2,1,4].map(i=>learnVerse(112,i)).join(' ')).misplaced.length===2)
go('Learn')
for(let i=0;i<29;i++){
 showFoundation(0,i)
 for(const mark of ['',...marks]){
   const sample=exampleFor(alphabet[i],mark)
   if(sample)assert.ok(practiceKey(sample.ref))
 }

}
showFoundation(3,17)
assert.match($('lessonBody').innerHTML,/Ready to say it/)
assert.equal(spokenNames.length,29)
// Experimental letter check: harakat choice, availability from coverage, tentative result wording.
assert.match($('lessonBody').innerHTML,/recordSound\\(17,/)
assert.match($('lessonBody').innerHTML,/Dammah/)
assert.equal(drillPrompt(17,0),'عَ')
assert.equal(drillPrompt(0,1),'إِ')
assert.equal(letterCheckAvailable(),false)
window.MediaRecorder=function(){}
serviceAvailable=true
serviceDetectors=[{id:'letter_check',status:'experimental'}]
assert.equal(letterCheckAvailable(),true)
serviceDetectors=[{id:'letter_check',status:'unsupported'}]
assert.equal(letterCheckAvailable(),false)
assert.ok(!checkedLetters.includes('ض') && !checkedLetters.includes('ب') && checkedLetters.includes('ث'))
const confused=letterResult({status:'possible_confusion',competitor:'ء',model_version:'iqra-test+letter-peak-v1'},17,0)
assert.match(confused,/Possibly heard as/)
assert.match(confused,/showFoundation\\(3,28,0\\)/)
assert.match(confused,/Practise this letter in an ayah/)
assert.doesNotMatch(confused,/%|score/i)
assert.match(letterResult({status:'clear',competitor:'ء',model_version:''},17,0),/does not confirm correct makhraj/)
assert.match(letterResult({status:'unsupported',competitor:null,model_version:''},14,0),/cannot check this letter yet/)
const withTha=ayatWithLetter('ث')
assert.ok(withTha.length>0 && withTha.every(([n,i])=>learnVerse(n,i).includes('ث')))
assert.ok(ayatWithLetter('ء').every(([n,i])=>/[ءأإؤئ]/.test(learnVerse(n,i))))
serviceAyat=new Set(['001007'])
assert.deepEqual(ayatWithLetter('غ')[0],[1,7])
serviceAyat=null
console.log('Journey, lessons, daily quiz, goals, review and recitation tests passed')
`,context)
// Every articulation guide needs a Malay translation.
const malay=new Set(fs.readFileSync('public/language.js','utf8').split(/\r?\n/).map(line=>line.split('|')[0]))
for(const text of vm.runInContext('[...hints,...regions.flatMap(r=>[r[1],r[3]])]',context))assert.ok(malay.has(text),'No Malay translation: '+text)
// Letter check request: saved locally with the server's tentative status, never a score.
vm.runInContext(`
;(async()=>{
 const sent=[]
 servicePost=async(url,data)=>{sent.push([url,data]);return {status:'possible_confusion',competitor:'س',model_version:'t'}}
 encodeClip=async()=>'AAAA'
 showFoundation(3,3,0)
 captureBlob={}
 $('letterResult').replaceChildren=()=>{}
 $('letterResult').isConnected=true
 await checkLetter({},3,0)
 assert.deepEqual(sent,[['/speech/letter',{pcm:'AAAA',letter:3,harakah:'fathah'}]])
 assert.deepEqual(get('letterChecks',[]).at(-1),{date:day(),letter:3,vowel:0,status:'possible_confusion',competitor:'س'})
 assert.match($('letterResult').innerHTML,/Possibly heard as/)
 assert.match($('soundStatus').textContent,/uncalibrated/)
 servicePost=async()=>{throw Error('The letter model is unavailable.')}
 await checkLetter({},3,0)
 assert.equal($('soundStatus').textContent,'The letter model is unavailable.')
 console.log('Letter check tests passed')
 // Learn path: letters to practise come from letter checks and words flagged in Check.
 const focus=practiceLetters()
 assert.equal(focus[0][0],3)
 assert.deepEqual(focus[0][1],{confusions:1,competitor:'س',words:0})
 assert.ok(focus.some(([i,r])=>i===5&&r.words>=1))
 assert.match(letterFocus(),/Possible confusion with/)
 assert.match(letterFocus(),/showWords\\(3\\)/)
 assert.equal(focusLetter(),3)
 const words=wordsWithLetter('ث')
 assert.ok(words.length>0&&words.every(w=>w.word.includes('ث')&&w.src))
 assert.equal(new Set(words.map(w=>norm(w.word))).size,words.length)
 assert.equal(markLetter('ثُمَّ','ث'),'<mark>ث</mark>ُمَّ')
 go('Learn')
 showWords(3)
 assert.match($('games').innerHTML,/in Quran words/)
 assert.match($('games').innerHTML,/Words are not checked automatically/)
 assert.match($('games').innerHTML,/checkAyahWithLetter\\(/)
 assert.doesNotMatch($('games').innerHTML,/%|score/i)
 checkFocusAyah()
 assert.equal(page,'Check')
 assert.ok(learnVerse(+$('surah').value,+$('verse').value).includes('ث'))
 go('Hafazan')
 assert.match($('content').innerHTML,/Memorise and understand/)
 assert.match($('content').innerHTML,/startCards\\(\\)/)
 console.log('Learn path tests passed')
 // Home shows one next step, in order of what helps recitation most.
 for(const key of ['scores','letterChecks','foundation','revisionPlan'])save(key,key==='foundation'||key==='revisionPlan'?{}:[])
 save('goal',{target:10,focus:0})
 const check=(ayah,errors={},date=day())=>save('scores',[...get('scores',[]),{date,mode:'Check',type:'ayah',surah:1,ayah,errors,score:50}])
 const wrong={2:{type:'wrong',expected:ayahWords(1,2)[1]}},before='2020-01-01'
 assert.equal(nextStep().run,'studyLetter(0)')
 assert.equal(nextStep().title,'Start with this letter')
 save('foundation',{index:0,done:{'0-0-0-0':before}})
 assert.equal(nextStep().run,'studyLetter(1)')
 save('foundation',{index:3,done:{'0-1-0-0':day(),'1-2-0-0':day(),'0-3-0-0':day()}})
 assert.equal(nextStep().run,'checkAyahWithLetter(1,1)','three lessons, then an ayah')
 check(1)
 assert.equal(nextStep().run,'studyLetter(4)','back to letters after a check')
 save('revisionPlan',{'1:1':{step:0,memorized:true,due:before}})
 assert.equal(nextStep().kind,'review')
 save('letterChecks',[{date:before,letter:5,vowel:1,status:'possible_confusion',competitor:'ه'}])
 assert.equal(nextStep().run,'practiseLetter(5,1)')
 check(2,wrong,before)
 assert.equal(nextStep().run,'practiseWord(1,2,1)')
 save('goal',{target:10,focus:1})
 assert.equal(nextStep().kind,'review','memorising goal')
 save('goal',{target:10,focus:0})
 go('Home')
 assert.equal($('content').innerHTML.match(/class="nextStep"/g).length,1)
 assert.ok($('content').innerHTML.indexOf('nextStep')<$('content').innerHTML.indexOf('class="garden'))
 practiseWord(1,2,1)
 assert.equal(page,'Learn')
 assert.ok($('games').innerHTML.includes('checkAyahWithLetter(1,2)')&&$('games').innerHTML.includes(wordSource('1:2',1)),'the flagged word is open')
 pickedWord=null
 check(2,wrong);assert.equal(flaggedWord().i,2)
 check(2,wrong);assert.equal(flaggedWord(),undefined,'waits after two checks today')
 save('scores',[]);check(2,wrong,before);check(2)
 assert.equal(flaggedWord(),undefined,'a clean check clears it')
 // Every practice word can be studied, and everything finished still gives a step.
 for(const {id:n} of practiceSurahs())for(let i=1;i<=Q.text[n-1].length;i++)assert.ok(ayahWords(n,i).every(w=>wordLetter(w)>=0),n+':'+i)
 save('letterChecks',[]);save('revisionPlan',{})
 save('foundation',{done:Object.fromEntries([...alphabet].map((_,k)=>['0-'+k+'-0-0',before]))})
 assert.equal(nextLetter(),undefined)
 assert.equal(nextStep().kind,'ayah')
 save('scores',practiceSurahs().flatMap(s=>Q.text[s.id-1].map((_,i)=>({date:before,mode:'Check',surah:s.id,ayah:i+1,errors:{}}))))
 assert.equal(nextStep().run,'nextRecall()')
 console.log('Next step tests passed')
})()
`,context)
