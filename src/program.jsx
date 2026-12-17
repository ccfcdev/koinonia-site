import React, {useEffect, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {createPortal} from 'react-dom';

const days=window.KOINONIA_PROGRAM;
// Match the live program's display type only for its major sessions.
const keySessions=new Set(['Welcome & Connect','The RESET Seminar','Times of Refreshing','Official opening','Altar of Nations','Word Feast I','Word Feast II','Life Impact Conversations','Emmanuel in the City film premiere','Talent Expo','Word & Wonders','Word & Wonders praise and worship','Word Feast III','Holy Communion','Closing remarks and benediction']);
const focuses=['Fellowship, Personal Renewal & Consecration','Biblical Formation, Practical Transformation & Testimony','Communion & Missional Commissioning'];
function readLocation(){
  const requested=new URLSearchParams(location.search).get('view');
  const match=location.hash.match(/^#day-([123])$/);
  return {day:match?Number(match[1])-1:0,view:requested==='simple'||requested==='detailed'?requested:document.body.dataset.view};
}
function writeLocation(value){const url=new URL(location.href);url.searchParams.set('view',value.view);url.hash='day-'+(value.day+1);history.replaceState(null,'',url)}
function Program(){
  const [selection,setSelection]=useState(readLocation);
  const tabRefs=useRef([]);
  const sections=useRef([]);
  const pendingScroll=useRef(/^#day-[123]$/.test(location.hash));
  const current=useRef(selection);
  current.current=selection;
  function scrollToDay(index){
    const nav=document.querySelector('.nav');const tabs=document.querySelector('.prog-days');
    const top=sections.current[index].getBoundingClientRect().top+window.scrollY-(nav?.offsetHeight||80)-(tabs?.offsetHeight||76);
    window.scrollTo({top,behavior:'instant'});
  }
  useEffect(()=>{
    const sync=()=>{pendingScroll.current=true;setSelection(readLocation())};
    window.addEventListener('popstate',sync);window.addEventListener('hashchange',sync);
    return ()=>{window.removeEventListener('popstate',sync);window.removeEventListener('hashchange',sync)};
  },[]);
  useEffect(()=>{
    document.body.dataset.view=selection.view;
    if(pendingScroll.current){pendingScroll.current=false;scrollToDay(selection.day)}
  },[selection]);
  useEffect(()=>{
    let frame;
    function update(){
      const nav=document.querySelector('.nav');const tabs=document.querySelector('.prog-days');
      const boundary=(nav?.offsetHeight||80)+(tabs?.offsetHeight||76)+80;
      let day=0;
      sections.current.forEach((section,index)=>{if(section.getBoundingClientRect().top<=boundary)day=index});
      if(day!==current.current.day){const value={...current.current,day};current.current=value;setSelection(value);writeLocation(value)}
    }
    const onScroll=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(update)};
    window.addEventListener('scroll',onScroll,{passive:true});
    return ()=>{cancelAnimationFrame(frame);window.removeEventListener('scroll',onScroll)};
  },[]);
  function select(next){
    const value={...selection,...next};
    // Preserve the day when switching detail level below the introduction.
    if('day' in next||document.querySelector('.prog-days').getBoundingClientRect().top<=90)pendingScroll.current=true;
    setSelection(value);writeLocation(value);
  }
  function onKey(event,index){
    const next=event.key==='ArrowRight'?(index+1)%3:event.key==='ArrowLeft'?(index+2)%3:event.key==='Home'?0:event.key==='End'?2:null;
    if(next===null)return;event.preventDefault();select({day:next});tabRefs.current[next].focus();
  }
  const detailed=selection.view==='detailed';
  return <>
    {createPortal(<>{['simple','detailed'].map(value=><button key={value} type="button" className={'btn'+(selection.view===value?'':' btn--ghost')} aria-pressed={selection.view===value} onClick={()=>select({view:value})}>{value==='simple'?'Simplified':'Detailed'}</button>)}</>,document.getElementById('program-view-toggle'))}
    <nav className="prog-days" aria-label="Program days"><div className="wrap">
      {days.map((item,index)=><button key={item.day} ref={node=>{tabRefs.current[index]=node}} type="button" id={'day-tab-'+(index+1)} aria-controls={'day-'+(index+1)} aria-current={selection.day===index?'location':undefined} className={selection.day===index?'is-on':''} onClick={()=>select({day:index})} onKeyDown={event=>onKey(event,index)}><b>{'Day '+(index+1)}</b><span>{item.day+' '+(18+index)}</span></button>)}
    </div></nav>
    <div className="prog">{days.map((day,dayIndex)=><section key={day.day} ref={node=>{sections.current[dayIndex]=node}} className="prog__day" id={'day-'+(dayIndex+1)} aria-labelledby={'day-heading-'+(dayIndex+1)}>
      <div className="wrap prog__grid"><header className="prog__head"><p className="prog__n">{'Day '+(dayIndex+1)}</p><h2 id={'day-heading-'+(dayIndex+1)}>{day.day+', '+(18+dayIndex)+' December'}</h2><p className="prog__focus">{focuses[dayIndex]}</p></header>
      <div className="prog__list"><ol className="prog__rows program-enter" key={selection.view}>
        {(detailed?day.details:day.summary).map((row,index)=><li key={row[0]+index} className={'prog__row'+(keySessions.has(row[1])?' prog__row--key':'')}><span className="prog__time">{row[0].split('–').map((time,i)=><React.Fragment key={i}>{i>0&&<span className="prog__to">to</span>}{time}</React.Fragment>)}</span><div className="prog__what"><span className="prog__title">{row[1]}</span>{detailed&&<span className="prog__leader">{row[2]}</span>}</div></li>)}
      </ol>
      {day.panelists&&<div className="program-panel"><h3>Life Impact Conversations panel</h3><p>Co-moderators: Elijah Chewe and Trinity Katsande.</p><ul>{day.panelists.map(name=><li key={name}>{name}</li>)}</ul></div>}
      </div></div>
    </section>)}</div>
  </>;
}
createRoot(document.getElementById('program-app')).render(<Program/>);
