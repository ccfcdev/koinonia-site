import React, {forwardRef,useEffect,useImperativeHandle,useLayoutEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {flushSync} from 'react-dom';

const types = 'image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm';
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const ease = 'cubic-bezier(.2,.8,.2,1)';

function animate(element,keyframes,options={}) {
  if (!element || reducedMotion()) return;
  return element.animate(keyframes,{duration:220,easing:ease,...options});
}

function MediaIcon({camera=false}) {
  return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">{camera
    ? <><path d="M3 6h4l1.5-2h7L17 6h4a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13" r="4"/></>
    : <><rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="9" cy="9" r="2"/><path d="m4 17 4-4 3 3 5-6 5 6"/></>}</svg>;
}

function SessionPicker({sessions,value,onChange,busy,open,setOpen}) {
  const trigger = useRef(null), selected = useRef(null);
  const current = sessions.find(session=>session.from===value);
  function choose(session) {
    onChange(session.from);
    setOpen(false);
    trigger.current?.focus({preventScroll:true});
  }
  useLayoutEffect(()=>{
    if(open) selected.current?.focus({preventScroll:true});
  },[open]);
  return <div className="ld-choice">
    <label htmlFor="ld-choice">When was this?</label>
    <select id="ld-choice" value={value} onChange={e=>onChange(e.target.value)} data-native="" hidden aria-hidden="true" tabIndex={-1}>
      {sessions.map(s=><option key={s.from} value={s.from}>{s.name}</option>)}
    </select>
    <button ref={trigger} type="button" id="ld-choice-btn" className="ld-session-trigger" disabled={busy}
      aria-haspopup="listbox" aria-expanded={open} aria-controls="ld-choice-btn-list" onClick={()=>setOpen(!open)}>
      <span><strong>{current?.name}</strong>{current?.to&&<small>{current.from} – {current.to}</small>}</span><span aria-hidden="true">⌄</span>
    </button>
    {open&&<div className="ld-picker-layer">
      <button type="button" aria-label="Close programme picker" className="ld-picker-scrim" onClick={()=>setOpen(false)}/>
      <div className="ld-picker-sheet" role="listbox" id="ld-choice-btn-list" aria-label="When was this?" onKeyDown={event=>{
        const items=[...event.currentTarget.querySelectorAll('[role=option]')];
        const index=items.indexOf(document.activeElement);
        if(event.key==='ArrowDown'||event.key==='ArrowUp'){
          event.preventDefault();items[(index+(event.key==='ArrowDown'?1:-1)+items.length)%items.length]?.focus();
        }
        if(event.key==='Home'||event.key==='End'){
          event.preventDefault();items[event.key==='Home'?0:items.length-1]?.focus();
        }
        if(event.key==='Escape'){event.preventDefault();event.stopPropagation();setOpen(false);trigger.current?.focus();}
      }}>
        <header><b>When was this?</b><button type="button" aria-label="Close programme picker" onClick={()=>{setOpen(false);trigger.current?.focus();}}>Done</button></header>
        <div className="ld-picker-options">
          {sessions.map(s=><button key={s.from} type="button" role="option" aria-selected={s.from===value} ref={s.from===value?selected:null} onClick={()=>choose(s)}>
            <span>{s.name}{s.to&&<small>{s.from} – {s.to}</small>}</span>{s.from===value&&<span aria-hidden="true">✓</span>}
          </button>)}
        </div>
      </div>
    </div>}
  </div>;
}

