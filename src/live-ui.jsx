import React, {forwardRef,useEffect,useImperativeHandle,useLayoutEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {flushSync} from 'react-dom';

const types = 'image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm';
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const ease = 'cubic-bezier(.2,.8,.2,1)';

function animate(element,keyframes,options={}) {
  if (!element?.animate || reducedMotion()) return;
  return element.animate(keyframes,{duration:220,easing:ease,...options});
}

// React keeps outgoing surfaces mounted until their motion completes.
function MotionLayer({open,className,surface,kind='sheet',children,...props}) {
  const [retained,setRetained]=useState(open);
  const layer=useRef(null);
  useLayoutEffect(()=>{
    if(!layer.current)return;
    if(open)setRetained(true);
    const panel=surface?layer.current.querySelector(surface):layer.current;
    const resting={opacity:1,transform:'none'};
    const away={opacity:0,transform:kind==='center'?'scale(.96)':'translateY(24px)'};
    const motion=animate(panel,open?[away,resting]:[resting,away],{duration:open?270:170,fill:'both'});
    const scrim=layer.current.querySelector('[class$="-scrim"]');
    const fade=animate(scrim,open?[{opacity:0},{opacity:1}]:[{opacity:1},{opacity:0}],{duration:open?270:170,fill:'both'});
    if(!open){
      if(motion)motion.finished.then(()=>setRetained(false)).catch(()=>{});
      else setRetained(false);
    }
    return()=>{motion?.cancel();fade?.cancel();};
  },[open,surface,kind]);
  if(!open&&!retained)return null;
  return <div ref={layer} className={className} inert={!open} aria-hidden={!open||undefined} {...props}>{children}</div>;
}

function dismissDialog(dialog,onClosed) {
  if(!dialog.open||dialog.dataset.dismissing)return;
  dialog.dataset.dismissing='';
  const finish=()=>{delete dialog.dataset.dismissing;if(dialog.open)dialog.close();onClosed?.();};
  const motion=animate(dialog,[{opacity:1,transform:'none'},{opacity:0,transform:dialog.id==='ld-compose'?'translateY(28px)':'scale(.96)'}],{duration:180,fill:'forwards'});
  if(motion)motion.finished.then(()=>{finish();motion.cancel();}).catch(()=>delete dialog.dataset.dismissing);
  else finish();
}

function useEntrance(ref,visible,frames,options) {
  useLayoutEffect(()=>{
    if(!visible)return;
    const animation=animate(ref.current,frames,options);
    return()=>animation?.cancel();
  },[visible]);
}

function Spinner() {
  const ref=useRef(null);
  useEntrance(ref,true,[{transform:'rotate(0deg)'},{transform:'rotate(360deg)'}],{duration:750,iterations:Infinity,easing:'linear'});
  return <span ref={ref} className="ld-spinner" aria-hidden="true"/>;
}

function MediaIcon({camera=false}) {
  return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">{camera
    ? <><path d="M3 6h4l1.5-2h7L17 6h4a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13" r="4"/></>
    : <><rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="9" cy="9" r="2"/><path d="m4 17 4-4 3 3 5-6 5 6"/></>}</svg>;
}

