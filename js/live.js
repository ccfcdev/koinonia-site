(() => {
  const $ = selector => document.querySelector(selector);
  const root = $('.ld'), start = Date.parse(root.dataset.start), days = Number(root.dataset.days);
  const today = () => Math.floor((Date.now() - start) / 86400000) + 1;
  const query = new URLSearchParams(location.search);
  const requested = Number(query.get('day'));
  const requestedStory = query.get('story');
  let openedSharedStory = false;
  const day = Number.isInteger(requested) && requested >= 1 && requested <= days
    ? requested : Math.max(1, Math.min(today(), days));
  const gate = $('#ld-gate');
  const phase = () => today() < 1 ? 'before' : today() <= days ? 'live' :
    today() <= days + 7 ? 'replay' : 'archive';
  const initial = phase();
  const archive = initial === 'archive';
  if (initial === 'before') return location.replace('/k26');
  if (archive !== !!gate) return location.replace((archive ? '/k26-archive' : '/live') + location.search);
  if (gate) gate.hidden = false;
  else root.hidden = false;
  const opened = today();
  function checkDate() {
    if (today() === opened) return;
    root.hidden = true;
    for (const dialog of root.querySelectorAll('dialog[open]')) dialog.close();
    if (phase() === 'archive' && !gate) location.replace('/k26-archive' + location.search);
    else location.reload();
  }
  if (!archive) setTimeout(checkDate,Math.max(0,start+opened*86400000-Date.now()));
  window.addEventListener('pageshow',e => {
    if (e.persisted && gate) location.reload();
    else checkDate();
  });
  document.addEventListener('visibilitychange',checkDate);
  if (initial !== 'live') {
    $('.ld-session').hidden = $('#ld-program').hidden = $('.ld-publish').hidden = true;
    root.dataset.replay = 'true';
    document.title = 'Koi 26 | ' + (archive ? 'Members’ gallery' : 'Day gallery');
  }
  const date = new Date(start + (day - 1) * 86400000);
  $('#ld-number').textContent = day;
  $('#ld-date').textContent = date.toLocaleDateString('en-GB', {
    timeZone:'Africa/Lusaka', weekday:'long', day:'numeric', month:'long'
  });
  for (let n = 1; n <= days; n++) {
    const link = document.createElement('a');
    link.href = '?day=' + n;
    const d = new Date(start + (n-1)*86400000);
    link.innerHTML = '<b>Day ' + n + '</b><small></small>';
    link.lastChild.textContent = d.toLocaleDateString('en-GB',{timeZone:'Africa/Lusaka',day:'numeric',month:'short'});
    if (day === n) link.setAttribute('aria-current','page');
    $('#ld-days').append(link);
  }

  const clock = new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Lusaka',hour:'2-digit',minute:'2-digit'});
  const programme = JSON.parse($('#ld-data').textContent).find(item => item.n === day);
  const sessions = programme.parts.flatMap(part => part.rows)
    .filter(row => row[1]).map(([from,to,name,kind,children]) => {
      const row = document.createElement('li');
      const times = document.createElement('time');
      times.textContent = from + ' – ' + to;
      const label = document.createElement(children ? 'details' : 'span');
      if (children) {
        const summary = document.createElement('summary');
        summary.textContent = name;
        label.append(summary);
        for (const [at,,topic] of children) {
          const line = document.createElement('p');
          line.textContent = at + '  ' + topic;
          label.append(line);
        }
      } else label.textContent = name;
      const part = programme.parts.find(p => p.label && p.rows[0][0] === from);
      if (part) {
        const section = document.createElement('li');
        section.className = 'ld-part';
        section.textContent = part.label + ' · ' + part.focus;
        $('#ld-sessions').append(section);
      }
      row.append(times,label);
      $('#ld-sessions').append(row);
      return {from,to,name,row,children};
    });
  $('#ld-focus').textContent = programme.focus;
  $('#ld-program-title').textContent = 'Day ' + day + ' programme';

  const atTime = time => sessions.find(s => s.from <= time && time < s.to);
  function trackTime() {
    const time = clock.format(Date.now());
    $('#ld-time').textContent = time;
    const current = today() === day && atTime(time);
    const next = day > today() ? sessions[0] : day === today() && sessions.find(s => s.from > time);
    for (const session of sessions) {
      if (session === current) session.row.setAttribute('aria-current','time');
      else session.row.removeAttribute('aria-current');
    }
    const topic = current?.children?.find(([from,to]) => from <= time && time < to);
    $('#ld-when').textContent = current ? 'Now · ' + current.from + ' – ' + current.to :
      next ? 'Starts at ' + next.from : 'Programme complete';
    $('#ld-current').textContent = topic ? topic[2] : current?.name || next?.name || 'View programme';
  }
  trackTime();
  const strip = $('#ld-strip'), status = $('#ld-status'), add = $('.ld-heading .ld-add');
  const viewer = $('#ld-view'), frame = $('#ld-frame');
  const composer = $('#ld-compose');
  let api, stories = [], playback, index, timer, loading = 0;
  const seen = new Set();
  try { JSON.parse(sessionStorage.getItem('k26-seen') || '[]').forEach(id => seen.add(id)); } catch {}
  function mediaElement(media) {
    const video = media.type === 'video';
    const el = document.createElement(video ? 'video' : 'img');
    if (video) { el.controls = el.playsInline = true; el.preload = 'metadata'; }
    else el.alt = '';
    if (media.url) el.src = media.url;
    return el;
  }
  const other = {from:'other',name:'Around the conference'};
  const groups = [...sessions,other];
  const filter = $('#ld-filter'), importSession = $('#ld-import-session');
  const range = session => session.to ? session.from + ' – ' + session.to : '';
  const revised = {'09:30':'10:30','11:00':'11:30','11:15':'11:40','12:45':'12:40'};
  const groupOf = story => {
    const from = day === 2 && revised[story.session_start] || story.session_start;
    return sessions.find(s => s.from === from) || other;
  };
  importSession.add(new Option('Choose a session',''));
  for (const session of groups) {
    const name = session === other ? other.name : session.from + ' · ' + session.name;
    filter.add(new Option(session.name,session.from));
    importSession.add(new Option(name,session.from));
  }
  let kind = 'all', activeId, paused = false, menuOpen = false, holding = false, muted = true;
  const filterUI=window.KoiLiveUI.filters($('#ld-react-filters'),{
    onChange(value){ kind=value;render(); }
  });
  function selectKind(value) {
    kind = value;
    filterUI.select(kind);
    render();
  }
  filter.onchange = render;
  // Keep private downloads local to the current document. Release them when a tile leaves.
  const downloads = new Map();
  async function loadPrivate(el,path) {
    const token = {};
    downloads.set(el,token);
    try {
      const blob = await api.download(path);
      if (downloads.get(el) !== token) return;
      token.blob = blob;
      token.url = URL.createObjectURL(blob);
      el.src = token.url;
    } catch {
      if (downloads.get(el) === token) el.alt = 'Media unavailable';
    }
  }
  function release(el) {
    const url = downloads.get(el)?.url;
    if (url) URL.revokeObjectURL(url);
    downloads.delete(el);
    el.removeAttribute('src');
  }
  function clearMedia(container) {
    for (const el of downloads.keys()) if (container.contains(el)) release(el);
  }
  const lazyClips = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.target.dataset.path) {
        if (entry.isIntersecting) loadPrivate(entry.target,entry.target.dataset.path);
        else release(entry.target);
        continue;
      }
      if (!entry.isIntersecting) continue;
      entry.target.src = entry.target.dataset.url;
      lazyClips.unobserve(entry.target);
    }
  },{rootMargin:'200px'});
  function tile(story,session) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'ld-story';
    if (seen.has(story.id)) card.dataset.seen = 'true';
    const type = story.media?.type;
    const label = type === 'image' ? 'Photo' : type === 'video' ? 'Video' : 'Story';
    card.setAttribute('aria-label',[label,session.name,range(session),story.body].filter(Boolean).join(', '));
    if (type === 'image') {
      const img = document.createElement('img');
      img.alt = '';
      img.loading = 'lazy';
      if (story.media.path) {
        img.dataset.path = story.media.path;
        lazyClips.observe(img);
      } else img.src = story.media.url;
      card.append(img);
    } else if (type === 'video' && story.media.url) {
      const clip = document.createElement('video');
      clip.muted = clip.playsInline = true;
      clip.preload = 'metadata';
      clip.setAttribute('aria-hidden','true');
      clip.dataset.url = story.media.url + '#t=0.1';
      card.append(clip);
      lazyClips.observe(clip);
    }
    if (type === 'video') card.classList.add('ld-movie');
    if (!type) card.classList.add('ld-text');
    const timestamp = document.createElement('span');
    timestamp.className = 'ld-story-time';
    const postedAt = Date.parse(story.created_at);
    const postedDay = Math.floor((postedAt - start) / 86400000) + 1;
    if (postedDay === day) {
      timestamp.textContent = clock.format(postedAt);
      timestamp.title = 'Posted at ' + timestamp.textContent;
    } else if (type === 'video' && !story.media.url) {
      timestamp.textContent = 'Video';
    }
    if (timestamp.textContent) card.append(timestamp);
    if (story.body) {
      const caption = document.createElement(type ? 'small' : 'b');
      caption.textContent = story.body;
      card.append(caption);
    }
    return card;
  }
  function render() {
    lazyClips.disconnect();
    clearMedia(strip);
    const offsets = new Map([...strip.querySelectorAll('.ld-grid')].map(grid => [grid.dataset.session, grid.scrollLeft]));
    strip.replaceChildren();
    $('.ld-publish [data-source]').hidden = day !== today() || !stories.length;
    $('#ld-empty').hidden = stories.length > 0;
    $('#ld-empty p').textContent = day > today() ? 'Stories open on ' + $('#ld-date').textContent + '.' :
      day === today() ? 'Share the first moment from today.' : 'No stories from this day yet.';
    $('.ld-filters').hidden = !stories.length;
    const visible = [];
    const order = day === today() ? [...sessions].reverse().concat(other) : groups;
    for (const session of order) {
      const items = stories.filter(s => groupOf(s) === session);
      filter.querySelector('option[value="' + session.from + '"]').hidden = !items.length;
      if (filter.value && filter.value !== session.from) continue;
      const matches = items.filter(s => kind === 'all' || s.media?.type === kind);
      if (!matches.length) continue;
      const group = document.createElement('section');
      group.className = 'ld-group';
      group.innerHTML = '<header><h3></h3><span></span></header><div class="ld-grid"></div>';
      group.querySelector('h3').textContent = session.name;
      group.querySelector('span').textContent = range(session);
      group.lastChild.dataset.session = session.from;
      for (const story of matches) {
        const card = tile(story,session);
        const position = visible.push(story)-1;
        card.onclick = () => { playback = visible; card.dataset.opening = ""; viewer.showModal(); show(position); };
        if (story.id === activeId) card.dataset.active = 'true';
        group.lastChild.append(card);
      }
      strip.append(group);
      group.lastChild.scrollLeft = offsets.get(session.from) || 0;
    }
    $('#ld-no-match').hidden = !stories.length || !!visible.length;
    $('#ld-count').textContent = stories.length ? String(visible.length) : '';
    if (requestedStory && !openedSharedStory && visible.some(story=>story.id === requestedStory)) {
      openedSharedStory = true;
      playback = visible;
      viewer.showModal();
      show(visible.findIndex(story=>story.id === requestedStory));
    }
  }
  function show(i) {
    if (viewer.hasAttribute('data-dismissing')) return;
    timer?.cancel();
    timer = null;
    if (i >= playback.length) return closeViewer();
    index = Math.max(0,i);
    const s = playback[index];
    activeId = s.id;
    seen.add(s.id);
    try { sessionStorage.setItem('k26-seen',JSON.stringify([...seen].slice(-200))); } catch {}
    const previous = $('#ld-prev');
    previous.setAttribute('aria-disabled',String(!index));
    previous.tabIndex = index ? 0 : -1;
    const progress = $('#ld-progress');
    progress.replaceChildren();
    const bars = playback.map((_,n) => {
      const bar = document.createElement('b');
      if (n < index) bar.style.width = '100%';
      progress.appendChild(document.createElement('span')).append(bar);
      return bar;
    });

    const session = groupOf(s);
    const caption = s.media ? s.body : '';
    $('#ld-caption').hidden = !caption;
    $('#ld-caption p').textContent = caption;
    clearMedia(frame);
    frame.removeAttribute('aria-busy');
    frame.className = '';
    frame.textContent = s.media ? '' : s.body;
    const video = s.media?.type === 'video';
    paused = !video && matchMedia('(prefers-reduced-motion: reduce)').matches;
    viewerUI.update({id:s.id,label:s.name,session:[session.name,range(session)].filter(Boolean).join(' · '),removable:s.removable,video,muted,paused});
    if (s.body?.length > 100 && !s.media) frame.style.fontSize = 'clamp(20px,3.4dvh,32px)';
    else frame.style.fontSize = '';
    if (s.media) {
      const el = mediaElement(s.media);
      el.onerror = () => { frame.textContent = 'Media unavailable'; };
      if (video) {
        el.controls = false;
        el.muted = muted;
        el.ontimeupdate = () => {
          if (el.duration) bars[i].style.width = el.currentTime / el.duration * 100 + '%';
        };
        el.onended = () => { if (frame.contains(el)) show(i+1); };
      }
      frame.append(el);
      if (s.media.path) {
        frame.setAttribute('aria-busy','true');
        loadPrivate(el,s.media.path).then(() => {
          if (!frame.contains(el)) return;
          frame.removeAttribute('aria-busy');
          if (!el.src) frame.textContent = 'Media unavailable';
          syncPlayback();
        });
      }
    }
    if (!video) {
      timer = bars[index].animate([{width:'0%'},{width:'100%'}],{duration:8500,fill:'forwards'});
      timer.onfinish = () => show(index+1);
    }
    syncPlayback();
  }
  async function removeCurrent() {
    const story = playback[index];
    if (!story.removable || !confirm('Remove this story for everyone?')) return;
    viewer.close();
    try { await api.remove(story); await refresh(); }
    catch { status.textContent = 'Could not remove the story. Try again.'; }
  }
  function syncPlayback() {
    const shouldPause = !viewer.open || paused || menuOpen || holding || frame.hasAttribute('aria-busy') || viewer.hasAttribute('data-dismissing');
    const video = frame.querySelector('video');
    if (shouldPause) { timer?.pause(); video?.pause(); }
    else {
      timer?.play();
      video?.play().catch(error=>{
        if(error.name==='NotAllowedError' && frame.contains(video) && viewer.open){
          paused=true;
          viewerUI.update({paused});
        }
      });
    }
  }
  function togglePause() {
    paused = !paused;
    syncPlayback();
    viewerUI.update({paused});
  }
  function toggleSound() {
    const video = frame.querySelector('video');
    if (!video) return;
    video.muted = muted = !muted;
    viewerUI.update({muted});
  }
  function closeViewer() {
    timer?.pause();
    frame.querySelector('video')?.pause();
    motionUI.dismiss(viewer);
  }
  let gesture, holdTimer, suppressClick = 0;
  const surface = target => target.closest('#ld-frame,#ld-prev,#ld-next');
  viewer.addEventListener('pointerdown', event => {
    if (!surface(event.target) || !event.isPrimary || event.button !== 0 || menuOpen) return;
    suppressClick = 0;
    gesture = {x:event.clientX,y:event.clientY,id:event.pointerId};
    holdTimer = setTimeout(() => { holding = true; syncPlayback(); },220);
  });
  viewer.addEventListener('pointermove', event => {
    if (gesture?.id !== event.pointerId) return;
    if (Math.hypot(event.clientX-gesture.x,event.clientY-gesture.y)>12) clearTimeout(holdTimer);
  });
  function finishGesture(event) {
    if (gesture?.id !== event.pointerId) return;
    clearTimeout(holdTimer);
    const dx = event.clientX-gesture.x, dy = event.clientY-gesture.y;
    const wasHolding = holding;
    gesture = null;
    holding = false;
    if (wasHolding) { suppressClick = performance.now()+400; syncPlayback(); }
    if (event.type !== 'pointerup') return;
    if (Math.abs(dx)>Math.max(50,Math.abs(dy))) {
      suppressClick = performance.now()+400;
      if (dx<0 || index>0) show(index+(dx<0?1:-1));
    } else if (dy>65 && dy>Math.abs(dx)) {
      suppressClick = performance.now()+400;
      closeViewer();
    }
  }
  window.addEventListener('pointerup',finishGesture);
  window.addEventListener('pointercancel',finishGesture);
  viewer.addEventListener('contextmenu',event=>{if(surface(event.target))event.preventDefault();});
  function navigate(event,direction) {
    if (!menuOpen && index+direction>=0 && (!event.detail || performance.now()>=suppressClick)) show(index+direction);
  }
  $('#ld-next').onclick = event => navigate(event,1);
  $('#ld-prev').onclick = event => navigate(event,-1);
  viewer.onkeydown = event => {
    if (menuOpen) return;
    if (event.key === 'ArrowRight') { event.preventDefault(); show(index+1); }
    if (event.key === 'ArrowLeft' && index>0) { event.preventDefault(); show(index-1); }
    if (event.code === 'Space' && event.target === viewer) { event.preventDefault(); togglePause(); }
  };
  viewer.onclose = () => {
    timer?.cancel();
    clearTimeout(holdTimer);
    gesture = null;
    holding = menuOpen = false;
    suppressClick = 0;
    clearMedia(frame);
    frame.replaceChildren();
    render();
    strip.querySelector('[data-active]')?.focus({preventScroll:true});
  };
  document.querySelectorAll('.ld-close').forEach(b => b.onclick = () => b.closest('dialog').close());

  function updateDay() {
    trackTime();
    const current = today();
    $('#ld-state').textContent = archive ? 'Members' : current === day ? 'Live' : current < day ? 'Upcoming' : 'Replay';
    root.dataset.live = day === current;
    add.hidden = day !== current;
    if (add.hidden) $('.ld-publish [data-source]').hidden = true;
  }
  async function refresh() {
    updateDay();
    if (!api || document.hidden) return;
    const token = ++loading;
    try {
      const rows = await api.read(day);
      const data = day === today() ? rows.reverse() : rows;
      if (token !== loading) return;
      if (viewer.open && !data.some(item => item.id === activeId)) viewer.close();
      status.textContent = api.preview ? 'Local preview · Stories stay in this browser.' : '';
      if (!data.length || JSON.stringify(data) !== JSON.stringify(stories)) { stories = data; render(); }
    } catch {
      if (token === loading) status.textContent = 'Community stories are unavailable. Retrying shortly.';
    }
  }
  // Loopback previews never submit guest media to the hosted site.
  function previewClient() {
    const urls = new Map();
    const db = new Promise((resolve,reject) => {
      const request = indexedDB.open('k26-local-preview',1);
      request.onupgradeneeded = () => request.result.createObjectStore('stories',{keyPath:'id'});
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    async function run(method,value) {
      const database = await db;
      return new Promise((resolve,reject) => {
        const tx = database.transaction('stories',method === 'getAll' ? 'readonly' : 'readwrite');
        const store = tx.objectStore('stories');
        const request = method === 'getAll' ? store.getAll() : store[method](value);
        tx.oncomplete = () => resolve(request.result);
        tx.onabort = () => reject(tx.error);
      });
    }
    return {
      preview:true,
      post(day,body,file,sessionStart) {
        return run('add',{id:crypto.randomUUID(),day,body,file,session_start:sessionStart,created_at:new Date().toISOString()});
      },
      async read(day) {
        const rows = (await run('getAll')).filter(s => s.day === day)
          .sort((a,b) => a.created_at.localeCompare(b.created_at));
        return rows.map(({file,...s}) => {
          if (file && !urls.has(s.id)) urls.set(s.id,URL.createObjectURL(file));
          return {...s,name:'Your story',removable:true,
            media:file && {url:urls.get(s.id),type:file.type.split('/')[0]}};
        });
      },
      async remove({id}) {
        await run('delete',id);
        URL.revokeObjectURL(urls.get(id));
        urls.delete(id);
      }
    };
  }
  window.koiLive = client => {
    if (gate) {
      if (!client.member) {
        if (client.signedIn) {
          $('#ld-gate p').textContent = 'This account does not have member access. Please contact your church leader.';
          $('#ld-gate button').hidden = true;
        }
        return;
      }
      gate.hidden = true;
      root.hidden = false;
    }
    api = ['127.0.0.1','localhost','[::1]'].includes(location.hostname) ? previewClient() : client;
    $('#ld-import').hidden = initial !== 'live' || !api.preview || day >= today();
    refresh();
  };
  function requireImportSession(e) {
    if (importSession.value) return;
    e.preventDefault();
    $('#ld-import p').textContent = 'Choose the programme session first.';
    importSession.focus();
  }
  importSession.addEventListener('change', () => {
    const message = $('#ld-import p');
    if (message.textContent === 'Choose the programme session first.') message.textContent = '';
  });
  $('.ld-import-picker').onclick = requireImportSession;
  $('#ld-files').onclick = requireImportSession;
  $('#ld-files').onchange = async e => {
    if (!api?.preview || day >= today()) return;
    const files = [...e.target.files], selection = importSession.value;
    const message = $('#ld-import p');
    if (!files.length) return;
    if (!selection) {
      e.target.value = '';
      message.textContent = 'Choose the programme session first.';
      importSession.focus();
      return;
    }
    if (files.some(f => !e.target.accept.split(',').includes(f.type))) {
      message.textContent = 'Choose JPEG, PNG, WebP, MP4, MOV or WebM files.';
      return;
    }
    e.target.disabled = importSession.disabled = true;
    let added = 0;
    try {
      for (const file of files) {
        message.textContent = 'Adding ' + (added + 1) + ' of ' + files.length + '…';
        await api.post(day,'',file,selection);
        added++;
      }
      filter.value = '';
      selectKind('all');
      await refresh();
      message.textContent = added + (added === 1 ? ' story added' : ' stories added') + ' to this browser.';
    } catch { message.textContent = 'Could not save all files. Check available browser storage.'; await refresh(); }
    finally { e.target.value = ''; e.target.disabled = importSession.disabled = false; }
  };
  const composerUI = window.KoiLiveUI.composer(composer,{
    day,sessions:groups,
    defaultSession:()=>atTime(clock.format(Date.now()))?.from || 'other',
    guidance:()=>api?.preview ? 'Local preview · Only you can see this story.' : 'Stories are public. Only share with permission.',
    onCamera:()=>openCapture(),
    onPost:async(body,file,session)=>{
      if (!api) throw Error('Connecting to stories. Try again in a moment.');
      if (day !== today()) throw Error('Posting has closed for this day.');
      try { await api.post(day,body,file,session); }
      catch { throw Error('Could not post. Check your connection and try again.'); }
    },
    onSuccess:()=>{
      filter.value='';
      selectKind('all');
      strip.scrollLeft=0;
      refresh();
      root.dispatchEvent(new CustomEvent('koi:notice',{detail:'Story shared'}));
    }
  });
  add.onclick = () => { if (day === today()) composerUI.open(); };
  document.querySelectorAll('[data-source]').forEach(button => {
    button.onclick = () => { if (today() === day) composerUI.open(button.dataset.source); };
  });
  const maxMediaSize = 25*1024*1024, still=$('#ld-still'), clip=$('#ld-clip');
  const selectMedia = chosen => composerUI.chooseMedia(chosen);

  function currentStory() {
    const story=playback?.[index];
    if (!story || phase() !== initial || !viewer.open) throw Error('Story unavailable');
    return story;
  }

  function storyFile(story,blob) {
    const extensions={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','video/mp4':'mp4','video/webm':'webm','video/quicktime':'mov'};
    const extension=story.media ? extensions[blob.type] || story.media.path?.split('.').pop() || (story.media.type==='video'?'mp4':'jpg') : 'txt';
    return new File([blob],'Koi26-Day'+day+'-'+story.id+'.'+extension,{type:blob.type});
  }

  function cachedStoryFile(story) {
    if (!story.media) return storyFile(story,new Blob([story.body],{type:'text/plain;charset=utf-8'}));
    const element=frame.querySelector('img,video');
    const blob=downloads.get(element)?.blob;
    return blob?.size ? storyFile(story,blob) : null;
  }

  async function loadStoryFile(story) {
    const cached=cachedStoryFile(story);
    if (cached) return cached;
    let blob;
    if (story.media.path) blob=await api.download(story.media.path);
    else if (story.media.url) {
      const response=await fetch(story.media.url);
      if (!response.ok) throw Error('Media unavailable');
      blob=await response.blob();
    }
    if (!blob?.size || phase() !== initial) throw Error('Media unavailable');
    return storyFile(story,blob);
  }

  async function downloadCurrent() {
    const file=await loadStoryFile(currentStory());
    if (phase() !== initial) throw Error('Story unavailable');
    const url=URL.createObjectURL(file);
    const link=document.createElement('a');
    link.href=url;
    link.download=file.name;
    viewer.append(link);
    try { link.click(); } finally { link.remove(); setTimeout(()=>URL.revokeObjectURL(url),60000); }
  }

  function prepareShare() {
    const story=currentStory();
    // Links always use the guarded story viewer and never the underlying media URL.
    const url=new URL('/live',location.origin);
    url.searchParams.set('day',day);
    url.searchParams.set('story',story.id);
    const label='Koi 26 · Day '+day+' · '+groupOf(story).name;
    return {
      title:label,
      url:url.href,
      text:story.body || label,
      linkText:archive ? label : story.body || label,
      media:!!story.media,
      file:story.media ? cachedStoryFile(story) : null,
      async loadFile(){
        if(currentStory().id !== story.id) throw Error('Story changed');
        const file=await loadStoryFile(story);
        if(currentStory().id !== story.id) throw Error('Story changed');
        return file;
      }
    };
  }
  const viewerUI=window.KoiLiveUI.viewer($('#ld-view-actions'),{
    viewer,onDownload:downloadCurrent,onShare:prepareShare,onRemove:removeCurrent,onPause:togglePause,
    onHold:open=>{menuOpen=open;syncPlayback();},onSound:toggleSound,onClose:closeViewer
  });
  const motionUI=window.KoiLiveUI.motion($('#ld-motion'),root);
  viewer.addEventListener('cancel',event=>{event.preventDefault();closeViewer();});

  // One camera screen, with native capture as a fallback on browsers without live camera access.
  const camera = $('#ld-capture'), cameraPreview = $('#ld-camera-preview');
  const cameraUI=window.KoiLiveUI.camera($('#ld-camera-ui'),{
    onClose:()=>{releaseCamera();motionUI.dismiss(camera); },onFlip:flipCamera,onMode:chooseCameraMode,
    onShutter:pressShutter,onNative:captureNative
  });
  const canCropVideo = typeof HTMLCanvasElement.prototype.captureStream === 'function';
  let facing = 'environment', zoom = 1, zoomedStream, zoomFrame;
  let cameraMode = 'photo', cameraStream, micStream, recorder, recordingTimer;
  let cameraGeneration = 0, cameraBusy = false, cameraFallback = false;
  function releaseCamera() {
    cameraGeneration++;
    clearInterval(recordingTimer);
    if (recorder && recorder.state !== 'inactive') recorder.stop();
    recorder = undefined;
    for (const stream of [cameraStream,micStream]) stream?.getTracks().forEach(track => track.stop());
    stopVideoCrop();
    cameraStream = micStream = undefined;
    cameraPreview.srcObject = null;
    cameraBusy = false;
  }
  function setCameraMode(mode) {
    cameraMode = mode;
    camera.dataset.mode = mode;
    cameraUI.update({mode});
    if (mode === 'video' && !canCropVideo) setZoom(1);
    showZoomValue();
  }
  function showCameraFallback(message) {
    cameraFallback = true;
    cameraUI.update({message,busy:false,flipBusy:false,native:false,showZoom:false});
  }
  function setFacing(value) {
    facing = value;
    camera.dataset.facing = value;
    cameraUI.update({facing:value});
  }
  async function openCamera(previousFacing) {
    releaseCamera();
    cameraFallback = false;
    cameraUI.update({native:false,showZoom:false,busy:true,flipBusy:true,message:'Opening camera…'});
    const generation = cameraGeneration;
    try {
      const facingMode = previousFacing ? {exact:facing} : {ideal:facing};
      const stream = await navigator.mediaDevices.getUserMedia({
        video:{facingMode,width:{ideal:1280},height:{ideal:720}},audio:false
      });
      if (!camera.open || generation !== cameraGeneration) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      cameraStream = stream;
      const actualFacing = stream.getVideoTracks()[0]?.getSettings().facingMode;
      if (actualFacing === 'user' || actualFacing === 'environment') setFacing(actualFacing);
      cameraPreview.srcObject = stream;
      await cameraPreview.play();
      if (!camera.open || generation !== cameraGeneration) return;
      camera.style.setProperty('--camera-ratio',cameraPreview.videoWidth / cameraPreview.videoHeight);
      cameraUI.update({message:'',busy:false,flipBusy:false,native:true});
      showZoomValue();
    } catch {
      if (!camera.open || generation !== cameraGeneration) return;
      if (previousFacing) {
        const unavailable = facing === 'user' ? 'Selfie camera unavailable on this device.' : 'Rear camera unavailable on this device.';
        setFacing(previousFacing);
        await openCamera();
        if (camera.open && !cameraFallback && cameraStream && facing === previousFacing) cameraUI.update({message:unavailable});
      } else {
        releaseCamera();
        showCameraFallback('Use your device camera to capture a photo or video.');
      }
    }
  }
  function openCapture() {
    setFacing('environment');
    setZoom(1);
    setCameraMode('photo');
    camera.dataset.recording = 'false';
    cameraUI.update({recording:false,modeBusy:false});
    camera.showModal();
    openCamera();
  }
  function flipCamera() {
    if (cameraBusy || recorder) return;
    const previous = facing;
    setFacing(facing === 'user' ? 'environment' : 'user');
    if (!cameraFallback) openCamera(previous);
  }
  function captureNative() {
    releaseCamera();
    showCameraFallback('Use your device camera to capture a photo or video.');
    const input = cameraMode === 'photo' ? still : clip;
    input.setAttribute('capture',facing);
    input.value = '';
    input.click();
  }
  for (const input of [still,clip]) input.onchange = () => {
    if (selectMedia(input.files[0]) && camera.open) camera.close();
    else if (input.files.length) cameraUI.update({message:composerUI.getMessage()});
  };
  function chooseCameraMode(mode) {
    if (!cameraBusy && !recorder) setCameraMode(mode);
  }
  function finishCapture(blob, name) {
    if (!blob || !blob.size || blob.size > maxMediaSize) {
      cameraUI.update({message:'That capture is too large. Try a shorter video or use Gallery.'});
      return;
    }
    if (selectMedia(new File([blob],name,{type:blob.type})) && camera.open) camera.close();
    else cameraUI.update({message:composerUI.getMessage()});
  }
  function setZoom(value) {
    zoom = Math.max(1,Math.min(3,Math.round(value * 10) / 10));
    showZoomValue();
    camera.style.setProperty('--camera-zoom',zoom);
  }
  function canZoom() {
    return !!cameraStream && (cameraMode === 'photo' || canCropVideo) && !cameraFallback;
  }
  function showZoomValue() {
    cameraUI.update({zoom,showZoom:zoom !== 1 && canZoom()});
  }

  const pinchDistance = touches => Math.hypot(
    touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY
  );
  let pinch;
  camera.addEventListener('touchstart',event => {
    if (event.touches.length !== 2) return;
    event.preventDefault();
    if (canZoom()) pinch = {distance:pinchDistance(event.touches),zoom};
  },{passive:false});
  camera.addEventListener('touchmove',event => {
    if (event.touches.length !== 2) return;
    event.preventDefault();
    if (pinch?.distance && canZoom()) setZoom(pinch.zoom * pinchDistance(event.touches) / pinch.distance);
  },{passive:false});
  for (const type of ['touchend','touchcancel']) camera.addEventListener(type,() => { pinch = undefined; });

  function captureCanvas() {
    const canvas = document.createElement('canvas');
    const {videoWidth:width,videoHeight:height} = cameraPreview;
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }
  function drawCamera(canvas,context) {
    const {width,height} = canvas;
    const croppedWidth = width / zoom, croppedHeight = height / zoom;
    context.drawImage(cameraPreview,(width-croppedWidth)/2,(height-croppedHeight)/2,croppedWidth,croppedHeight,0,0,width,height);
  }
  function stopVideoCrop() {
    cancelAnimationFrame(zoomFrame);
    zoomedStream?.getTracks().forEach(track => track.stop());
    zoomedStream = undefined;
  }
  function recordingVideoTrack() {
    const rawTrack = cameraStream.getVideoTracks()[0];
    if (!canCropVideo) return rawTrack;
    const canvas = captureCanvas();
    const context = canvas.getContext('2d');
    const draw = () => {
      drawCamera(canvas,context);
      zoomFrame = requestAnimationFrame(draw);
    };
    draw();
    zoomedStream = canvas.captureStream(30);
    return zoomedStream.getVideoTracks()[0];
  }
  function takePhoto() {
    if (!cameraPreview.videoWidth) return;
    const canvas = captureCanvas();
    drawCamera(canvas,canvas.getContext('2d'));
    const generation = cameraGeneration;
    cameraBusy = true;
    cameraUI.update({busy:true});
    canvas.toBlob(blob => {
      if (!camera.open || generation !== cameraGeneration) return;
      cameraBusy = false;
      cameraUI.update({busy:false});
      finishCapture(blob,'koi-photo.jpg');
    },'image/jpeg',0.88);
  }
  async function startRecording() {
    if (!window.MediaRecorder) {
      captureNative();
      return;
    }
    const type = ['video/mp4','video/webm'].find(mime => MediaRecorder.isTypeSupported(mime));
    if (!type) { captureNative(); return; }
    const generation = cameraGeneration;
    cameraBusy = true;
    cameraUI.update({busy:true});
    cameraUI.update({message:'Preparing video…',flipBusy:true,modeBusy:true,native:false});
    try {
      // Request microphone access only when the attendee records a video.
      try {
        const audio = await navigator.mediaDevices.getUserMedia({audio:true});
        if (!camera.open || generation !== cameraGeneration) {
          audio.getTracks().forEach(track => track.stop());
          return;
        }
        micStream = audio;
      } catch {}
      if (!camera.open || generation !== cameraGeneration) return;
      const stream = new MediaStream([recordingVideoTrack(),...(micStream?.getAudioTracks() || [])]);
      const recording = new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:2000000,audioBitsPerSecond:96000});
      recorder = recording;
      const chunks = [];
      let bytes = 0, failed = false;
      recording.ondataavailable = event => {
        if (!event.data.size) return;
        chunks.push(event.data);
        bytes += event.data.size;
        if (bytes >= 24 * 1024 * 1024 && recording.state === 'recording') recording.stop();
      };
      recording.onstop = () => {
        if (!camera.open || generation !== cameraGeneration) return;
        clearInterval(recordingTimer);
        stopVideoCrop();
        micStream?.getTracks().forEach(track => track.stop());
        micStream = recorder = undefined;
        cameraBusy = false;
        camera.dataset.recording = 'false';
        cameraUI.update({busy:false,flipBusy:false,modeBusy:false,native:true,recording:false});
        setCameraMode('video');
        if (failed) {
          cameraUI.update({message:'Recording failed. Use your device camera or try again.'});
          return;
        }
        cameraUI.update({message:''});
        finishCapture(new Blob(chunks,{type}),type === 'video/mp4' ? 'koi-video.mp4' : 'koi-video.webm');
      };
      recording.onerror = () => {
        failed = true;
        if (recording.state !== 'inactive') recording.stop();
        cameraUI.update({message:'Recording failed. Try your device camera.'});
      };
      recording.start(250);
      const started = Date.now();
      camera.dataset.recording = 'true';
      cameraBusy = false;
      cameraUI.update({recording:true,clock:'0:00',message:micStream?'':'Recording without sound',busy:false});
      recordingTimer = setInterval(() => {
        const seconds = Math.floor((Date.now() - started)/1000);
        cameraUI.update({clock:Math.floor(seconds/60) + ':' + String(seconds%60).padStart(2,'0')});
        if (seconds >= 60 && recording.state === 'recording') recording.stop();
      },250);
    } catch {
      if (camera.open && generation === cameraGeneration) {
        stopVideoCrop();
        micStream?.getTracks().forEach(track => track.stop());
        micStream = recorder = undefined;
        cameraBusy = false;
        cameraUI.update({busy:false,flipBusy:false,modeBusy:false,native:true,message:'Recording unavailable. Use your device camera.'});
        cameraFallback = true;
      }
    }
  }
  function pressShutter() {
    if (cameraBusy) return;
    if (recorder?.state === 'recording') {
      cameraUI.update({busy:true});
      recorder.stop();
    } else if (cameraFallback) captureNative();
    else if (cameraMode === 'photo') takePhoto();
    else startRecording();
  }
  camera.addEventListener('cancel',e=>{e.preventDefault();releaseCamera();motionUI.dismiss(camera);});
  camera.onclose = releaseCamera;
  window.addEventListener('pagehide',releaseCamera);
  updateDay();
  setInterval(refresh,15000);
  document.addEventListener('visibilitychange',refresh);
})();