const Composer = forwardRef(function Composer({dialog,day,sessions,onCamera,onPost,onSuccess,defaultSession,guidance},ref) {
  const [media,setMedia]=useState(null), [caption,setCaption]=useState(''), [session,setSession]=useState('other');
  const [mode,setMode]=useState('choose'), [busy,setBusy]=useState(false), [message,setMessage]=useState('');
  const [picker,setPicker]=useState(false), [discard,setDiscard]=useState(false);
  const mediaRef=useRef(null), busyRef=useRef(false), messageRef=useRef(''), fieldRef=useRef(null), libraryRef=useRef(null);
  const opener=useRef(null),closing=useRef(false);
  function feedback(text) { messageRef.current=text;setMessage(text); }
  function releaseMedia() {
    if(mediaRef.current) URL.revokeObjectURL(mediaRef.current.url);
    mediaRef.current=null;
    setMedia(null);
  }
  function reset() {
    releaseMedia();setCaption('');setMode('choose');setDiscard(false);setPicker(false);
    feedback(guidance());
  }
  function chooseMedia(file) {
    if(!file) return false;
    if(!file.size||file.size>25*1024*1024||!types.split(',').includes(file.type)){
      feedback('Choose a JPG, PNG, WebP, MP4, MOV or WebM up to 25 MB.');
      return false;
    }
    releaseMedia();
    const next={file,url:URL.createObjectURL(file),video:file.type.startsWith('video/')};
    mediaRef.current=next;setMedia(next);setMode('media');feedback(guidance());
    return true;
  }
  function pickGallery() {
    if(!libraryRef.current) return;
    libraryRef.current.value='';libraryRef.current.click();
  }
  function dismiss(){
    if(closing.current)return;
    closing.current=true;
    const motion=animate(dialog,[{opacity:1,transform:'none'},{opacity:0,transform:'translateY(12px)'}],{duration:155});
    if(!motion){closing.current=false;dialog.close();return;}
    motion.finished.catch(()=>{}).finally(()=>{closing.current=false;if(dialog.open)dialog.close();});
  }
  function close() {
    if(busyRef.current||closing.current) return;
    if(picker){setPicker(false);return;}
    if(mediaRef.current||caption.trim()){setDiscard(true);return;}
    dismiss();
  }
  useEffect(()=>{
    const closed=()=>{reset();opener.current?.focus({preventScroll:true});};
    dialog.addEventListener('close',closed);
    return ()=>dialog.removeEventListener('close',closed);
  },[]);
  useEffect(()=>{
    const cancel=e=>{e.preventDefault();close();};
    dialog.addEventListener('cancel',cancel);
    return ()=>dialog.removeEventListener('cancel',cancel);
  },[caption,picker]);
  useLayoutEffect(()=>{
    dialog.toggleAttribute('data-media',!!media);
    dialog.dataset.composerMode=mode;
    if(media) animate(dialog.querySelector('.ld-media-preview'),[{opacity:.4,transform:'scale(.985)'},{opacity:1,transform:'none'}],{duration:200});
  },[media,mode]);
  useImperativeHandle(ref,()=>({
    open(source){
      if(dialog.open)return;
      opener.current=document.activeElement;
      setSession(defaultSession());setMode(source==='text'?'text':'choose');feedback(guidance());
      dialog.showModal();
      if(source==='camera')onCamera();
      else if(source==='gallery')pickGallery();
      else if(source==='text')requestAnimationFrame(()=>fieldRef.current?.focus());
    },
    chooseMedia,
    getMessage:()=>messageRef.current
  }));
  async function share(event){
    event.preventDefault();
    if(busyRef.current||(!caption.trim()&&!mediaRef.current))return;
    busyRef.current=true;setBusy(true);feedback('Posting…');
    try{
      await onPost(caption.trim(),mediaRef.current?.file,session);
      dialog.close();onSuccess();
    }catch(error){feedback(error.message||'Could not post. Try again.');}
    finally{busyRef.current=false;setBusy(false);}
  }
  const ready=!!media||!!caption.trim();
  const mediaFailed=()=>{if(mediaRef.current===media){releaseMedia();setMode('choose');feedback('This device cannot preview the selected file. Try another format.');}};
  return <form onSubmit={share}>
    <header className="ld-compose-header"><button type="button" className="ld-close" aria-label="Close composer" disabled={busy} onClick={close}>×</button><div><strong id="ld-title">Add a Day {day} story</strong><small>Koinonia 26</small></div><span className="ld-header-spacer"/></header>
    <fieldset id="ld-file" disabled={busy}>
      <legend className="sr">Choose story media</legend>
      <div className="ld-sources" hidden={!!media||mode==='text'}>
        <button type="button" id="ld-camera" onClick={onCamera}><MediaIcon camera/>Camera</button>
        <button type="button" id="ld-gallery" onClick={pickGallery}><MediaIcon/>Gallery</button>
        <button type="button" className="ld-write" onClick={()=>{setMode('text');requestAnimationFrame(()=>fieldRef.current?.focus());}}><span aria-hidden="true">Aa</span>Text</button>
      </div>
      <input ref={libraryRef} hidden type="file" id="ld-library" accept={types} onChange={e=>chooseMedia(e.target.files[0])}/>
      <input hidden type="file" id="ld-still" accept="image/*" capture="environment"/>
      <input hidden type="file" id="ld-clip" accept="video/*" capture="environment"/>
      <div className="ld-media-preview" hidden={!media}>
        <div id="ld-preview">{media&&(media.video?<video key={media.url} src={media.url} onError={mediaFailed} controls playsInline preload="metadata"/>:<img key={media.url} src={media.url} alt="Story preview" onError={mediaFailed}/>)}</div>
        <button hidden={!media} type="button" id="ld-clear" aria-label="Remove media" onClick={()=>{releaseMedia();setMode('choose');feedback(guidance());}}>×</button>
      </div>
      {mode==='text'&&<button type="button" className="ld-attach" onClick={()=>setMode('choose')}>Add media</button>}
    </fieldset>
    <SessionPicker sessions={sessions} value={session} onChange={setSession} busy={busy} open={picker} setOpen={setPicker}/>
    <div className="ld-message">
      <textarea ref={fieldRef} aria-label={media?'Story caption':'Story text'} rows={media?1:3} maxLength={300} disabled={busy} value={caption} onChange={e=>setCaption(e.target.value)} placeholder={media?'Add a caption…':'Write a status…'}/>
      <button type="submit" className="ld-send" disabled={!ready||busy} aria-label="Share story">{busy?<span className="ld-spinner" aria-hidden="true"/>:<span aria-hidden="true">➤</span>}</button>
    </div>
    <p id="ld-note" role="status" aria-live="polite">{message}</p>
    {discard&&<div className="ld-discard" role="alertdialog" aria-label="Discard story?">
      <strong>Discard this story?</strong><p>Your draft will be lost.</p>
      <button type="button" onClick={()=>setDiscard(false)}>Keep editing</button>
      <button type="button" onClick={dismiss}>Discard</button>
    </div>}
  </form>;
});

