(function(){
  const requestedView=new URLSearchParams(location.search).get('view');
  let detailed=requestedView?requestedView==='detailed':document.body.dataset.view==='detailed';
  const root=document.getElementById('days');
  const tabs=document.getElementById('day-tabs');
  const focuses=['Fellowship, Personal Renewal & Consecration','Biblical Formation, Practical Transformation & Testimony','Communion & Missional Commissioning'];
  function render(){
  root.replaceChildren();tabs.replaceChildren();
  for(const [index,day] of window.KOINONIA_PROGRAM.entries()){
    const link=document.createElement('a');link.href='#day-'+(index+1);
    const label=document.createElement('b');label.textContent='Day '+(index+1);const date=document.createElement('span');date.textContent=day.day+' '+(18+index);link.append(label,date);tabs.append(link);
    const section=document.createElement('section');section.className='prog__day';section.id='day-'+(index+1);section.setAttribute('aria-labelledby',section.id+'-h');
    const grid=document.createElement('div');grid.className='wrap prog__grid';section.append(grid);
    const header=document.createElement('header');header.className='prog__head';
    const n=document.createElement('p');n.className='prog__n';n.textContent='Day '+(index+1);
    const h=document.createElement('h2');h.id=section.id+'-h';h.textContent=day.day+', '+(18+index)+' December';
    const focus=document.createElement('p');focus.className='prog__focus';focus.textContent=focuses[index];header.append(n,h,focus);grid.append(header);
    const list=document.createElement('div');list.className='prog__list';grid.append(list);
    const rows=document.createElement('ol');rows.className='prog__rows';list.append(rows);
    for(const row of (detailed?day.details:day.summary)){
      const li=document.createElement('li');li.className='prog__row';
      if(/RESET|Word Feast|Refreshing|Conversations|Communion|Talent Expo|premiere/.test(row[1]))li.classList.add('prog__row--key');
      const time=document.createElement('span');time.className='prog__time';
      const times=row[0].split('–');
      times.forEach((value,i)=>{if(i){const to=document.createElement('span');to.className='prog__to';to.textContent='to';time.append(to)}const t=document.createElement('span');t.textContent=value;time.append(t)});
      const what=document.createElement('div');what.className='prog__what';const title=document.createElement('span');title.className='prog__title';title.textContent=row[1];what.append(title);
      if(detailed){const leader=document.createElement('span');leader.className='prog__leader';leader.textContent=row[2];what.append(leader)}
      li.append(time,what);rows.append(li);
    }
    if(day.panelists){
      const panel=document.createElement('div');panel.className='program-panel';
      const title=document.createElement('h3');title.textContent='Life Impact Conversations panel';
      const mod=document.createElement('p');mod.textContent='Co-moderators: Elijah Chewe and Trinity Katsande.';panel.append(title,mod);
      const ul=document.createElement('ul');for(const name of day.panelists){const li=document.createElement('li');li.textContent=name;ul.append(li)}panel.append(ul);list.append(panel);
    }
    root.append(section);
  }
  }
  function updateDay(){const hash=location.hash||'#day-1';tabs.querySelectorAll('a').forEach(link=>{link.classList.toggle('is-on',link.hash===hash);if(link.hash===hash)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current')})}
  function setView(value, updateUrl=true){
    detailed=value==='detailed';document.body.dataset.view=detailed?'detailed':'simple';
    document.querySelectorAll('[data-program-view]').forEach(button=>{const selected=button.dataset.programView===value;button.setAttribute('aria-pressed',String(selected));button.classList.toggle('btn--ghost',!selected)});
    if(updateUrl){const url=new URL(location.href);url.searchParams.set('view',value);history.replaceState(null,'',url)}
    render();updateDay();
  }
  document.querySelectorAll('[data-program-view]').forEach(button=>button.addEventListener('click',()=>setView(button.dataset.programView)));
  window.addEventListener('hashchange',updateDay);
  setView(detailed?'detailed':'simple',false);
})();
