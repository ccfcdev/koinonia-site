import React, {useEffect, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {createPortal} from 'react-dom';

const days=window.KOINONIA_PROGRAM;
const focuses=['Fellowship, Personal Renewal & Consecration','Biblical Formation, Practical Transformation & Testimony','Communion & Missional Commissioning'];
function readLocation(){
  const requested=new URLSearchParams(location.search).get('view');
  const match=location.hash.match(/^#day-([123])$/);
  return {day:match?Number(match[1])-1:0,view:requested==='simple'||requested==='detailed'?requested:document.body.dataset.view};
}
function Program(){
  const [selection,setSelection]=useState(readLocation);
  const tabRefs=useRef([]);
  useEffect(()=>{
    const sync=()=>setSelection(readLocation());
    window.addEventListener('popstate',sync);window.addEventListener('hashchange',sync);
    return ()=>{window.removeEventListener('popstate',sync);window.removeEventListener('hashchange',sync)};
  },[]);
  useEffect(()=>{document.body.dataset.view=selection.view},[selection.view]);
  function select(next){
    const value={...selection,...next};setSelection(value);
    const url=new URL(location.href);url.searchParams.set('view',value.view);url.hash='day-'+(value.day+1);
    history.replaceState(null,'',url);
  }
  function onKey(event,index){
    const next=event.key==='ArrowRight'?(index+1)%3:event.key==='ArrowLeft'?(index+2)%3:event.key==='Home'?0:event.key==='End'?2:null;
    if(next===null)return;event.preventDefault();select({day:next});tabRefs.current[next].focus();
  }
  const day=days[selection.day];const detailed=selection.view==='detailed';
  return <>
    {createPortal(<>{['simple','detailed'].map(value=><button key={value} type="button" className={'btn'+(selection.view===value?'':' btn--ghost')} aria-pressed={selection.view===value} onClick={()=>select({view:value})}>{value==='simple'?'Simplified':'Detailed'}</button>)}</>,document.getElementById('program-view-toggle'))}
    <nav className="prog-days" aria-label="Program days"><div className="wrap" role="tablist" aria-label="Conference day">
      {days.map((item,index)=><button key={item.day} ref={node=>{tabRefs.current[index]=node}} type="button" role="tab" id={'day-tab-'+(index+1)} aria-controls={'day-'+(index+1)} aria-selected={selection.day===index} tabIndex={selection.day===index?0:-1} className={selection.day===index?'is-on':''} onClick={()=>select({day:index})} onKeyDown={event=>onKey(event,index)}><b>Day {index+1}</b><span>{item.day} {18+index}</span></button>)}
    </div></nav>
    <div className="prog"><section key={day.day} className="prog__day program-enter" id={'day-'+(selection.day+1)} role="tabpanel" aria-labelledby={'day-tab-'+(selection.day+1)} tabIndex={0}>
      <div className="wrap prog__grid"><header className="prog__head"><p className="prog__n">Day {selection.day+1}</p><h2>{day.day}, {18+selection.day} December</h2><p className="prog__focus">{focuses[selection.day]}</p></header>
      <div className="prog__list"><ol className="prog__rows" key={selection.view}>
        {(detailed?day.details:day.summary).map((row,index)=><li key={row[0]+index} className={'prog__row'+(/RESET|Word Feast|Refreshing|Conversations|Communion|Talent Expo|premiere/.test(row[1])?' prog__row--key':'')}><span className="prog__time">{row[0].split('–').map((time,i)=><React.Fragment key={i}>{i>0&&<span className="prog__to">to</span>}{time}</React.Fragment>)}</span><div className="prog__what"><span className="prog__title">{row[1]}</span>{detailed&&<span className="prog__leader">{row[2]}</span>}</div></li>)}
      </ol>
      {day.panelists&&<div className="program-panel"><h3>Life Impact Conversations panel</h3><p>Co-moderators: Elijah Chewe and Trinity Katsande.</p><ul>{day.panelists.map(name=><li key={name}>{name}</li>)}</ul></div>}
      </div></div>
    </section></div>
  </>;
}
createRoot(document.getElementById('program-app')).render(<Program/>);