const ViewerControls=forwardRef(function ViewerControls({onDownload,onRemove,onPause,onClose,viewer},ref){
  const [story,setStory]=useState({label:'',removable:false,video:false,paused:false});
  const [busy,setBusy]=useState(false);
  const [feedback,setFeedback]=useState('');
  useImperativeHandle(ref,()=>({update:patch=>setStory(current=>({...current,...patch}))}));
  useEffect(()=>{
    if(!viewer.open||!story.id)return;
    const frame=requestAnimationFrame(()=>animate(viewer.querySelector('#ld-frame'),[{opacity:.55},{opacity:1}],{duration:170}));
    return()=>cancelAnimationFrame(frame);
  },[story.id,viewer]);
  useEffect(()=>{
    const reset=()=>setFeedback('');
    viewer.addEventListener('close',reset);
    return ()=>viewer.removeEventListener('close',reset);
  },[viewer]);
  async function download(){
    if(busy)return;
    setBusy(true);setFeedback('Preparing download…');
    try{await onDownload();setFeedback('Download ready');}
    catch{setFeedback('Could not download. Try again.');}
    finally{setBusy(false);}
  }
  return <>
    <span className="ld-view-label">{story.label}</span>
    <button type="button" id="ld-remove" hidden={!story.removable} onClick={onRemove}>Remove</button>
    <button type="button" id="ld-pause" hidden={story.video} onClick={onPause}>{story.paused?'Play':'Pause'}</button>
    <button type="button" id="ld-download" aria-label="Download story" title="Download story" onClick={download} disabled={busy}>
      {busy?<span className="ld-spinner" aria-hidden="true"/>:<span aria-hidden="true">↓</span>}
    </button>
    <button type="button" aria-label="Close stories" className="ld-close" onClick={onClose}>×</button>
    <span className="ld-download-feedback" role="status">{feedback}</span>
  </>;
});

const Filters=forwardRef(function Filters({onChange},ref){
  const [kind,setKind]=useState('all');
  useImperativeHandle(ref,()=>({select:setKind}));
  return <div role="group" aria-label="Media type" className="ld-media-filters">
    {[['all','All'],['image','Photos'],['video','Videos']].map(([value,label])=><button key={value} type="button" data-kind={value} aria-pressed={kind===value} onClick={()=>{setKind(value);onChange(value);}}>{label}</button>)}
  </div>;
});

