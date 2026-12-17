(function(){
  const detailed=document.body.dataset.view==='detailed';
  const root=document.getElementById('days');
  for(const day of window.KOINONIA_PROGRAM){
    const section=document.createElement('section'); section.className='day';
    const header=document.createElement('header');
    const h=document.createElement('h2');h.textContent=day.day+' · '+day.date;header.append(h);section.append(header);
    const table=document.createElement('table');
    const caption=document.createElement('caption');caption.className='sr-only';caption.textContent=day.day+' timetable';table.append(caption);
    const body=document.createElement('tbody');
    for(const row of (detailed?day.details:day.summary)){
      const tr=document.createElement('tr');
      for(const value of row){const td=document.createElement('td');td.textContent=value;tr.append(td)}
      body.append(tr);
    }
    table.append(body);section.append(table);
    if(day.panelists){
      const panel=document.createElement('div');panel.className='panel';
      const title=document.createElement('h3');title.textContent='Life Impact Conversations panel';panel.append(title);
      const mod=document.createElement('p');mod.textContent='Co-moderators: Elijah Chewe and Trinity Katsande.';panel.append(mod);
      const ul=document.createElement('ul');for(const name of day.panelists){const li=document.createElement('li');li.textContent=name;ul.append(li)}panel.append(ul);section.append(panel);
    }
    root.append(section);
  }
})();
