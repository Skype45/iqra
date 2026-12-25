const deviceDark = window.matchMedia('(prefers-color-scheme: dark)')
let appearance = 'white'
try {
  const saved = localStorage.getItem('appearance')
  if (['white','dark','auto'].includes(saved)) appearance = saved
} catch {}

function applyAppearance(){
  const dark = appearance === 'dark' || (appearance === 'auto' && deviceDark.matches)
  document.querySelector('.skySwitch')?.setAttribute('aria-pressed',dark)
  document.documentElement.dataset.scheme = dark ? 'dark' : 'white'
}

function setAppearance(value){
  appearance = value
  applyAppearance()
  document.querySelectorAll('[data-mode]').forEach(button =>
    button.setAttribute('aria-pressed',button.dataset.mode===value))
  try { localStorage.setItem('appearance',value) } catch {}
}

function appearanceControl(){
  const modes = [
    ['white','White mode','M16 12a4 4 0 1 1-8 0a4 4 0 1 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5'],
    ['dark','Dark mode','M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z'],
    ['auto','Auto · Follow device','M3 4h18v13H3zM12 17v4m-4 0h8']
  ]
  return `<div class="themeSwitch" role="group" aria-label="Display mode">
    ${modes.map(([mode,label,path])=>`<button type="button" data-mode="${mode}" aria-label="${label}" title="${label}" aria-pressed="${appearance===mode}" onclick="setAppearance('${mode}')"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="${path}"/></svg></button>`).join('')}
  </div>`
}

applyAppearance()
deviceDark.addEventListener('change',applyAppearance)
