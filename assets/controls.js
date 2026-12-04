'use strict';

/* Luz-Design kit/ui.js: anchored .drop and vertical .wheel interaction patterns.
   The atlas keeps native field values and renders the popup in the top layer. */
const workflowControls=(()=>{
 const controls=new WeakMap();
 const controlAnchor=new WeakMap();
 let active;
 const optionsOf=menu=>[...menu.querySelectorAll('[role=option]:not(:disabled)')];
 const arrow='<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#icon-down"></use></svg>';
 const check='<svg class="ui-icon drop-check" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#icon-check"></use></svg>';

 function position({button,menu}){
  const rect=button.getBoundingClientRect(), inset=8, gap=4;
  const view=window.visualViewport, viewTop=view?.offsetTop||0;
  const owner=button.closest('main')?.getBoundingClientRect();
  const top=Math.max(viewTop,owner?.top||0), bottom=Math.min(viewTop+(view?.height||innerHeight),owner?.bottom||innerHeight);
  const below=bottom-rect.bottom-inset-gap, above=rect.top-top-inset-gap;
  // Measure at intrinsic width before clamping its position. Otherwise the browser's
  // shrink-to-fit width changes at the right edge after left has been calculated.
  menu.style.maxHeight='none';
  menu.style.minWidth=Math.min(Math.max(rect.width,112),innerWidth-inset*2)+'px';
  menu.style.width='max-content';
  menu.style.width=Math.min(menu.offsetWidth,innerWidth-inset*2)+'px';
  const preferBelow=below>=Math.min(menu.scrollHeight,248)||below>=above;
  menu.style.maxHeight=Math.max(32,Math.min(248,preferBelow?below:above))+'px';
  menu.style.left=Math.max(inset,Math.min(rect.left,innerWidth-menu.offsetWidth-inset))+'px';
  menu.style.top=(preferBelow?rect.bottom+4:rect.top-menu.offsetHeight-4)+'px';
  controlAnchor.set(button,{top:rect.top,left:rect.left});
 }
 function close(restore=false){
  if(!active)return;
  const {button,menu}=active;
  active=undefined;
  if(typeof menu.hidePopover==='function'&&menu.matches(':popover-open'))menu.hidePopover();
  menu.hidden=true;
  button.setAttribute('aria-expanded','false');
  if(restore&&button.isConnected)button.focus({preventScroll:true});
 }
 function show(control,hover){
  close();
  active=control;active.hover=hover;active.hoverClicked=false;
  const {button,menu}=active;
  menu.style.fontSize=getComputedStyle(button).fontSize;
  button.setAttribute('aria-expanded','true');
  menu.hidden=false;
  if(typeof menu.showPopover==='function')menu.showPopover();
  position(control);
  const selected=menu.querySelector('[aria-selected=true]');
  for(const option of optionsOf(menu))option.dataset.active=String(option===selected);
  if(selected)menu.scrollTop=Math.max(0,selected.offsetTop-(menu.clientHeight-selected.offsetHeight)/2);
 }
 function hoverGap(control,event){
  const a=control.button.getBoundingClientRect(),b=control.menu.getBoundingClientRect();
  const near=Math.min(a.bottom,b.bottom),far=Math.max(a.top,b.top);
  return far>=near&&far-near<=12&&event.clientY>=near&&event.clientY<=far&&
   event.clientX>=Math.max(a.left,b.left)&&event.clientX<=Math.min(a.right,b.right);
 }
 document.addEventListener('pointerdown',event=>{if(active&&!active.root.contains(event.target))close();},true);
 document.addEventListener('focusin',event=>{if(active&&!active.root.contains(event.target))close();});
 document.addEventListener('pointermove',event=>{
  if(active?.hover&&event.pointerType==='mouse'&&!active.root.contains(event.target)&&!hoverGap(active,event))close();
 },{passive:true});
 document.documentElement.addEventListener('pointerleave',()=>{if(active?.hover)close();});
 document.addEventListener('keydown',event=>{
  if(active&&event.key==='Escape'){event.preventDefault();event.stopPropagation();close(true);}
 },true);
 document.addEventListener('scroll',event=>{
  if(!active||active.menu.contains(event.target))return;
  const last=controlAnchor.get(active.button),rect=active.button.getBoundingClientRect();
  // Focus can queue a scroll event before a keyboard-opened menu is painted.
  // Dismiss only if the anchor actually moved after positioning the popup.
  if(!last||Math.abs(last.top-rect.top)>.5||Math.abs(last.left-rect.left)>.5)close();
 },{capture:true,passive:true});
 window.addEventListener('resize',()=>{if(active)position(active);syncNavigation();});
 window.visualViewport?.addEventListener('resize',()=>{if(active)position(active);});

 function refreshSelect(control){
  const {select,button,menu}=control;
  const available=[...select.options];
  const key=JSON.stringify([select.value,select.disabled,available.map(option=>[option.value,option.text,option.disabled])]);
  if(key===control.key)return;
  if(active===control)close();
  control.key=key;
  button.disabled=select.disabled;
  button.querySelector('span').textContent=select.selectedOptions[0]?.text||'请选择';
  menu.replaceChildren(...available.map(option=>{
   const row=document.createElement('button');
   row.type='button';row.className='drop-option';row.tabIndex=-1;row.disabled=option.disabled;
   row.setAttribute('role','option');row.setAttribute('aria-selected',option.selected);
   const highlight=()=>{
    for(const option of optionsOf(menu))option.dataset.active=String(option===row);
   };
   row.addEventListener('pointerenter',highlight);
   row.addEventListener('focus',highlight);
   const text=document.createElement('span');text.textContent=option.text;
   row.append(text);row.insertAdjacentHTML('beforeend',check);
   row.onclick=()=>{
    const changed=select.value!==option.value;
    select.value=option.value;close(true);
    refreshSelect(control);
    if(changed)select.dispatchEvent(new Event('change',{bubbles:true}));
   };
   return row;
  }));
 }
 function mountSelect(select){
  const root=document.createElement('div');root.className='atlas-select';
  const button=document.createElement('button');button.type='button';button.className='drop-trigger';
  button.id=select.id+'-trigger';
  button.setAttribute('aria-label',select.labels[0]?.textContent||select.getAttribute('aria-label')||'选择');
  button.setAttribute('aria-haspopup','listbox');button.setAttribute('aria-expanded','false');
  button.innerHTML='<span></span>'+arrow;
  button.querySelector('span').id=button.id+'-value';
  button.setAttribute('aria-describedby',button.id+'-value');
  const menu=document.createElement('div');menu.id=select.id+'-list';menu.className='drop-menu';
  menu.setAttribute('role','listbox');menu.setAttribute('aria-label',button.getAttribute('aria-label'));menu.hidden=true;
  if(typeof menu.showPopover==='function')menu.setAttribute('popover','manual');
  button.setAttribute('aria-controls',menu.id);
  select.before(root);root.append(select,button,menu);select.hidden=true;
  const control={root,select,button,menu};
  controls.set(select,control);
  button.addEventListener('pointerenter',event=>{
   if(event.pointerType==='mouse'&&!button.disabled&&active!==control)show(control,true);
  });
  button.onclick=()=>{
   if(active!==control){show(control,false);return;}
   if(active.hover&&!active.hoverClicked){active.hoverClicked=true;return;}
   close(true);
  };
  button.onkeydown=event=>{
   if(!['ArrowDown','ArrowUp','Home','End','Enter',' '].includes(event.key))return;
   event.preventDefault();
   if(active!==control)show(control,false);
   active.hover=false;
   const options=optionsOf(menu);
   const next=event.key==='Home'?options[0]:event.key==='End'?options.at(-1):
    options.find(item=>item.getAttribute('aria-selected')==='true')||options[0];
   next?.focus();
  };
  menu.onkeydown=event=>{
   const options=optionsOf(menu),index=options.indexOf(event.target);
   if(index<0)return;
   const i={ArrowDown:Math.min(index+1,options.length-1),ArrowUp:Math.max(index-1,0),Home:0,End:options.length-1}[event.key];
   if(i===undefined)return;
   event.preventDefault();options[i].focus();
  };
  refreshSelect(control);
  return control;
 }
 function syncNavigation(){
  for(const rail of document.querySelectorAll('.rail,.tabs[role=tablist],.atlas-tabs')){
   const selected=rail.querySelector(':scope > button[aria-selected=true]');
   if(!selected||!rail.getClientRects().length){delete rail.dataset.selection;continue;}
   rail.dataset.selection='';
   rail.style.setProperty('--selection-x',selected.offsetLeft+'px');
   rail.style.setProperty('--selection-y',selected.offsetTop+'px');
   rail.style.setProperty('--selection-width',selected.offsetWidth+'px');
   rail.style.setProperty('--selection-height',selected.offsetHeight+'px');
  }
 }
 function sync(root=document){
  if(active&&(!active.root.isConnected||active.root.closest('[hidden]')))close();
  for(const select of root.querySelectorAll('select')){
   refreshSelect(controls.get(select)||mountSelect(select));
  }
  syncNavigation();
 }
 const focusControl=element=>controls.get(element)?.button||element;

 function mountWheel(container,input,values){
  const scroller=container.querySelector('.wheel-options');
  const items=[...scroller.querySelectorAll('[data-wheel]')];
  const itemHeight=44;
  let followingPointer=false;
  const moveToValue=()=>{
   followingPointer=false;
   const numeric=Number(input.value);
   const nearest=values.reduce((best,value,index)=>Math.abs(numeric-value)<Math.abs(numeric-values[best])?index:best,0);
   scroller.scrollTop=nearest*itemHeight;
   items.forEach((item,index)=>item.classList.toggle('wheel-current',index===nearest));
  };
  const updateFromScroll=()=>{
   const index=Math.max(0,Math.min(values.length-1,Math.round(scroller.scrollTop/itemHeight)));
   input.value=values[index];
   items.forEach((item,i)=>item.classList.toggle('wheel-current',i===index));
  };
  for(const event of ['wheel','pointerdown','touchstart']){
   scroller.addEventListener(event,()=>{followingPointer=true;},{passive:true});
  }
  scroller.onscroll=()=>{if(followingPointer)updateFromScroll();};
  scroller.onclick=event=>{
   const item=event.target.closest('[data-wheel]');
   if(!item)return;
   input.value=item.dataset.wheel;moveToValue();
  };
  input.addEventListener('input',moveToValue);
  input.addEventListener('keydown',event=>{
   const step={ArrowUp:1,ArrowDown:-1}[event.key];
   if(step===undefined)return;
   event.preventDefault();
   input.value=Math.min(Number(input.max),Math.max(Number(input.min),Number(input.value)+step));moveToValue();
  });
  requestAnimationFrame(moveToValue);
  return ()=>{
   if(!followingPointer)return;
   updateFromScroll();
   moveToValue();
  };
 }
 return {sync,close,focusControl,mountWheel};
})();
