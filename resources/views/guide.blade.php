@php
$guideArea = $area ?? 'learn';
$surveyLinks = [
 'System Usability Scale (SUS)' => env('IQRA_SUS_URL','https://docs.google.com/forms/d/e/1FAIpQLSeX0pPRcIL-b5MYIAspndVphf0jB_-xVi7rHPXGlfYGhyzF0Q/viewform'),
 'Website feedback' => env('IQRA_FEEDBACK_URL',''),
];
@endphp
<button type="button" id="guideOpen">Quick guide</button>
<dialog id="iqraGuide" aria-labelledby="guideTitle">
<form method="dialog"><button aria-label="Dismiss guide" style="float:right">×</button></form>
<h3 id="guideTitle">Quick guide</h3>
<p id="guideStep" aria-live="polite"></p>
<button type="button" id="guideNext">Next</button>
<hr>
@foreach($surveyLinks as $label=>$url)
@if(preg_match('~^https://(docs\.google\.com/forms/|forms\.gle/)~',$url))
<p><a style="color:inherit;text-decoration:underline" href="{{ $url }}" target="_blank" rel="noopener noreferrer">{{ $label }}</a> ↗</p>
@endif
@endforeach
</dialog>
<style>
#iqraGuide{width:min(420px,90vw);padding:25px;border:none;border-radius:22px;background:#fff;color:#163934;text-align:left;white-space:normal}
#iqraGuide::backdrop{background:#091c2ba8}
#iqraGuide p{display:block;margin:18px 0;line-height:1.6}
#iqraGuide hr{border:0;border-top:1px solid #cddbd9;margin-top:20px}
[data-scheme=dark] #iqraGuide{background:#263237;color:white}
#guideOpen{font-size:14px;padding:9px 12px}
</style>
<script>
;(()=>{
 const firstVisit=new URLSearchParams(location.search).get('account')==='1'
 window.addEventListener('load',()=>{
 const area=@json($guideArea)
 const steps={
 learn:['Open Learn to choose a lesson.','Use Check to practise recitation.','Open Progress to see your learning history.'],
 class:['Join a class using your teacher’s code.','Open To do and send your answer.','Check Sent for feedback from your teacher.'],
 teacher:['Create a class and share its code.','Open Materials and tasks to assign work.','Open Learners to print a progress report.'],
 admin:['Select a statistic to filter the list.','Review teacher applications before approving them.','Open Activity to review recent changes.']
 }[area]
 const dialog=document.getElementById('iqraGuide')
 const next=document.getElementById('guideNext')
 let index=0
 function render(){
   document.getElementById('guideStep').textContent=(index+1)+' / '+steps.length+' · '+iqraText(steps[index])
   next.textContent=iqraText(index===steps.length-1?'Done':'Next')
 }
 function openGuide(){index=0;render();dialog.showModal()}
 document.getElementById('guideOpen').onclick=openGuide
 next.onclick=()=>++index===steps.length?dialog.close():render()
 if(area==='learn'&&firstVisit){
   try{if(!sessionStorage.getItem('iqra.intro')){sessionStorage.setItem('iqra.intro','1');openGuide()}}catch{}
 }
 })
})()
</script>
