(function(){
  const detailed=document.body.dataset.view==='detailed';
  const root=document.getElementById('days');
  const tabs=document.getElementById('day-tabs');
  const buttons=[], panels=[];
  const requested=Number(location.hash.replace('#day-',''));
  let active=requested>=1&&requested<=3?requested-1:0;
  function selectDay(index, focus=false){
    active=index;
    buttons.forEach((button,i)=>{button.setAttribute('aria-selected',String(i===index));button.tabIndex=i===index?0:-1;panels[i].hidden=i!==index});
    if(focus) buttons[index].focus();
    history.replaceState(null,'','#day-'+(index+1));
    document.querySelectorAll('.program-views a').forEach(link=>{link.hash='day-'+(index+1)});
  }
  for(const [index,day] of window.KOINONIA_PROGRAM.entries()){
    const button=document.createElement('button');button.type='button';button.id='day-tab-'+(index+1);button.setAttribute('role','tab');button.setAttribute('aria-controls','day-panel-'+(index+1));
    const label=document.createElement('b');label.textContent='Day '+(index+1);const date=document.createElement('span');date.textContent=day.day+' · '+(18+index)+' Dec';button.append(label,date);tabs.append(button);buttons.push(button);
    button.addEventListener('click',()=>selectDay(index));
    button.addEventListener('keydown',event=>{let next;if(event.key==='ArrowRight')next=(index+1)%3;else if(event.key==='ArrowLeft')next=(index+2)%3;else if(event.key==='Home')next=0;else if(event.key==='End')next=2;else return;event.preventDefault();selectDay(next,true)});

    const section=document.createElement('section'); section.className='day';section.id='day-panel-'+(index+1);section.setAttribute('role','tabpanel');section.setAttribute('aria-labelledby',button.id);panels.push(section);
    const header=document.createElement('header');
    const h=document.createElement('h2');h.textContent=day.day+' · '+day.date;header.append(h);section.append(header);
    const table=document.createElement('table');
    const caption=document.createElement('caption');caption.className='sr-only';caption.textContent=day.day+' timetable';table.append(caption);
    const head=document.createElement('thead');
    const headings=document.createElement('tr');
    for(const label of (detailed?['Time','Session','Led by']:['Time','Session'])){const th=document.createElement('th');th.scope='col';th.textContent=label;headings.append(th)}
    head.append(headings);table.append(head);
    const body=document.createElement('tbody');
    for(const row of (detailed?day.details:day.summary)){
      const tr=document.createElement('tr');
      for(const value of row){const td=document.createElement('td');td.textContent=value;tr.append(td)}
      body.append(tr);
    }
    table.append(body);section.append(table);
    if(day.panelists){
      const panel=document.createElement('div');panel.className='program-panel';
      const title=document.createElement('h3');title.textContent='Life Impact Conversations panel';panel.append(title);
      const mod=document.createElement('p');mod.textContent='Co-moderators: Elijah Chewe and Trinity Katsande.';panel.append(mod);
      const ul=document.createElement('ul');for(const name of day.panelists){const li=document.createElement('li');li.textContent=name;ul.append(li)}panel.append(ul);section.append(panel);
    }
    root.append(section);
  }
  selectDay(active);
})();