function SessionPicker({sessions,value,onChange,busy,open,setOpen}) {
  const trigger = useRef(null), selected = useRef(null), chevron=useRef(null);
  const current = sessions.find(session=>session.from===value);
  function choose(session) {
    onChange(session.from);
    setOpen(false);
    trigger.current?.focus({preventScroll:true});
  }
  useLayoutEffect(()=>{
    if(open) selected.current?.focus({preventScroll:true});
    animate(chevron.current,[{transform:`rotate(${open?0:180}deg)`},{transform:`rotate(${open?180:0}deg)`}],{duration:220});
  },[open]);
  return <div className="ld-choice">
    <label htmlFor="ld-choice">When was this?</label>
    <select id="ld-choice" value={value} onChange={e=>onChange(e.target.value)} data-native="" hidden aria-hidden="true" tabIndex={-1}>
      {sessions.map(s=><option key={s.from} value={s.from}>{s.name}</option>)}
    </select>
    <button ref={trigger} type="button" id="ld-choice-btn" className="ld-session-trigger" disabled={busy}
      aria-haspopup="listbox" aria-expanded={open} aria-controls="ld-choice-btn-list" onClick={()=>setOpen(!open)}>
      <span><strong>{current?.name}</strong>{current?.to&&<small>{current.from} – {current.to}</small>}</span><span ref={chevron} aria-hidden="true" style={{transform:`rotate(${open?180:0}deg)`}}>⌄</span>
    </button>
    <MotionLayer open={open} className="ld-picker-layer" surface=".ld-picker-sheet">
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
    </MotionLayer>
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
    dismissDialog(dialog,()=>{closing.current=false;});
  }
  function close() {
    if(busyRef.current||closing.current) return;
    if(picker){setPicker(false);return;}
    if(discard){setDiscard(false);return;}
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
  },[caption,picker,discard]);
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
    if(busyRef.current||dialog.hasAttribute('data-dismissing')||(!caption.trim()&&!mediaRef.current))return;
    busyRef.current=true;setBusy(true);feedback('Posting…');
    try{
      await onPost(caption.trim(),mediaRef.current?.file,session);
      dismissDialog(dialog,onSuccess);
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
      <button type="submit" className="ld-send" disabled={!ready||busy} aria-label="Share story">{busy?<Spinner/>:<span aria-hidden="true">➤</span>}</button>
    </div>
    <p id="ld-note" role="status" aria-live="polite">{message}</p>
    <MotionLayer open={discard} className="ld-discard" kind="center" role="alertdialog" aria-label="Discard story?">
      <strong>Discard this story?</strong><p>Your draft will be lost.</p>
      <button type="button" onClick={()=>setDiscard(false)}>Keep editing</button>
      <button type="button" onClick={dismiss}>Discard</button>
    </MotionLayer>
  </form>;
});

