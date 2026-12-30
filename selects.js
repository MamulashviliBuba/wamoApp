// Older engines can use a top-layer list for pointer input. The real select
// still owns validation, keyboard input, labels, form resets and submission.
;(()=>{
 if(CSS.supports('(appearance:base-select) and selector(select::picker(select))')||!HTMLElement.prototype.showPopover)return
 let active
 function open(field){
  if(active?.field===field)return
  active?.close()
  const menu=document.createElement('div')
  menu.className='wamo-options'
  menu.popover='auto'
  menu.setAttribute('role','listbox')
  menu.setAttribute('aria-label',field.getAttribute('aria-label')||field.labels?.[0]?.firstChild?.textContent||field.name)
  const listeners=new AbortController()
  function close(){
   listeners.abort()
   menu.remove()
   if(active?.field===field)active=null
  }
  active={field,close}
  for(const option of field.options){
   if(option.hidden)continue
   const item=document.createElement('div')
   item.textContent=option.label
   item.setAttribute('role','option')
   item.setAttribute('aria-selected',String(option.selected))
   item.setAttribute('aria-disabled',String(option.matches(':disabled')))
   item.onclick=()=>{
    if(option.matches(':disabled'))return
    const changed=field.selectedIndex!==option.index
    field.selectedIndex=option.index
    close()
    field.focus({preventScroll:true})
    if(changed)for(const type of ['input','change'])field.dispatchEvent(new Event(type,{bubbles:true}))
   }
   menu.append(item)
  }
  function position(){
   if(!field.isConnected)return close()
   const r=field.getBoundingClientRect(),below=innerHeight-r.bottom-10
   const up=below<Math.min(menu.scrollHeight+2,300)&&r.top>below
   Object.assign(menu.style,{left:r.left+'px',width:r.width+'px',maxHeight:Math.max(48,Math.min(300,up?r.top-10:below))+'px',
    top:up?'auto':r.bottom+5+'px',bottom:up?innerHeight-r.top+5+'px':'auto'})
  }
  field.focus({preventScroll:true})
  ;(field.closest('dialog')||document.body).append(menu)
  menu.showPopover()
  position()
  const selected=menu.querySelector('[aria-selected=true]')
  if(selected)menu.scrollTop=selected.offsetTop-(menu.clientHeight-selected.offsetHeight)/2
  menu.ontoggle=()=>{if(!menu.matches(':popover-open'))close()}
  const opts={capture:true,signal:listeners.signal}
  window.addEventListener('resize',position,opts)
  document.addEventListener('scroll',e=>{if(e.target!==menu)position()},opts)
  document.addEventListener('keydown',close,opts)
  document.addEventListener('focusin',e=>{if(e.target!==field)close()},opts)
 }
 function handle(event){
  const field=event.target
  if(!field.matches('select:not([multiple]):not([size]):enabled')||event.button!==0)return
  if(event.type==='click'&&event.detail===0)return
  event.preventDefault()
  if(event.type==='click')open(field)
 }
 for(const type of ['mousedown','click'])document.addEventListener(type,handle,true)
})()
