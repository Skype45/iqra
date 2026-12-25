const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)')

function reflectScroll(){
 const height=document.documentElement.scrollHeight-innerHeight
 $('scrollLine').style.transform='scaleX('+(height>0?Math.min(1,Math.max(0,scrollY/height)):0)+')'
 $('toTop').hidden=scrollY<innerHeight
}
window.addEventListener('scroll',reflectScroll,{passive:true})
window.addEventListener('resize',reflectScroll)
new ResizeObserver(reflectScroll).observe(document.body)

document.addEventListener('pointerdown',event=>{
 if(reducedMotion.matches || event.button!==0) return
 const button=event.target.closest('button:enabled')
 if(!button || button.closest('.reading')) return
 const bounds=button.getBoundingClientRect()
 const ripple=document.createElement('span')
 ripple.className='tapWave'
 ripple.style.left=event.clientX-bounds.left+'px'
 ripple.style.top=event.clientY-bounds.top+'px'
 button.append(ripple)
 setTimeout(()=>ripple.remove(),500)
})

const reveal=new IntersectionObserver(entries=>{
 for(const entry of entries){
   if(!entry.isIntersecting) continue
   reveal.unobserve(entry.target)
   if(!reducedMotion.matches) entry.target.classList.add('arrive')
 }
})
function watchPanels(){
 reveal.disconnect()
 if(document.body.classList.contains('reading')) return
 const panels=document.querySelectorAll('#content > :is(.garden,.grid,.week,.badges,.juzMap,.identity,.profileStats,.settings,.discover,.studio,.goal,#dailyQuote,#surahs,article)')
 panels.forEach(panel=>reveal.observe(panel))
}
new MutationObserver(watchPanels).observe($('content'),{childList:true})
watchPanels()