const CameraChrome=forwardRef(function CameraChrome({onClose,onFlip,onMode,onShutter,onNative},ref){
  const [view,setView]=useState({mode:'photo',facing:'environment',message:'Opening camera…',busy:true,flipBusy:true,modeBusy:false,recording:false,clock:'0:00',native:false,zoom:1,showZoom:false});
  useImperativeHandle(ref,()=>({update:patch=>setView(current=>({...current,...patch}))}));
  const selfie=view.facing==='user';
  return <>
    <header className="ld-capture-head">
      <button type="button" className="ld-close" aria-label="Back to story" onClick={onClose}>×</button>
      <span id="ld-camera-clock" hidden={!view.recording}>{view.clock}</span>
      <button type="button" id="ld-camera-flip" aria-label={selfie?'Switch to rear camera':'Switch to selfie camera'} disabled={view.flipBusy} onClick={onFlip}><span aria-hidden="true">⇄</span> <span id="ld-camera-facing">{selfie?'Rear':'Selfie'}</span></button>
    </header>
    <div id="ld-camera-message" role="status">{view.message}</div>
    <div className="ld-capture-controls">
      <output id="ld-zoom-value" hidden={!view.showZoom} aria-label="Camera zoom">{view.zoom}×</output>
      <div className="ld-camera-modes" role="group" aria-label="Capture mode">
        {['photo','video'].map(mode=><button key={mode} type="button" data-capture-mode={mode} disabled={view.modeBusy}
          aria-pressed={view.mode===mode} onClick={()=>onMode(mode)}>{mode==='photo'?'Photo':'Video'}</button>)}
      </div>
      <button type="button" id="ld-shutter" aria-label={view.recording?'Stop recording':view.mode==='photo'?'Take photo':'Start recording'} disabled={view.busy} onClick={onShutter}><span/></button>
      <button type="button" id="ld-native-camera" hidden={!view.native} onClick={onNative}>Use device camera</button>
    </div>
  </>;
});

// A React effect binds consistent press and presentation feedback to the native media dialogs.
function LiveMotion({root}) {
  const [notice,setNotice]=useState('');
  useEffect(()=>{
    let timer;
    const notify=event=>{clearTimeout(timer);setNotice(event.detail);timer=setTimeout(()=>setNotice(''),2400);};
    root.addEventListener('koi:notice',notify);
    return()=>{clearTimeout(timer);root.removeEventListener('koi:notice',notify);};
  },[root]);
  useEffect(()=>{
    let pressed;
    function press(event){
      const button=event.target.closest('button:not(:disabled), a[href]');
      if(!button||!root.contains(button))return;
      pressed=button;button.classList.add('ld-pressed');
    }
    function unpress(){pressed?.classList.remove('ld-pressed');pressed=null;}
    function dialogMotion(dialog){
      if(dialog.open)animate(dialog,[{opacity:.45,transform:dialog.id==='ld-compose'?'translateY(18px) scale(.99)':'scale(.985)'},{opacity:1,transform:'none'}],{duration:240});
    }
    const observer=new MutationObserver(records=>{
      for(const {target,attributeName} of records){
        if(attributeName==='open')dialogMotion(target);
        if(attributeName==='data-recording'&&target.open)animate(target.querySelector('#ld-shutter'),[{transform:'scale(.9)'},{transform:'none'}],{duration:180});
      }
    });
    for(const dialog of root.querySelectorAll('dialog'))observer.observe(dialog,{attributes:true,attributeFilter:['open','data-recording']});
    root.addEventListener('pointerdown',press);
    for(const event of ['pointerup','pointercancel'])window.addEventListener(event,unpress);
    return()=>{observer.disconnect();root.removeEventListener('pointerdown',press);for(const event of ['pointerup','pointercancel'])window.removeEventListener(event,unpress);};
  },[root]);
  return <div className="ld-success-toast" role="status" hidden={!notice}><span aria-hidden="true">✓</span>{notice}</div>;
}

window.KoiLiveUI={
  composer(node,props){
    const ref=React.createRef();
    flushSync(()=>createRoot(node).render(<Composer ref={ref} dialog={node} {...props}/>));
    return {open:source=>flushSync(()=>ref.current.open(source)),chooseMedia:file=>{let result;flushSync(()=>{result=ref.current.chooseMedia(file);});return result;},getMessage:()=>ref.current.getMessage()};
  },
  viewer(node,props){
    const ref=React.createRef();
    flushSync(()=>createRoot(node).render(<ViewerControls ref={ref} {...props}/>));
    return {update:patch=>flushSync(()=>ref.current.update(patch))};
  },
  camera(node,props){
    const ref=React.createRef();
    flushSync(()=>createRoot(node).render(<CameraChrome ref={ref} {...props}/>));
    return {update:patch=>flushSync(()=>ref.current.update(patch))};
  },
  filters(node,props){
    const ref=React.createRef();
    flushSync(()=>createRoot(node).render(<Filters ref={ref} {...props}/>));
    return {select:kind=>flushSync(()=>ref.current.select(kind))};
  },
  motion(node,root){createRoot(node).render(<LiveMotion root={root}/>);}
};