const ViewerControls=forwardRef(function ViewerControls({onDownload,onShare,onRemove,onPause,onHold,onSound,onClose,viewer},ref){
  const [story,setStory]=useState({label:'',session:'',removable:false,video:false,muted:true,paused:false});
  const [menu,setMenu]=useState(false);
  const menuTrigger=useRef(null), menuClose=useRef(null);
  const [busy,setBusy]=useState(false);
  const [feedback,setFeedback]=useState('');
  const [share,setShare]=useState(null), [preparing,setPreparing]=useState(false);
  const shareRequest=useRef(0);
  const shareInfo=share;
  useImperativeHandle(ref,()=>({update:patch=>setStory(current=>({...current,...patch}))}));
  useEffect(()=>{
    if(!viewer.open||!story.id)return;
    const frame=requestAnimationFrame(()=>animate(viewer.querySelector('#ld-frame'),[{opacity:.45,transform:'scale(.99)'},{opacity:1,transform:'none'}],{duration:210}));
    return()=>cancelAnimationFrame(frame);
  },[story.id,viewer]);
  useEffect(()=>{
    const reset=()=>{setFeedback('');closeMenu(false);};
    viewer.addEventListener('close',reset);
    return ()=>viewer.removeEventListener('close',reset);
  },[viewer]);
  useEffect(()=>{closeMenu(false);},[story.id]);
  useLayoutEffect(()=>{
    if(menu)menuClose.current?.focus({preventScroll:true});
  },[menu,!!share]);
  function openMenu(){
    onHold(true);
    setShare(null);
    setFeedback('');
    setMenu(true);
  }
  function closeMenu(restoreFocus=true){
    shareRequest.current++;
    setPreparing(false);
    setMenu(false);
    if(viewer.open)onHold(false);
    if(restoreFocus&&viewer.open)menuTrigger.current?.focus({preventScroll:true});
  }
  function nativeData(info){
    if(typeof navigator.share !== 'function')return null;
    const links={title:info.title,text:info.linkText,url:info.url};
    const files=info.file ? {title:info.title,text:info.text,files:[info.file]} : null;
    if(files&&navigator.canShare?.({files:files.files}))return files;
    return !navigator.canShare||navigator.canShare(links) ? links : null;
  }
  async function nativeShare(data,info){
    const request=shareRequest.current;
    try{await navigator.share(data);if(request===shareRequest.current)closeMenu();}
    catch(error){
      if(error.name!=='AbortError'&&request===shareRequest.current){
        if(info)setShare(info);
        setFeedback('Could not share. Try copying the link.');
      }
    }
  }
  function beginShare(){
    let info;
    try{info=onShare();}catch{setFeedback('Story unavailable');return;}
    const data=nativeData(info);
    // Invoke the OS sheet synchronously from the tap when the story file is already loaded.
    if(data&&(!info.media||data.files)){
      nativeShare(data,info);
      return;
    }
    setShare(info);
    if(info.media&&!info.file&&typeof navigator.share==='function'){
      const request=++shareRequest.current;
      setPreparing(true);
      info.loadFile().then(file=>{
        if(request===shareRequest.current)setShare({...info,file});
      }).catch(()=>{}).finally(()=>{
        if(request===shareRequest.current)setPreparing(false);
      });
    }
  }
  async function copyLink(){
    try{await navigator.clipboard.writeText(share.url);setFeedback('Story link copied');closeMenu();}
    catch{setFeedback('Select the story link to copy it.');}
  }
  async function download(){
    if(busy)return;
    setBusy(true);setFeedback('Preparing download…');
    try{await onDownload();setFeedback('Download ready');}
    catch{setFeedback('Could not download. Try again.');}
    finally{setBusy(false);}
  }
  return <>
    <button type="button" aria-label="Close stories" className="ld-close" onClick={onClose}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 5-7 7 7 7"/></svg>
    </button>
    <div className="ld-view-heading">
      <strong>{story.label}</strong>
      <small>{story.session}</small>
    </div>
    <button ref={menuTrigger} type="button" className="ld-story-more" aria-label="Story options" aria-expanded={menu} aria-haspopup="dialog" onClick={openMenu}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>
    </button>
    {!menu&&<span className="ld-download-feedback" role="status">{feedback}</span>}
    <MotionLayer open={menu} className="ld-share-layer" surface=".ld-share-sheet" onKeyDown={event=>{
      if(event.key==='Escape'){event.preventDefault();event.stopPropagation();closeMenu();}
      if(event.key==='Tab'){
        const items=[...event.currentTarget.querySelectorAll('.ld-share-sheet :is(button:not(:disabled),a,input)')];
        const first=items[0], last=items.at(-1);
        if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
        if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
      }
    }}>
      <button className="ld-share-scrim" type="button" tabIndex={-1} onClick={()=>closeMenu()} aria-label="Dismiss story options"/>
      <section className="ld-share-sheet" role="dialog" aria-modal="true" aria-label={share?'Share story options':'Story options'}>
        <div className="ld-share-head"><strong>{share?'Share story':'Story options'}</strong><button ref={menuClose} type="button" aria-label={share?'Close sharing options':'Done'} onClick={()=>closeMenu()}>×</button></div>
        {share&&shareInfo?<div className="ld-story-option-list">
          {typeof navigator.share==='function'&&<button type="button" className="ld-share-apps" disabled={preparing||!nativeData(shareInfo)} onClick={()=>nativeShare(nativeData(shareInfo),shareInfo)}>
            {preparing?'Preparing media…':nativeData(shareInfo)?.files?'Share media to apps':'Share link to apps'}
          </button>}
          <a className="ld-share-whatsapp" href={'https://wa.me/?text='+encodeURIComponent(shareInfo.linkText+'\n'+shareInfo.url)} target="_blank" rel="noopener">Share link on WhatsApp <span aria-hidden="true">↗</span></a>
          <button type="button" onClick={copyLink}>Copy story link</button>
          <input aria-label="Story link" value={shareInfo.url} readOnly onFocus={e=>e.target.select()}/>
        </div>:<div className="ld-story-option-list">
          <button type="button" onClick={beginShare}>Share story</button>
          <button type="button" disabled={busy} onClick={download}>Download story {busy&&<Spinner/>}</button>
          <button type="button" onClick={()=>{onPause();closeMenu();}}>{story.paused?'Resume':'Pause'} playback</button>
          {story.video&&<button type="button" onClick={()=>{onSound();closeMenu();}}>{story.muted?'Turn on sound':'Mute sound'}</button>}
          {story.removable&&<button type="button" className="ld-story-remove" onClick={onRemove}>Remove story</button>}
        </div>}
        {menu&&feedback&&<p className="ld-story-feedback" role="status">{feedback}</p>}
      </section>
    </MotionLayer>
  </>;
});

