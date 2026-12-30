// Build the same practice catalogue as the browser, including its opening-verse rules.
const fs=require('node:fs'),vm=require('node:vm')
const context=vm.createContext({
 window:{addEventListener(){}},paths:{},getData(){},saveData(){},
 data:require('../storage/app/quran/quran_uthmani.json')
})
for(const file of ['study-goals','memorization-review','daily-progress','guided-lessons','daily-flashcards','academy','assessment','app-state','app-startup']){
 const source=fs.readFileSync(__dirname+'/../public/'+file+'.js','utf8')
 vm.runInContext(source.split('Promise.all([fetch(')[0],context)
}
process.stdout.write(vm.runInContext(`
 Q=data
 JSON.stringify({letters:[...alphabet],letterNames,hints,regions,vowels,marks,levels,
 cards:practiceSurahs().flatMap(s=>Q.text[s.id-1].map((_,k)=>[s.id,k+1,learnVerse(s.id,k+1).split(' ').length]))})
`,context))