const Filters=forwardRef(function Filters({onChange},ref){
  const [kind,setKind]=useState('all');
  const group=useRef(null), indicator=useRef(null), previous=useRef(null);
  useImperativeHandle(ref,()=>({select:setKind}));
  // The selected underline glides between filters and settles without moving the labels.
  useLayoutEffect(()=>{
    function position(withMotion){
      const next=group.current?.querySelector('[aria-pressed=true]');
      if(!next?.offsetWidth)return;
      const target={left:next.offsetLeft,width:next.offsetWidth};
      const line=indicator.current;
      Object.assign(line.style,{left:`${target.left}px`,width:`${target.width}px`});
      if(withMotion&&previous.current){
        const before=previous.current;
        animate(line,[{transform:`translateX(${before.left-target.left}px) scaleX(${before.width/target.width})`},{transform:'none'}],{duration:310});
      }
      previous.current=target;
    }
    position(true);
    const observer=new ResizeObserver(()=>position(false));
    observer.observe(group.current);
    return()=>observer.disconnect();
  },[kind]);
  return <div ref={group} role="group" aria-label="Media type" className="ld-media-filters">
    {[['all','All'],['image','Photos'],['video','Videos']].map(([value,label])=><button key={value} type="button" data-kind={value} aria-pressed={kind===value} onClick={()=>{setKind(value);onChange(value);}}>{label}</button>)}
    <span ref={indicator} className="ld-filter-indicator" aria-hidden="true"/>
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
  const toastRef=useRef(null);
  const [notice,setNotice]=useState('');
  useEffect(()=>{
    let timer;
    const notify=event=>{clearTimeout(timer);setNotice(event.detail);timer=setTimeout(()=>setNotice(''),2400);};
    root.addEventListener('koi:notice',notify);
    return()=>{clearTimeout(timer);root.removeEventListener('koi:notice',notify);};
  },[root]);
  useEntrance(toastRef,!!notice,[{opacity:0,transform:'translate(-50%,10px)'},{opacity:1,transform:'translate(-50%,0)'}],{duration:240});
  useLayoutEffect(()=>{
    let pressed, pressMotion;
    function press(event){
      const button=event.target.closest('button:not(:disabled), a[href]');
      if(!button||!root.contains(button))return;
      unpress();pressed=button;pressMotion=animate(button,[{transform:'none'},{transform:'scale(.96)'}],{duration:105,fill:'forwards'});
    }
    function unpress(){if(!pressed)return;pressMotion?.cancel();animate(pressed,[{transform:'scale(.96)'},{transform:'none'}],{duration:170});pressed=null;}
    function dialogMotion(dialog){
      if(!dialog.open)return;
      const from=dialog.id==='ld-view'?'scale(.88) translateY(22px)':dialog.id==='ld-compose'?'translateY(32px) scale(.98)':'scale(.96)';
      const source=dialog.id==='ld-view'&&document.querySelector('.ld-story[data-opening]');
      if(source){
        const card=source.getBoundingClientRect(), box=dialog.getBoundingClientRect();
        dialog.style.transformOrigin=`${Math.max(0,Math.min(box.width,card.x+card.width/2-box.x))}px ${Math.max(0,Math.min(box.height,card.y+card.height/2-box.y))}px`;
        source.removeAttribute('data-opening');
      }
      const motion=animate(dialog,[{opacity:.25,transform:from},{opacity:1,transform:'none'}],{duration:340,easing:'cubic-bezier(.18,.8,.22,1)'});
      if(motion)motion.finished.catch(()=>{}).finally(()=>{dialog.style.transformOrigin='';});
      else dialog.style.transformOrigin='';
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
  useLayoutEffect(()=>{
    const running=new WeakMap();
    function toggle(event){
      const summary=event.target.closest('summary');
      if(!summary||!root.contains(summary)||reducedMotion())return;
      const details=summary.parentElement;
      if(details.tagName!=='DETAILS')return;
      event.preventDefault();
      const pending=running.get(details);
      const start=details.getBoundingClientRect().height;
      pending?.animation.cancel();
      const opening=pending?!pending.opening:!details.open;
      details.open=true;
      const end=opening?details.getBoundingClientRect().height:summary.getBoundingClientRect().height;
      const animation=animate(details,[{height:`${start}px`,overflow:'clip'},{height:`${end}px`,overflow:'clip'}],{duration:240,fill:'both'});
      if(!animation){details.open=opening;return;}
      running.set(details,{animation,opening});
      animation.finished.then(()=>{
        details.open=opening;running.delete(details);animation.cancel();
      }).catch(()=>{});
    }
    root.addEventListener('click',toggle);
    return()=>root.removeEventListener('click',toggle);
  },[root]);
  useLayoutEffect(()=>{
    const html=document.documentElement;
    html.dataset.liveMotion='';
    const surfaces='.nmenu__panel,.nav__menu,.csel__pop,.csel__scrim,.menu,.menu__veil';
    const previous=new WeakMap(), active=new WeakMap();
    function popupMotion(element){
      if(!element.matches(surfaces))return;
      const open=element.classList.contains('is-open');
      if(previous.get(element)===open)return;
      previous.set(element,open);
      active.get(element)?.cancel();
      if(!open&&element.hidden)return;
      const drawer=element.matches('.menu'), veil=element.matches('.menu__veil,.csel__scrim'), sheet=element.matches('.csel__pop--sheet');
      const transform=drawer?'translateX(100%)':sheet?'translateY(28px)':'translateY(-7px) scale(.96)';
      const hidden={opacity:0,transform:veil?'none':transform,visibility:'visible'};
      const shown={opacity:1,transform:'none',visibility:'visible'};
      const animation=animate(element,open?[hidden,shown]:[shown,hidden],{duration:open?320:190});
      if(animation)active.set(element,animation);
    }
    for(const element of document.querySelectorAll(surfaces))previous.set(element,element.classList.contains('is-open'));
    const observer=new MutationObserver(records=>{
      for(const record of records){
        if(record.type==='attributes')popupMotion(record.target);
        else for(const child of record.addedNodes)if(child instanceof Element){
          if(child.matches(surfaces)&&child.classList.contains('is-open'))popupMotion(child);
          child.querySelectorAll(surfaces).forEach(element=>{if(element.classList.contains('is-open'))popupMotion(element);});
        }
      }
    });
    observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class']});
    return()=>{observer.disconnect();delete html.dataset.liveMotion;};
  },[]);
  return <div ref={toastRef} className="ld-success-toast" role="status" hidden={!notice}><span aria-hidden="true">✓</span>{notice}</div>;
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
  motion(node,root){flushSync(()=>createRoot(node).render(<LiveMotion root={root}/>));return {dismiss:dismissDialog};}
};
