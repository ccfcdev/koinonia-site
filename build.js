#!/usr/bin/env node
/* KOINONIA EXPERIENCE site builder. node build.js → index.html, k24.html, k25.html, k26.html, <ed>-photos.html (published galleries) */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const SEO = require('./build-shared.js');
/* favicon version: /assets is cached for a year, so bump this whenever tools-favicon.py redraws the icons */
const ICONV = 'koi26-emblem';
const ORIGIN = 'https://koinonia.ccfczambia.org';
const hash = f => crypto.createHash('md5').update(fs.readFileSync(path.join(__dirname, f))).digest('hex').slice(0, 8);
const V = { minimal: hash('css/minimal.css'), css: hash('css/site.css'), js: hash('js/site.js'), fonts: hash('css/fonts.css'), core: hash('css/core.css'), corejs: hash('js/core.js') };
const SETTINGS_URL = 'https://dcqydtkjzgilyjnjyisb.supabase.co/rest/v1/site_settings?select=key,value&site=eq.koinonia';
function loadSettings(defaults){ try { const out = require('child_process').execSync(`curl -s --max-time 6 -H "apikey: sb_publishable_gPig-ePcoJIUnQ4fij6viw_ukAhlifp" "${SETTINGS_URL}"`, { encoding:'utf8' }); const rows = JSON.parse(out); const s = Object.assign({}, defaults); for (const r of rows) if (r.value && r.value.trim()) s[r.key] = r.value; console.log('settings: live'); return s; } catch (e){ console.log('settings: defaults (offline)'); return Object.assign({}, defaults); } }
const S = loadSettings({ k26_when:'18 to 20 December 2026', k26_where:'Lusaka, Zambia', k26_theme:'The RESET', k26_fee:"Announced with the dates. Koi 25' was K200 for Zambian delegates and USD 10 for international delegates.", k26_blurb:'The next gathering of the family. Join us in Lusaka from 18 to 20 December 2026 under the theme The RESET. Tell us you are coming and we will keep you posted.' });
const set = (k, cls='') => `<span data-setting="${k}"${cls ? ' class="' + cls + '"' : ''}>${S[k]}</span>`;
const WA = '260573762913', MAIN = 'https://ccfczambia.org';   // MAIN: the church's main domain once registered
/* Koi 26' dates, fees and venue for the countdown, the FAQ and koi26.ics (see k26Full below) */
const K_MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'], K_DAYS = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const K26 = (() => { const m = String(S.k26_when).match(/(\d{1,2})\s*(?:to|-|and)\s*(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/), mo = m ? K_MONTHS.findIndex(x => x.toLowerCase() === m[3].toLowerCase()) : -1;
  if (mo < 0) console.warn(`k26_when "${S.k26_when}" could not be read as dates; the countdown falls back to 18 to 20 December 2026`);
  const [a, b, y, month] = mo >= 0 ? [+m[1], +m[2], +m[4], mo] : [18, 20, 2026, 11], day = d => new Date(Date.UTC(y, month, d)), at = d => new Date(Date.UTC(y, month, d) - 7200e3).toISOString();
  return { a, b, y, month, start: at(a), end: at(b + 1), days: b - a + 1, span: `${K_DAYS[day(a).getUTCDay()]} to ${K_DAYS[day(b).getUTCDay()]}` }; })();
const FEES = (() => { try { const f = JSON.parse(S.k26_fee_table); if (f.adult && f.child) return f; } catch (e) {}
  return { child_max_age:12, home_country:'Zambia', adult:{ home:'K500', away:'USD 25' }, child:{ home:'K250', away:'USD 10' } }; })();
const VENUE_SHORT = String(S.k26_where).split(',')[0].trim();
const MAPS = `https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(VENUE_SHORT + ', Lusaka, Zambia')}`;
/* Koi 26' as a schema.org Event (k26.html), so Google can show it for searches like "Christian conference Lusaka December".
   Built from the same live settings as the countdown: dates from k26_when, venue from k26_where, prices from k26_fee_table.
   Dates only (no times) because the opening session time is not announced yet. */
const K26_EVENT = (() => {
  const iso = d => `${K26.y}-${String(K26.month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const parts = String(S.k26_where).split(',').map(x => x.trim()).filter(Boolean);
  const street = parts.slice(1).filter(x => !/^(lusaka|zambia)$/i.test(x)).join(', ');
  const price = s => { const k = String(s).match(/^K\s*([\d,.]+)$/i), u = String(s).match(/^USD\s*([\d,.]+)$/i); return k ? ['ZMW', k[1].replace(/,/g, '')] : u ? ['USD', u[1].replace(/,/g, '')] : null; };
  const offer = (label, s) => { const p = price(s); return p && { '@type':'Offer', name:label, price:p[1], priceCurrency:p[0], url:ORIGIN + '/register', availability:'https://schema.org/InStock' }; };
  const kid = FEES.child_max_age || 12, home = FEES.home_country || 'Zambia';
  const offers = [offer(`Adult delegate, ${home} (${kid + 1} and over)`, FEES.adult.home), offer(`Child delegate, ${home} (${kid} and below)`, FEES.child.home),
    offer(`Adult delegate, international (${kid + 1} and over)`, FEES.adult.away), offer(`Child delegate, international (${kid} and below)`, FEES.child.away)].filter(Boolean);
  return { '@context':'https://schema.org', '@type':'Event', name:`Koi 26': ${S.k26_theme} (Koinonia Experience 2026)`, url:ORIGIN + '/k26',
    description:`The annual family conference of Christ Connect Family Church Zambia: ${['one', 'two', 'three', 'four', 'five'][K26.days - 1] || K26.days} days of worship, the Word and fellowship in Lusaka under the theme ${S.k26_theme}. Members, friends and first-time guests are welcome.`,
    startDate:iso(K26.a), endDate:iso(K26.b), eventStatus:'https://schema.org/EventScheduled', eventAttendanceMode:'https://schema.org/OfflineEventAttendanceMode',
    location:{ '@type':'Place', name:parts[0] || 'Lusaka', address:{ '@type':'PostalAddress', ...(street ? { streetAddress:street } : {}), addressLocality:'Lusaka', addressCountry:'ZM' } },
    image:[ORIGIN + '/assets/img/k26-official-cream-v2-1280.webp'],
    organizer:{ '@type':'Organization', name:'Christ Connect Family Church Zambia', url:'https://ccfczambia.org/' },
    performer:{ '@type':'MusicGroup', name:'Worship Connect', url:'https://worship.ccfczambia.org/' },
    superEvent:{ '@type':'EventSeries', name:'Koinonia Experience', url:ORIGIN + '/' },
    ...(offers.length ? { offers } : {}) };
})();
const KJV = r => `https://www.biblegateway.com/passage/?search=${encodeURIComponent(r)}&amp;version=KJV`;
const K26_VERSES = [['Psalm 51:10-12', 'Create in me a clean heart, O God; and renew a right spirit within me.'],
  ['Isaiah 43:18-19', 'Behold, I will do a new thing; now it shall spring forth; shall ye not know it?'],
  ['2 Corinthians 5:17', 'If any man be in Christ, he is a new creature: old things are passed away; behold, all things are become new.']];
const AGES = ['0-6 Years Old', '7-12 Years Old', '13-15 Years Old', '16-20 Years Old', '21-30 Years Old', '31-40 Years Old', '41-50 Years Old', '51-60 Years Old', '61 Years and Older'];
const ICON = {
  back: '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M11 18l-6-6 6-6"/></svg>',
  arrow: '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>',
};
const img = (n, alt, sizes='(min-width:900px) 50vw, 100vw', eager=false) => `<img src="assets/img/${n}-1280.webp" srcset="assets/img/${n}-800.webp 800w, assets/img/${n}-1280.webp 1280w${fs.existsSync(path.join(__dirname, `assets/img/${n}-1920.webp`)) ? `, assets/img/${n}-1920.webp 1920w` : ''}" sizes="${sizes}" alt="${alt}" ${eager ? 'fetchpriority="high"' : 'loading="lazy" decoding="async"'}>`;
const imgP = (n, alt) => `<img src="assets/img/${n}-800.webp" srcset="assets/img/${n}-480.webp 480w, assets/img/${n}-800.webp 800w" sizes="(min-width:900px) 20vw, 50vw" alt="${alt}" loading="lazy" decoding="async">`;

/* ---------- editions (facts from the church's posters and channel; K24 and K26 details are open) ----------
   photos: the edition's photo gallery. `python3 tools-k25-photos.py <key> publish-list names.json` writes <key>-photos.json and
   assets/<key>/{photo,mid,thumb}; the <key>-photos.html page, menu entry and Moments tiles appear once that list has photos.
   days: capture date (EXIF) -> group heading; moments: [original file name, alt] hand-picked for the edition page, each opens in the gallery */
const EDITIONS = {
  k24: { key:'k24', n:'24', title:'Koinonia 24 Experience', when:'21 to 22 December 2024', where:'Ibex Hill, opposite Chainda Legacy Academy, Lusaka', theme:'', status:'past',
    blurb:'Two days in Ibex Hill where the family first gathered under the Koinonia name: worship, the Word, and members sharing preaching, songs, dance, poems and testimonies.',
    videos:[], speakers:[], hero:'k24-hero', gallery:[],
    /* the Drive set came through Photoroom with no capture dates, so k24-photos.json carries story sections (group) instead of days */
    photos:{ json:'k24-photos.json', dir:'assets/k24', prefix:'Koi24', hero:'k24-photos-hero', intro:'Moments from the first Koinonia Experience, 21 and 22 December 2024 at Ibex Hill.', days:{},
      moments:[
        ['Photoroom_021_20250109_010910.jpeg', 'The Koi 24\' family gathered for a group photo in the tent'],
        ['IMG_7933-Photoroom.jpg', 'Two women in pink scarves clapping and singing in worship'],
        ['IMG_8169-Photoroom.jpg', 'A bass player grinning on stage'],
        ['IMG_8292-Photoroom.jpg', 'A young delegate speaking into a microphone from her seat'],
        ['Photoroom_014_20250109_011303.jpeg', 'A leader praying with his arm around a woman'],
        ['DQQV6888.JPG', 'Dancing in front of the stage and the KOINONIA 24 letters'],
        ['Photoroom_013_20250108_121247.jpeg', 'Women dancing together in praise'],
        ['XRLC2909.JPG', 'Young delegates taking a selfie in the evening sun'],
      ] } },
  k25: { key:'k25', n:'25', title:'Koinonia 25 Experience', when:'19 to 21 December 2025', where:'Grace Exploits Event Center, Don Gordon Road (opposite Don Gordon School), Chainama Minestone, Lusaka', theme:'Going Deep and Multiplying', status:'past',
    blurb:'Three days under one roof with the churches of Zambia, Zimbabwe, Malawi and the wider family. Worship Connect led, five leaders taught, and Lusaka sang.',
    cost:'K200 for Zambian delegates, USD 10 for international delegates',
    videos:[
      { id:'Xq1RXcOhWmE', t:'Praise and Worship Medley: Chawama, Hallelujah Hosanna', by:'Worship Connect, K25', img:'worship-2' },
      { id:'wrOzwYRt4yM', t:'Praise Medley: You Are So Good, Bena Ba Suma Kuli Ine', by:'Worship Connect, K25', img:'worship-5' },
    ],
    speakers:[
      ['portrait-katsande','Bishop Farai Katsande','Global Bishop, CCFC International'],
      ['portrait-weston-chewe','Reverend Weston Chewe','Presiding Bishop, CCFC Zambia'],
      ['portrait-francis-chewe','Pastor Francis Chewe','Senior Pastor, CCFC Zambia'],
      ['portrait-nyirenda','Bishop Brain Nyirenda','Presiding Bishop, CCFC Malawi'],
      ['portrait-marodza','Pastor Stephen Marodza','Senior Pastor, CCFC Zimbabwe'],
    ],
    hero:'k25-hero', gallery:['crowd-koinonia','worship-2','worship-3','worship-7','worship-8','worship-6','worship-4'],
    photos:{ json:'k25-photos.json', dir:'assets/k25', prefix:'Koi25', hero:'worship-6', intro:'Moments from Going Deep and Multiplying, 19 to 21 December 2025.',
      days:{ '2025-12-19':'Day 1, Friday 19 December', '2025-12-20':'Day 2, Saturday 20 December', '2025-12-21':'Day 3, Sunday 21 December' },
      moments:[
        ['DSC_3008.JPG', 'The choir in bright jackets singing across the stage'],
        ['DSC_2758.JPG', 'A leader praying over a delegate'],
        ['DSC_2465.JPG', 'Singers leading worship, seen past the stage flowers'],
        ['DSC_2616.JPG', 'A Worship Connect keyboardist playing'],
        ['DSC_3120.JPG', 'A singer kneeling in worship on stage'],
        ['DSC_2865.JPG', 'The hall full of delegates'],
        ['DSC_2507.JPG', 'A worship leader with arms raised on stage'],
        ['DSC_2520.JPG', 'The youth group dancing in praise'],
      ] } },
  k26: { key:'k26', n:'26', title:'Koinonia 26 Experience', when:set('k26_when'), where:set('k26_where'), theme:S.k26_theme ? set('k26_theme') : '', status:'next',
    blurb:set('k26_blurb'), verses:['Psalm 51:10-12', 'Isaiah 43:18-19', '2 Corinthians 5:17'],
    videos:[], speakers:[], hero:'k26-official-cream-v2', gallery:[] },
};
for (const e of Object.values(EDITIONS)) if (e.photos){ const f = path.join(__dirname, e.photos.json); e.photos.list = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : []; }
const PHOTO_EDS = Object.values(EDITIONS).filter(e => e.photos && e.photos.list.length);   // editions whose gallery is published


const KSEO = {
  'register.html': ["Register for Koi 26 | Koinonia Experience", "Register for Koi 26, the Koinonia family conference in Lusaka. Share your contact details, attendance days and conference needs with the church office."],
  'index.html': ["Koinonia Experience | Christian Family Conference, Lusaka", "Koinonia Experience is the annual December family conference of Christ Connect Family Church in Lusaka. Register for Koi 26' and watch Koi 25' worship."],
  'k24.html': ["Koi 24' | Where Koinonia Began | Koinonia Experience", "Koi 24', the first Koinonia Experience, gathered the CCFC family at Ibex Hill, Lusaka, on 21 and 22 December 2024 for worship, the Word and testimonies."],
  'k25.html': ["Koi 25' | Going Deep and Multiplying | Koinonia", "Koi 25', Going Deep and Multiplying, 19 to 21 December 2025 in Lusaka. Watch the Worship Connect sets, meet the five speakers and see the photos."],
  'k26.html': ["Koi 26' | Christian Family Conference, Lusaka, 18 to 20 Dec", "Koi 26', The RESET: 18 to 20 December 2026 in Lusaka. The countdown, venue, delegate fees, theme scriptures and registration for Koinonia Experience 2026."],
  'k25-photos.html': ["Koi 25' Photos | View and Download | Koinonia", "View and download free photos from Koi 25', Going Deep and Multiplying, the Koinonia Experience family conference in Lusaka, December 2025."],
  'k24-photos.html': ["Koi 24' Photos | View and Download | Koinonia", "View and download free photos from Koi 24', the first Koinonia Experience family conference, held at Ibex Hill in Lusaka in December 2024."],
  'k26-archive.html': ["Koi 26 Archive | Koinonia Experience", "The members’ gallery of photos, videos and stories from The RESET in Lusaka."],
  'live.html': ["Koi 26 Live | Koinonia Experience", "Follow all three days of The RESET in Lusaka. Watch the day's stories and share a moment with the Koinonia Experience family."],
  'updates.html': ["Koinonia Updates | News, Videos and Photos", "Announcements, speaker news, videos and photos from every Koinonia Experience conference, posted by the Christ Connect Family Church media team."],
  'dashboard.html': ["Koinonia Dashboard | CCFC", "Koinonia Experience team dashboard."],
  '404.html': ["Page not found | Koinonia Experience", "This page could not be found on the Koinonia Experience website."],
};
const CARD = { 'index.html':'home', 'k24.html':'k24', 'k25.html':'k25', 'k26.html':'k26', 'k25-photos.html':'k25-photos', 'k24-photos.html': fs.existsSync(path.join(__dirname, 'assets/og/k24-photos.jpg')) ? 'k24-photos' : 'k24', 'updates.html':'updates' };
const MENU = [['index.html','Home','The family conference'],['updates.html','Updates','News, videos and photos'],['k26.html',"Koi 26'",'December 2026, register now'],['k25.html',"Koi 25'",'Going Deep and Multiplying'],['k24.html',"Koi 24'",'Where it began, Ibex Hill']]
  .flatMap(m => { const e = EDITIONS[m[0].replace('.html', '')]; return e && PHOTO_EDS.includes(e) ? [m, [`${e.key}-photos.html`, `Koi ${e.n}' photos`, 'View and download']] : [m]; });
function layout(p){
  /* header: the three editions in one menu, and the family's other sites */
  const li = ([f,l]) => `<li><a href="${f}"${f===p.file?' aria-current="page"':''}>${l}</a></li>`;
  const links = li(['index.html','Home']) + SEO.navMenu('editions', 'Editions', [['k26.html', "Koi 26'", 'The RESET, December 2026. Register now'], ['k25.html', "Koi 25'", 'Going Deep and Multiplying'], ['k24.html', "Koi 24'", 'Where it began, Ibex Hill']], { current: p.file })
    + li(['updates.html','Updates']) + SEO.navMenu('sites', 'Our sites', SEO.familySites('koinonia.'), { current: p.file, end: true });
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<script>(()=>{let t;try{t=localStorage.getItem('koinonia:theme')}catch(_){}document.documentElement.dataset.theme=t==='light'||t==='dark'?t:matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';})();</script>
${SEO.headTags({ origin: ORIGIN, file: p.file, title: KSEO[p.file][0], desc: KSEO[p.file][1], noindex: p.noindex, ogImage: ['index.html','k26.html','register.html','live.html'].includes(p.file) ? 'assets/img/k26-official-cream-v2-1280.webp' : 'assets/og/' + (CARD[p.file] || 'default') + '.jpg', ogAlt: (t => t === 'Koinonia Experience' ? t + ' family conference' : t + ', Koinonia Experience family conference')(KSEO[p.file][0].split(' | ')[0]), iconV: ICONV, siteName: 'Koinonia Experience', themeColor: '#0A203D', preloadImage: p.file === 'k26.html' ? '/assets/img/k26-official-cream-v2-1280.webp' : p.file === 'index.html' ? '/assets/img/hero-wc-poster.webp' : null })}
<link rel="preload" href="assets/fonts/BricolageGrotesque-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="css/fonts.css?v=${V.fonts}"><link rel="stylesheet" href="css/site.css?v=${V.css}"><link rel="stylesheet" href="css/core.css?v=${V.core}"><link rel="stylesheet" href="css/minimal.css?v=${V.minimal}">
<script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org','@type':'EventSeries',name:'Koinonia Experience',url:ORIGIN + '/',description:'The annual December family conference of Christ Connect Family Church in Lusaka, Zambia.',organizer:{'@type':'Organization',name:'Christ Connect Family Church Zambia',url:'https://ccfczambia.org/'},location:{'@type':'Place',name:'Lusaka, Zambia',address:{'@type':'PostalAddress',addressLocality:'Lusaka',addressCountry:'ZM'}}})}</script>${p.file === 'index.html' ? `<script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org','@type':'WebSite',name:'Koinonia Experience',alternateName:['Koinonia','Koinonia Experience Lusaka'],url:ORIGIN + '/',publisher:{'@type':'Organization',name:'Christ Connect Family Church Zambia',url:'https://ccfczambia.org/'}})}</script>` : ''}${[].concat(p.jsonld || []).map(j => `<script type="application/ld+json">${JSON.stringify(j)}</script>`).join('')}
${p.stories ? `<link rel="stylesheet" href="css/live.css?v=${hash('css/live.css')}"><script defer src="js/live.js?v=${hash('js/live.js')}"></script>` : ''}
</head>
<body${p.file === 'k26.html' ? ' class="k26-page"' : ''}>
<a class="sr" href="#main">Skip to content</a>
<header class="nav"><div class="wrap">
  <a class="nav__brand" href="index.html" aria-label="Koinonia Experience, home">${klogo()}</a>
  <ul class="nav__links">${links}</ul>
  <div class="row"><span class="nav__account"></span><button class="theme-toggle" type="button" aria-label="Switch to dark mode" aria-pressed="false"><svg class="theme-toggle__moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M20.8 13a9 9 0 0 1-9.8-9.8A9 9 0 1 0 20.8 13Z"/></svg><svg class="theme-toggle__sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></svg></button><a class="btn nav__cta" href="live.html" data-live-link hidden${p.file === 'live.html' ? ' aria-current="page"' : ''}>Live</a><button class="nav__burger" aria-label="Open menu" aria-expanded="false" aria-controls="menu"><i></i><span>Menu</span></button></div>
</div></header>
<div class="menu__veil"></div>
<nav class="menu" aria-label="Site menu" id="menu">
  <div class="menu__top"><a class="nav__brand" href="index.html">${klogo()}</a><button class="menu__close" aria-label="Close menu"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
  <div class="menu__scroll">
    <div class="menu__quick"><a class="mq mq--a" href="live.html" data-live-link hidden><b>Live</b><small>Koi 26 stories</small></a><a class="mq mq--a" href="k26.html#details" data-live-menu-details><b>Conference details</b><small>Koinonia 26</small></a><a class="mq mq--b" href="k25.html#videos"><b>Watch Koi 25'</b><small>Both worship sets</small></a></div>
    <h4 class="menu__h">Pages</h4><ul class="menu__list">${MENU.map(([f,l,t],i) => `<li style="--i:${i}"><a href="${f}"${f===p.file?' aria-current="page"':''}><b>${l}</b><small>${t}</small></a></li>`).join('')}</ul>
    <h4 class="menu__h">Our sites</h4><div class="menu__cards"><a class="mcard mcard--church" href="${MAIN}"><b>CCFC Zambia</b><small>Back to the church website</small></a><a class="mcard mcard--wc" href="https://worship.ccfczambia.org"><b>WORSHIP<i>Connect</i></b><small>The worship team, all videos</small></a></div>
  </div>
  <div class="menu__bottom"><div class="menu__account"></div><a class="menu__wa" href="https://wa.me/${WA}" target="_blank" rel="noopener">WhatsApp the office</a></div>
</nav>
<main id="main">${p.body}</main>
<footer class="foot"><div class="wrap"><div class="foot__top">
  <div class="foot__brand"><a href="index.html" aria-label="Koinonia Experience, home">${klogo('klogo--foot')}</a><p class="foot__tag">Deep in Christ. One in Fellowship. Sent to Multiply.</p><p>Koinonia Experience is the annual family conference of Christ Connect Family Church, every December in Lusaka.</p></div>
  <nav class="foot__cols" aria-label="Footer"><div><h2 class="foot__h">Editions</h2><a href="k26.html">Koi 26'</a><a href="k25.html">Koi 25'</a><a href="k24.html">Koi 24'</a></div>
    <div><h2 class="foot__h">Take part</h2><a href="k26.html#details">Conference details</a><a href="updates.html">Updates</a><a href="k25-photos.html">Photos</a></div>
    <div><h2 class="foot__h">Contact</h2><a href="https://wa.me/${WA}" target="_blank" rel="noopener">WhatsApp the office</a><a href="mailto:info@ccfczambia.org">info@ccfczambia.org</a><a href="${MAIN}">CCFC Zambia</a><a href="https://worship.ccfczambia.org">Worship Connect</a><a href="https://www.youtube.com/@christconnectfamilychurchz7833" target="_blank" rel="noopener">YouTube</a></div></nav>
</div><nav class="legal" aria-label="Legal"><a href="${MAIN}/privacy">Privacy</a><a href="${MAIN}/terms">Terms</a><a href="${MAIN}/faq">FAQ</a><button type="button" data-consent-open>Cookie settings</button><a href="${MAIN}/sitemap">Site map</a><span>&copy; <span class="year"></span> CCFC</span></nav></div></footer>
<script>window.CCFC_CONFIG={supabaseUrl:'https://dcqydtkjzgilyjnjyisb.supabase.co',supabaseKey:'sb_publishable_gPig-ePcoJIUnQ4fij6viw_ukAhlifp'}</script>
<script data-koi-windows="${JSON.stringify(LIVE_LINK_WINDOWS)}" src="js/site.js?v=${V.js}" defer></script>
<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/dist/umd/supabase.min.js" defer></script>
<script>window.CCFC_SITE={key:'koinonia'};window.CCFC_CONFIG=Object.assign(window.CCFC_CONFIG||{supabaseUrl:'https://dcqydtkjzgilyjnjyisb.supabase.co',supabaseKey:'sb_publishable_gPig-ePcoJIUnQ4fij6viw_ukAhlifp'},{chatEndpoint:'https://dcqydtkjzgilyjnjyisb.supabase.co/functions/v1/ministry-chat'})</script>
<script src="js/core.js?v=${V.corejs}" defer></script>
</body></html>`;
}

const videos = list => list.length ? `<div class="vgrid">${list.map(v => `<a href="https://www.youtube.com/watch?v=${v.id}" class="vcard" data-lb="${v.id}" data-title="${v.t}" aria-label="Play: ${v.t}"><div class="ph">${img(v.img,'','(min-width:800px) 50vw, 100vw')}</div><span class="vcard__play" aria-hidden="true">${ICON.play}</span><div class="vcard__meta"><b>${v.t}</b><span>${v.by}</span></div></a>`).join('')}</div>`
  : `<div class="vcard vcard--soon"><div><h3>Videos on the way</h3><p>Recordings from this edition will be added here as the media team uploads them.</p></div></div>`;
const GALT = { 'k25-hero':'Worship Connect singers in bright blazers leading praise at Koinonia 25', 'crowd-koinonia':'Delegates seated together during a Koinonia session', 'worship-1':'Worship Connect singers in white shirts leading praise on stage', 'worship-2':'The worship team singing behind the pulpit under blue lights', 'worship-3':'A worship leader singing with the choir behind him', 'worship-4':'The choir and worship leader in blue stage light, seen from the audience', 'worship-5':'Vocalists and the drummer leading a song on stage', 'worship-6':'The choir dancing on a red-lit stage', 'worship-7':'A keyboard player on a red-lit stage beside the Koinonia screen', 'worship-8':'The choir singing on stage during an evening session' };
const gallery = list => list.length ? `<div class="gal">${list.map(n => `<div class="ph">${img(n, GALT[n] || 'A moment from Koinonia','(min-width:800px) 25vw, 50vw')}</div>`).join('')}</div>`
  : `<div class="empty"><h3>Photos on the way</h3><p>Photographs from this edition will be added here after the conference.</p></div>`;
const closeBlock = () => `<section class="close"><div class="bg">${img('worship-4','', '100vw')}</div><div class="wrap"><h2>Come home<br>this December.</h2><p>Koinonia is where the family remembers it is one body. Whether you belong to a CCFC church or you are curious, there is a seat for you at Koi 26'.</p><div class="row"><a class="btn" href="k26.html#details">Conference details</a><a class="btn btn--ghost" href="${MAIN}">Visit CCFC Zambia</a></div></div></section>`;


const K26FAQ = [
  ['Who can come to Koinonia?', "Everyone is welcome: members, friends and first-time guests from every CCFC church in Zambia, Zimbabwe, Malawi and the wider family."],
  ["When and where is Koi 26?", `Koi 26 runs from ${K26.span}, ${S.k26_when}, at ${S.k26_where}. Its theme is ${S.k26_theme}, from Psalm 51:10-12, Isaiah 43:18-19 and 2 Corinthians 5:17.`],
  ['How much does it cost?', `Delegates from ${FEES.home_country}: ${FEES.adult.home} for adults (${FEES.child_max_age + 1} and over) and ${FEES.child.home} for children (${FEES.child_max_age} and under). International delegates: ${FEES.adult.away} for adults and ${FEES.child.away} for children. Registration is confirmed once the fee is paid.`],
  ["I am travelling from Zimbabwe, Malawi or another country. Which fee do I pay?", `The international fee: ${FEES.adult.away} for adults and ${FEES.child.away} for children. International delegates are those travelling from outside ${FEES.home_country}. Delegates travelling from anywhere within ${FEES.home_country}, Lusaka or out of town, pay the ${FEES.home_country} fee.`],
  ['Can I register my children?', "Yes. Koinonia is a family conference. Fill in the form for each child and choose their age range."],
  ['Can I come for just one or two days?', "Yes. The registration form asks which days you will attend: Day 1, Day 2, Day 3 or all three. Register once and choose the days you can make."],
  ['Can I take part by preaching, singing or performing?', "Yes. Choose Yes on the form and tell us what you would like to share. Slots are limited and the organisers will confirm."],
  ['How do I know my registration went through?', "You get a registration number on the page straight away, and a confirmation email with the delegate fee that applies to you. The email confirms your registration, not payment."],
  ['What does Koinonia mean?', "Koinonia is the New Testament Greek word for fellowship: sharing life together, not just a room. \"They devoted themselves to the apostles' teaching and to fellowship\" (Acts 2:42). Once a year the churches of the CCFC family gather in Lusaka to remember that they are one body."],
  ['Who do I ask if I have a question?', "WhatsApp the church office on +260 573 762 913, call +260 772 890 854, or email info@ccfczambia.org."],
];
const k26Faq = () => `<section class="sec" id="faq" style="padding-top:0"><div class="wrap"><div class="kfaq"><div><h2 class="mt-1">Before you<br>register.</h2><p class="lede mt-1">The things people ask the office most about Koinonia.</p></div><div class="kfaq__list">${K26FAQ.map(([q, a]) => `<details class="kfaq__item"><summary>${q.replace(/Koi 2(\d)/g, "Koi 2$1'")}<span aria-hidden="true">${ICON.arrow}</span></summary><p>${a.replace(/Koi 2(\d)/g, "Koi 2$1'")}</p></details>`).join('')}</div></div></div></section>`;

/* brand lockups traced from the 2026 brand kit (assets/logo/koinonia-*.svg): gold crescent + KOINONIA (Bebas Neue) + Experience script */
const klogo = (cls = 'klogo--nav') => `<img class="klogo ${cls}" src="assets/logo/koinonia-horizontal-ink.svg" alt="Koinonia Experience" width="350" height="94" decoding="async">`;
const kstack = (eager) => `<img class="klogo klogo--stack" src="assets/logo/koinonia-stacked-ink.svg" alt="Koinonia Experience" width="352" height="247"${eager ? ' fetchpriority="high"' : ' decoding="async"'}>`;
const TAGLINE = '<span class="tagline"><span>Deep in Christ.</span><i></i><span>One in Fellowship.</span><i></i><span>Sent to Multiply.</span></span>';
const PILLARS = [
  ['Christ-centred encounter', 'Deepening our relationship with Jesus Christ.', '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M32 14v34M23 25h18"/><path d="M32 4v4M12 12l3 3M52 12l-3 3M6 30h4M54 30h4M14 54l3-3M50 54l-3-3M32 56v4"/><path d="M20 44c3 6 8 9 12 9s9-3 12-9"/></svg>'],
  ['Authentic fellowship', 'Growing together in love, unity and community.', '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="32" cy="18" r="7"/><circle cx="16" cy="24" r="5"/><circle cx="48" cy="24" r="5"/><path d="M20 48a12 12 0 0 1 24 0v6H20zM6 50a10 10 0 0 1 12-9M58 50a10 10 0 0 0-12-9"/></svg>'],
  ['Biblical formation', 'Being equipped through the Word for life and ministry.', '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M32 18c-6-5-14-6-24-4v34c10-2 18-1 24 4 6-5 14-6 24-4V14c-10-2-18-1-24 4z"/><path d="M32 18v34"/></svg>'],
  ['Missional multiplication', "Sent out to make disciples and expand God's Kingdom.", '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="32" cy="32" r="24"/><path d="M20 38c2-9 9-14 18-14h6"/><path d="M38 17l8 7-8 7"/></svg>'],
];
const pillarsSection = () => `<section class="pillars"><div class="wrap"><div class="sec__head"><div><h2>Deep in Christ. One in Fellowship. Sent to Multiply.</h2></div></div>
  <div class="pillars__grid">${PILLARS.map(([t, d]) => `<div class="pillar"><h3>${t}</h3><p>${d}</p></div>`).join('')}</div></div></section>
<section class="purpose"><div class="wrap purpose__grid"><div><h2>To encounter Christ deeply, live in fellowship genuinely, be formed biblically, and multiply faithfully.</h2></div>
  <div class="purpose__side"><div><h3>Our promise</h3><p>Every participant leaves spiritually renewed, relationally strengthened, biblically equipped and missionally activated to impact the world.</p></div><div><h3>Biblical foundation</h3><ul><li><a href="https://www.biblegateway.com/passage/?search=Acts%202%3A42-47&amp;version=NKJV" target="_blank" rel="noopener">Acts 2:42-47</a></li><li><a href="https://www.biblegateway.com/passage/?search=1%20John%201%3A3&amp;version=NKJV" target="_blank" rel="noopener">1 John 1:3</a></li><li><a href="https://www.biblegateway.com/passage/?search=Philippians%202%3A1-2&amp;version=NKJV" target="_blank" rel="noopener">Philippians 2:1-2</a></li><li><a href="https://www.biblegateway.com/passage/?search=2%20Timothy%202%3A2&amp;version=NKJV" target="_blank" rel="noopener">2 Timothy 2:2</a></li><li><a href="https://www.biblegateway.com/passage/?search=John%2015%3A4-5&amp;version=NKJV" target="_blank" rel="noopener">John 15:4-5</a>, <a href="https://www.biblegateway.com/passage/?search=John%2015%3A16&amp;version=NKJV" target="_blank" rel="noopener">16</a></li></ul></div></div></div></section>`;

const moments = e => { const P = e.photos, tiles = P.moments.map(([src, alt]) => [P.list.find(p => p.src === src), alt]).filter(([p]) => p);
  return tiles.length ? `<div class="gal gal--photos">${tiles.map(([p, alt]) => `<a class="ph" href="${e.key}-photos.html?photo=${p.id}" aria-label="${alt}, open in the photo gallery"><img src="${P.dir}/mid/${p.id}.webp" srcset="${P.dir}/thumb/${p.id}.webp 520w, ${P.dir}/mid/${p.id}.webp 1000w" sizes="(min-width:800px) 25vw, 50vw" alt="${alt}" loading="lazy" decoding="async"></a>`).join('')}</div>` : ''; };
/* a scripture reference that opens the passage on Bible Gateway (NKJV) in a new tab */
const vref = r => `<a href="https://www.biblegateway.com/passage/?search=${encodeURIComponent(r)}&amp;version=NKJV" target="_blank" rel="noopener">${r}</a>`;
/* ---------- Koi 26' countdown (k26Full on the Koi 26' page, k26Compact in the home page's Coming up; js/site.js countdown())
   Everything comes from the live Site text settings: the dates from k26_when, the venue from k26_where, the theme from
   k26_theme and the fees from k26_fee_table. The office can change them without a deploy: core.js applySettings() updates
   the [data-setting] text, site.js re-reads the dates every second and redraws the fee table when k26_fee_table changes.
   The clock counts to midnight in Lusaka (UTC+2) on the opening day, then shows the day number, then a thank-you. */
/* the edition after this one: the weekend before Christmas next year (Friday to Sunday, the last Sunday on or before 24 December) */
const NEXT = (() => { const y = K26.y + 1, sun = 24 - new Date(Date.UTC(y, 11, 24)).getUTCDay();
  return { name: `Koi ${String(y % 100).padStart(2, '0')}'`, when: `Friday ${sun - 2} to Sunday ${sun} December ${y}` }; })();
const k26Clock = (show = 'before', p = '', label = "Time until Koi 26' begins") => `<div class="k26cd__clock" role="timer" aria-label="${label}" data-show="${show}" data-no-edit>${[['d','Days'],['h','Hours'],['m','Minutes'],['s','Seconds']].map(([k, l]) => `<span class="k26cd__unit"><b data-cd="${p}${k}">00</b><small>${l}</small></span>`).join('')}</div>`;
const k26Attrs = () => `data-countdown data-start="${K26.start}" data-end="${K26.end}" data-days="${K26.days}" data-phase="before"`;
const k26Fees = () => `<table class="k26cd__fees" data-no-edit><thead><tr><th scope="col"><span class="sr-only">Delegates from</span></th><th scope="col">Adults<small data-fee="adult-age">${FEES.child_max_age + 1} and over</small></th><th scope="col">Children<small data-fee="child-age">${FEES.child_max_age} and under</small></th></tr></thead>
<tbody><tr><th scope="row" data-fee="home-country">${FEES.home_country}</th><td data-fee="adult-home">${FEES.adult.home}</td><td data-fee="child-home">${FEES.child.home}</td></tr><tr><th scope="row">International</th><td data-fee="adult-away">${FEES.adult.away}</td><td data-fee="child-away">${FEES.child.away}</td></tr></tbody></table>
<script type="application/json" data-setting="k26_fee_table">${JSON.stringify(FEES)}</script>`;
const k26Compact = () => `<div class="k26cd k26cd--compact" ${k26Attrs()}><span class="k26cd__label"><span data-show="before">Koi 26' begins in</span><span data-show="live">Koi 26' is on now</span><span data-show="after">Koi 26' has ended. <span data-cd="next-name">${NEXT.name}</span> begins in</span></span>
  <p class="k26cd__daybig" data-show="live" data-no-edit>Day <span data-cd="dayword">One</span></p>${k26Clock('before after', '', 'Countdown')}</div>`;
const k26Full = () => `<section class="k26cd k26cd--full" id="details" aria-labelledby="k26cd-title" ${k26Attrs()}><div class="wrap">
  <div class="k26cd__top">
    <div class="k26cd__head">
      <h2 id="k26cd-title"><span data-show="before">Counting down to The RESET</span><span data-show="live">Koi 26' is on now</span><span data-show="after">Koi 26' has ended</span></h2>
      <p class="k26cd__when" data-show="before live">${set('k26_when')}<span class="k26cd__span" data-cd="span">${K26.span}, ${K26.days} days in Lusaka</span></p>
      <p class="k26cd__when" data-show="after">Thank you for coming to The RESET.<span class="k26cd__span">Photos and videos from Koi 26' will be on <a href="updates.html">Updates</a>.</span></p></div>
    ${k26Clock()}
    <div class="k26cd__day" data-show="live" data-no-edit><b>Day <span data-cd="dayword">One</span></b><small>of <span data-cd="daystotal">three</span>. Come as you are, and bring someone with you.</small></div>
  </div>
  <div class="k26cd__next" data-show="after">
    <div><h3><span data-cd="next-name">${NEXT.name}</span> begins in</h3>
      <p class="k26cd__when"><span data-cd="next-when">${NEXT.when}</span><span class="k26cd__span">The weekend before Christmas, in Lusaka</span></p></div>
    ${k26Clock('after', 'n', 'Time until the next Koinonia begins')}
  </div>
  <div class="k26cd__grid" data-show="before live">
    <div class="k26cd__item"><b>Where</b><p>${set('k26_where')}</p><a class="k26cd__link" href="${MAPS}" target="_blank" rel="noopener">Get directions</a></div>
    <div class="k26cd__item"><b>Delegate fees</b>${k26Fees()}<small>Zambia delegates include Lusaka-based and out-of-town participants travelling within Zambia. International delegates travel from outside Zambia. Registration is confirmed once your fee is paid.</small></div>
    <div class="k26cd__item k26cd__item--theme"><b>The theme</b><p class="k26cd__theme">${set('k26_theme')}</p>
      <ul class="k26cd__verses">${K26_VERSES.map(([r, q]) => `<li><q>${q}</q><a href="${KJV(r)}" target="_blank" rel="noopener">${r}</a></li>`).join('')}</ul></div>
    <div class="k26cd__item"><b>Worship</b><p>Worship Connect, the CCFC Zambia praise and worship team, leads worship at Koi 26'.</p><a class="k26cd__link" href="https://worship.ccfczambia.org">Meet the team</a></div>
    <div class="k26cd__item"><b>Who</b><p>Members, friends and first-time guests from every CCFC church, with their families.</p><small>Zambia, Zimbabwe, Malawi and the wider family. Register each child too.</small></div>
  </div>
  <div class="row k26cd__actions" data-show="before live"><a class="btn" href="register.html">Register for Koi 26'</a><a class="btn btn--ghost" href="koi26.ics" download>Add to calendar</a><a class="btn btn--ghost" href="https://wa.me/${WA}" target="_blank" rel="noopener">WhatsApp the office</a></div>
</div></section>`;
const k26Banner = (eager=false) => img('k26-official-cream-v2', 'Official Koinonia 26 Experience banner with the CCFC logo, gold crescent, worshippers and Lusaka skyline. 18 to 20 December 2026.', '(min-width:1000px) 65vw, 100vw', eager);
const k26Hero = (upcoming=false) => `<section class="k26-banner ${upcoming ? 'k26-banner--upcoming' : ''}" aria-labelledby="k26-title" ${upcoming ? 'id="coming-up"' : ''}><div class="wrap k26-banner__grid">
  <div class="k26-banner__intro"><${upcoming ? 'h2' : 'h1'} id="k26-title">Koinonia 26' Experience</${upcoming ? 'h2' : 'h1'}></div>
  <a class="k26-banner__art" href="assets/img/k26-official-cream-v2.png" aria-label="Open the official Koinonia 26 banner">${k26Banner(!upcoming)}</a>
  <div class="k26-banner__copy"><div><h2>The RESET</h2><p>Deep in Christ. One in fellowship. Sent to multiply.</p></div>
  <div class="k26-banner__booking">${upcoming ? k26Compact() : ''}<p class="k26-banner__date">${set('k26_when')}<br><span>Lusaka, Zambia</span></p><div class="row"><a class="btn" href="k26.html#details">Conference details</a><a class="btn btn--ghost" href="program.html">View the program</a></div></div></div>
</div></section>`;
function editionPage(e){
  const metaRows = [['When', e.when], ['Where', e.where], e.theme ? ['Theme', `"${e.theme}"`] : null, e.verses ? ['Theme scriptures', e.verses.map(vref).join(', ')] : null, e.cost ? ['Delegate fee', e.cost] : null].filter(Boolean);
  const P = PHOTO_EDS.includes(e) ? e.photos : null;
  const heroMarkup = e.status === 'next' ? k26Hero() : `<section class="hero hero--short"><div class="hero__media">${img(e.hero,'', '100vw', true)}</div><div class="hero__scrim"></div>
  <div class="wrap"><div class="hero__copy">
    
    ${e.status === 'next' && e.theme
      ? `<h1 class="klock mt-1"><span class="sr-only">Koinonia ${e.n}': ${e.theme}</span>${kstack(true)}<span class="klock__side" aria-hidden="true"><span class="klock__year">20${e.n}</span><span class="klock__theme">${e.theme}</span></span></h1>`
      : `<h1 class="hero__k mt-1">KOINONIA ${e.n}' Experience</h1>${e.theme ? `<div class="hero__theme"><small>Theme</small>${e.theme}</div>` : ''}`}
    <p>${e.blurb}</p>
    <div class="row">${e.status==='next' ? `<a class="btn" href="k26.html#details">Conference details</a>` : (e.videos.length ? `<a class="btn" href="#videos">Watch the worship</a>` : P ? `<a class="btn" href="${e.key}-photos.html">See the photos</a>` : '')}<a class="btn btn--ghost" href="#details">Details</a></div>
  </div>
  ${e.status === 'next' ? '' : `<div class="hero__meta">${metaRows.slice(0,3).map(([k,v]) => `<div><b>${k}</b><span>${v}</span></div>`).join('')}</div>`}</div>
</section>`;
  return { file:`${e.key}.html`, title:e.title, og:e.hero, desc:`${e.title}: ${e.when}, ${e.where}. ${e.blurb}`.replace(/<[^>]+>/g, ''),
    body:`
${heroMarkup}
${e.status === 'next' ? k26Full() : `<section class="sec" id="details"><div class="wrap"><h2>The details</h2><div class="details mt-2">
  ${metaRows.map(([k,v]) => `<div class="detail"><b>${k}</b><p>${v}</p></div>`).join('')}
  <div class="detail"><b>Who</b><p>Members, friends and first-time guests from every CCFC church<small>Zambia, Zimbabwe, Malawi and the wider family</small></p></div>
</div></div></section>`}
${e.speakers.length ? `<section class="sec" style="padding-top:0"><div class="wrap"><h2 class="mb-2">Who taught</h2><div class="speakers">${e.speakers.map(([i,n,r]) => `<div class="spk"><div class="ph">${imgP(i,n)}</div><b>${n}</b><span>${r}</span></div>`).join('')}</div></div></section>` : ''}
<section class="sec" id="videos" style="padding-top:0"><div class="wrap"><h2 class="mb-2">Watch</h2>${videos(e.videos)}</div></section>
<section class="sec" style="padding-top:0"><div class="wrap"><div class="sec__head"><h2>Moments</h2>${P ? `<a class="btn btn--ghost" href="${e.key}-photos.html">See and download ${P.list.length} photos</a>` : ''}</div>${(P && moments(e)) || gallery(e.gallery)}</div></section>
${e.status==='next' ? k26Faq() : ''}
${closeBlock()}`, ...(e.status==='next' ? { jsonld: [{ '@context':'https://schema.org', '@type':'FAQPage', mainEntity: K26FAQ.map(([q, a]) => ({ '@type':'Question', name:q, acceptedAnswer:{ '@type':'Answer', text:a } })) }, ...(e.key === 'k26' ? [K26_EVENT] : [])] } : {}) };
}

const home = { file:'index.html', title:'Home', og:'worship-1', desc:'Koinonia Experience is the annual family conference of Christ Connect Family Church, held in Lusaka, Zambia every December. Editions Koi 24\', Koi 25\' and the upcoming Koi 26\'.',
  body:`
<section class="video-hero" aria-labelledby="home-title"><div class="video-hero__frame"><video autoplay id="koi-hero-video" muted loop playsinline preload="none" poster="assets/img/hero-wc-poster.webp" aria-label="Worship Connect leading praise at Koinonia" data-hd="assets/img/hero-1080-v3.mp4" data-uhd="assets/img/hero-4k-v3.mp4"></video></div><div class="wrap">
  <h1 id="home-title">One family, deep in Christ.</h1>
  <p class="video-hero__intro">Three days of worship, the Word and fellowship.<br>Come home to Lusaka. Go out ready to multiply.</p>
  <div class="row video-hero__actions"><a class="btn" href="live.html" data-live-link hidden>Live</a><a class="link" href="k26.html#details">Conference details</a></div>
  <button class="video-hero__toggle" type="button" aria-controls="koi-hero-video" aria-label="Play worship video">Play video <span aria-hidden="true">▶</span></button>
  <div class="video-hero__caption"><span>Worship, fellowship and a family sent to multiply.</span><span>18 to 20 December 2026, Lusaka</span></div>
</div></section>
${k26Hero(true)}
${pillarsSection()}
<section class="sec"><div class="wrap"><h2 class="mb-2">Every Koinonia Experience</h2><div class="eds2">
  ${['k26','k25','k24'].map(k => { const e = EDITIONS[k], next = e.status === 'next';
    return `<a class="ed2${next ? ' ed2--next' : ''}" href="${k}.html"><div class="ed2__media">${next ? k26Banner() : img(e.hero, '', '(min-width:900px) 33vw, 100vw')}<span class="pill${next ? ' pill--orange' : ''}">${next ? 'Next' : 'Past'}</span></div>
    <div class="ed2__body"><span class="ed2__when">${e.when}</span><h3 class="ed2__k">Koi ${e.n}'</h3><p class="ed2__t">${e.theme ? `"${e.theme}"` : 'Where Koinonia began'}</p><p class="ed2__where">${next ? VENUE_SHORT : e.where.split(',')[0]}</p><span class="link">${next ? 'Details and registration' : `Open Koi ${e.n}'`}</span></div></a>`; }).join('')}
</div></div></section>
<section class="sec"><div class="wrap"><h2>What Koinonia<br>means</h2><p class="lede mt-1">Koinonia is the New Testament word for fellowship: sharing life, not just a room. "They devoted themselves to the apostles' teaching and to fellowship." Acts 2:42. The conference exists so that churches spread across borders remember they are one body, go deep in the Word together, and go home to multiply.</p></div></section>
<section class="sec" style="padding-top:0"><div class="wrap"><h2 class="mb-2">From Koi 25'</h2>${videos(EDITIONS.k25.videos)}</div></section>
${closeBlock()}` };


const updates = { file:'updates.html', title:'Updates', og:'worship-3', desc:'Koinonia Experience updates: announcements about the next conference, speaker news, videos and photos from past editions, posted by the church media team.',
  body:`
<section class="hero hero--short"><div class="hero__media">${img('worship-3','', '100vw', true)}</div><div class="hero__scrim"></div><div class="wrap"><div class="hero__copy"><h1 class="hero__k">Koinonia updates</h1><p>Announcements about Koi 26', speaker news, and videos and photos from every edition, as the media team posts them. Sign in to react and comment.</p></div></div></section>
<section class="sec" id="feed" data-site="koinonia" style="padding-top:clamp(40px,6vw,70px)"><div class="wrap"><div class="feed__grid">
  <div><div class="feed__filters mb-2"></div><div class="feed__composer"></div><div class="feed__list mt-2"></div></div>
  <aside class="feed__side">
    <div class="side"><h3>Koi 26', ${set('k26_when')}</h3><p>The theme is <b>${set('k26_theme')}</b>: Psalm 51:10-12, Isaiah 43:18-19 and 2 Corinthians 5:17.</p><a class="btn" href="k26.html#details">Conference details</a></div>
    <div class="side"><h3>Watch Koi 25'</h3><p>Both Worship Connect sets from Koi 25' are up.</p><a class="link" href="k25.html#videos">Watch the sets</a></div>
    <div class="side" data-guest><h3>Join the conversation</h3><p>One free account works on the church site, Koinonia and Worship Connect.</p><button class="btn btn--ghost" data-auth="up">Create account</button></div>
  </aside></div></div></section>` };
const dashboard = { file:'dashboard.html', title:'Dashboard', og:'worship-1', desc:'Koinonia Experience team dashboard.', noindex:true, body:`
<section class="sec" id="dashboard" style="padding-top:calc(var(--nav-h) + clamp(40px,6vw,80px))"><div class="wrap">
  <div class="dash__gate"></div>
  <div class="dash__app" hidden><div class="dash__head"></div><div class="dash__stats"></div><div class="dash__tabs"></div><div class="dash__panel"></div></div>
</div></section>` };

/* <ed>-photos.html: js/site.js photos() reads the list, image folder, download names and day headings from the grid's data attributes */
const photosPage = e => { const P = e.photos, file = `${e.key}-photos.html`; return { file, title:`Koi ${e.n}' photos`, og:'worship-1', desc:KSEO[file][1],
  body:`
<section class="hero hero--short phx__hero"><div class="hero__media">${img(P.hero,'', '100vw', true)}</div><div class="hero__scrim"></div>
  <div class="wrap"><div class="hero__copy">
    <a class="phx__back" href="${e.key}.html">${ICON.back} Koi ${e.n}'</a>
    <h1 class="hero__k mt-1">KOI ${e.n}' photos</h1>
    <p>${P.intro} Tap any photo to see it large and download it.</p>
    <div class="row phx__dl" data-zips></div>
  </div></div>
</section>
<section class="sec phx" style="padding-top:clamp(28px,4vw,48px)"><div class="wrap">
  <div class="phx__bar"><p class="phx__count" aria-live="polite">Loading photos</p><p class="phx__fine">Free for personal and church use. Please credit CCFC Zambia. <a href="${MAIN}/terms#photos">Photo terms</a></p></div>
  <div class="phx__grid" data-photos="${P.json}" data-dir="${P.dir}" data-prefix="${P.prefix}" data-name="Koi ${e.n}'" data-days="${SEO.esc(JSON.stringify(P.days))}"></div>
  <noscript><p>Turn on JavaScript to browse the photos, or download them all using the buttons above.</p></noscript>
</div></section>
${closeBlock()}` }; };
const notFound = { file:'404.html', title:'Page not found', og:'worship-1', noindex:true, desc:KSEO['404.html'][1],
  body:`
<section class="sec nf" style="padding-top:calc(var(--nav-h) + clamp(40px,6vw,90px))"><div class="wrap">
  <span class="pill">Error 404</span>
  <h1 class="hero__k mt-1" style="font-size:clamp(3rem,10vw,7rem)">Lost in Lusaka</h1>
  <p class="lede mt-1">This page does not exist, or it has moved. Everything about Koinonia is one tap away.</p>
  <div class="row mt-2"><a class="btn" href="index.html">Koinonia home</a><a class="btn btn--ghost" href="k26.html#details">Conference details</a></div>
  <ul class="nf__links mt-3">
    <li><a href="k26.html"><b>Koi 26'</b><span>December 2026, register now</span></a></li>
    <li><a href="k25.html"><b>Koi 25'</b><span>Videos and speakers</span></a></li>
    ${PHOTO_EDS.slice().reverse().map(e => `<li><a href="${e.key}-photos.html"><b>Koi ${e.n}' photos</b><span>View and download</span></a></li>`).join('\n    ')}
    <li><a href="updates.html"><b>Updates</b><span>News from the team</span></a></li>
    <li><a href="${MAIN}"><b>CCFC Zambia</b><span>The church website</span></a></li>
  </ul>
</div></section>` };
const registration = (() => { const e = EDITIONS.k26; return { file:'register.html', title:'Register for Koi 26', desc:'Register for the Koinonia Experience family conference.', body:`<section class="sec" id="register" style="padding-top:calc(var(--nav-h) + 70px)"><div class="wrap">
  <div class="reg__intro"><h1>Register for<br>Koi ${e.n}'.</h1>
    <p class="lede mt-1">Join the family this December. Fields marked * are required. Email is optional; add it if you would like a confirmation.</p></div>
  <div class="reg__layout">
    <aside class="reg__aside">
      <div class="reg__fact"><b>Dates</b><span data-setting="k26_when">${S.k26_when}</span></div>
      <div class="reg__fact"><b>Venue</b><span data-setting="k26_where">${S.k26_where}</span></div>
      <div class="reg__fact"><b>Delegate fee</b><span data-setting="k26_fee">${S.k26_fee}</span></div>
      <div class="reg__fact"><b>Questions</b><span><a href="https://wa.me/${WA}?text=${encodeURIComponent("Hello, I need help registering for Koi 26'.")}" target="_blank" rel="noopener">WhatsApp the office</a> or email ccfczambia@gmail.com</span></div>
    </aside>
    <form class="reg" data-edition="${e.key}" novalidate>
      <div class="reg__intro"><h2>Your place in the family.</h2><p>Complete the four sections below. Required fields are marked with an asterisk.</p></div>
      <nav class="reg__sections" aria-label="Registration sections">${['About you','Contact','Conference','Other details'].map((label,i)=>`<a href="#reg-section-${i+1}">${label}</a>`).join('')}</nav>
      <fieldset class="reg__step" id="reg-section-1"><legend>About you</legend>
        <div class="reg__row reg__row--3"><div class="field"><label for="r-first">First name <em>*</em></label><input id="r-first" name="first" required autocomplete="given-name"></div><div class="field"><label for="r-middle">Middle name</label><input id="r-middle" name="middle" autocomplete="additional-name"></div><div class="field"><label for="r-sur">Surname <em>*</em></label><input id="r-sur" name="surname" required autocomplete="family-name"></div></div>
        <div class="reg__row"><div class="field"><span class="field__label">Sex <em>*</em></span><div class="reg__choices"><label><input type="radio" name="gender" value="Male" required><span>Male</span></label><label><input type="radio" name="gender" value="Female"><span>Female</span></label></div></div>
          <div class="field"><label for="r-age">Age range <em>*</em></label><select id="r-age" name="age" required><option value="">Select</option>${AGES.map(a => `<option>${a}</option>`).join('')}</select></div></div>
      </fieldset>
      <fieldset class="reg__step" id="reg-section-2"><legend>Where to reach you</legend>
        <div class="reg__row"><div class="field"><label for="r-addr">Physical address <em>*</em></label><input id="r-addr" name="address" required autocomplete="street-address" placeholder="Area and town"></div><div class="field"><label for="r-country">Country of residence <em>*</em></label><input id="r-country" name="country" required autocomplete="country-name" value="Zambia"></div></div>
        <div class="reg__row"><div class="field"><label for="r-phone">Contact number <em>*</em></label><input id="r-phone" name="phone" required minlength="5" maxlength="40" type="tel" autocomplete="tel" placeholder="+260 97 ..."></div><div class="field"><label for="r-email">Email (optional)</label><input id="r-email" name="email" maxlength="254" type="email" autocomplete="email" placeholder="you@example.com"></div></div>
        <div class="field"><label for="r-whatsapp">WhatsApp number (optional)</label><input id="r-whatsapp" name="whatsapp" minlength="5" maxlength="40" type="tel" autocomplete="off" placeholder="+260 97 ..." aria-describedby="r-whatsapp-help"><small id="r-whatsapp-help">If your WhatsApp number is the same as your contact number, tick the box below.</small></div><label class="reg__same"><input type="checkbox" name="same_whatsapp"> My contact number is also my WhatsApp number</label>
      </fieldset>
      <fieldset class="reg__step" id="reg-section-3"><legend>At the conference</legend>
        <div class="field"><span class="field__label">Are you taking part by sharing a talent? <em>*</em></span><small>Preaching, singing, dancing, a poem, a testimony. Limited slots.</small><div class="reg__choices"><label><input type="radio" name="participation" value="Yes" required><span>Yes, I want to take part</span></label><label><input type="radio" name="participation" value="No"><span>No, just attending</span></label></div></div>
        <div class="field"><label for="r-detail">If taking part, what will you do?</label><input id="r-detail" name="detail" placeholder="Optional"></div>
        <div class="field"><span class="field__label">Which days will you attend? <em>*</em></span><div class="reg__choices"><label><input type="checkbox" name="days" value="Day 1"><span>Day 1</span></label><label><input type="checkbox" name="days" value="Day 2"><span>Day 2</span></label><label><input type="checkbox" name="days" value="Day 3"><span>Day 3</span></label><label><input type="checkbox" name="days" value="All Three"><span>All three days</span></label></div></div>
      </fieldset>
      <fieldset class="reg__step" id="reg-section-4"><legend>Anything else</legend>
        <div class="field"><label for="r-diet">Any dietary restrictions? <em>*</em></label><input id="r-diet" name="dietary" required placeholder="None, or the foods you do not eat"></div>
        <div class="field"><label for="r-exp">What is your expectation at Koi ${e.n}' Experience? <em>*</em></label><textarea id="r-exp" name="expectation" rows="3" required></textarea></div>
      </fieldset>
      <div class="reg__submit"><button class="btn" type="submit">Register for Koi ${e.n}'</button><span class="reg__status" aria-live="polite"></span></div>
      <p class="reg__fine">Your details go to the church office only and are used for conference planning. <em>*</em> Required.</p>
    </form>
  </div>
</div></section>` }; })();
// Official Koinonia 26 Program at a Glance. All times are local to Lusaka.
const LIVE_PROGRAM = [
  { n:1, day:'Friday', date:'18 December', iso:'2026-12-18', focus:'Fellowship, Personal Renewal & Consecration', parts:[{ rows:[
    ['08:30','13:30','Registration, welcome & intentional connection'],
    ['13:30','14:00','Seating & conference preparation'],
    ['14:00','14:45','Koinonia Welcome & Connect', 'key'],
    ['14:45','16:45','The RESET Seminar', 'key', [
      ['14:45','15:10','1. RESET Identity & Life'],
      ['15:10','15:35','2. RESET the Heart'],
      ['15:35','15:45','Refreshment / mobility break'],
      ['15:45','16:10','3. RESET the Perspective'],
      ['16:10','16:30','4. Respond to the RESET'],
      ['16:30','16:45','Personal RESET Plan & prayer']]],
    ['16:45','17:30','Dinner & fellowship'],
    ['17:30','20:30','Times of Refreshing', 'key'],
    ['20:30','','End of Day 1', 'end']] }] },
  { n:2, day:'Saturday', date:'19 December', iso:'2026-12-19', focus:'Biblical Formation, Practical Transformation & Testimony', parts:[
    { rows:[
      ['07:30','08:00','Arrival & registration'],
      ['08:00','08:45','Official Opening Ceremony', 'key'],
      ['08:45','09:30','Altar of Nations', 'key'],
      ['10:30','11:30','Word Feast', 'key'],
      ['11:30','11:40','Refreshment'],
      ['11:40','12:40','Word Feast II', 'key'],
      ['12:40','13:00','Offering & announcements'],
      ['13:00','14:00','Lunch & fellowship']] },
    { label:'Afternoon and evening', focus:'Life Impact Conversations, Talent Expo & Testimonies', rows:[
      ['14:00','16:00','Life Impact Conversations: Faith for Real Life', 'key'],
      ['16:00','17:00','Refreshments & intentional connection'],
      ['17:00','17:30','Supper'],
      ['17:30','18:00','Emmanuel in the City, short film premiere', 'key'],
      ['18:00','18:10','Senior Pastor’s exhortation'],
      ['18:10','19:20','Talent Expo Night', 'key'],
      ['19:20','20:30','Word & Wonders: Testimonies & Prayer', 'key'],
      ['20:30','','End of Day 2', 'end']] }] },
  { n:3, day:'Sunday', date:'20 December', iso:'2026-12-20', focus:'Communion & Missional Commissioning', parts:[{ rows:[
    ['08:20','09:00','Arrival & registration'],
    ['09:00','09:30','Praise & worship', 'key'],
    ['09:30','10:30','Word Feast III', 'key'],
    ['10:30','10:45','Response, testimonies & prayer'],
    ['10:45','11:00','Offering & announcements'],
    ['11:00','11:40','Holy Communion', 'key'],
    ['11:40','12:15','Conference closing & commissioning', 'key'],
    ['12:15','12:30','Official conference photograph'],
    ['12:30','14:00','Lunch, fellowship & departures']] }] },
];
// Conference arrivals and departures count as programme activities. Use Lusaka time.
const LIVE_LINK_WINDOWS = LIVE_PROGRAM.map(({iso, parts}) => {
  const sessions = parts.flatMap(part => part.rows);
  const [from] = sessions[0];
  const [lastStart, lastEnd] = sessions.at(-1);
  const start = Date.parse(iso + 'T' + from + ':00+02:00');
  const end = Date.parse(iso + 'T' + (lastEnd || lastStart) + ':00+02:00');
  return [start - 7200000, end + 7200000];
});
const live = { stories:true, file:'live.html', title:'Koi 26 Live', desc:KSEO['live.html'][1], body:`
<section class="ld" hidden data-start="${K26.start}" data-days="${K26.days}">
  <div class="ld-cover">
    <div class="wrap ld-intro">
      <h1>Day <strong id="ld-number">1</strong></h1>
      <div class="ld-day">
        <span class="ld-edition">Koinonia 26 <i></i> The RESET</span>
        <div class="ld-clock"><span id="ld-state"></span><span id="ld-date"></span></div>
        <h2 id="ld-focus"></h2>
      </div>
      <a href="#ld-program" class="ld-session"><small id="ld-when"></small><strong id="ld-current"></strong></a>
    </div>
    <nav class="wrap" id="ld-days" aria-label="Conference days"></nav>
  </div>
  <div class="wrap ld-content">
    <div class="ld-heading"><h2>Stories <span id="ld-count"></span></h2>
      <div class="ld-publish">
        <button type="button" data-source="camera" aria-label="Camera" hidden><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M2 6h4l1-2h6l1 2h4v11H2z" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.6"/><circle cx="10" cy="11" r="3" fill="none" stroke="currentColor" stroke-width="1.6"/></svg></button>
        <button class="ld-create ld-add"><span class="ld-plus" aria-hidden="true">+</span> Add story</button>
      </div>
    </div>
    <div class="ld-filters" hidden>
      <div role="group" aria-label="Media type">
        <button data-kind="all" aria-pressed="true">All</button>
        <button data-kind="image" aria-pressed="false">Photos</button>
        <button data-kind="video" aria-pressed="false">Videos</button>
      </div>
      <select id="ld-filter" aria-label="Filter by programme session"><option value="">All sessions</option></select>
    </div>
    <div id="ld-strip" aria-label="Stories by programme session"></div>
    <p id="ld-no-match" hidden>No stories match these filters.</p>
    <div id="ld-empty" hidden>
      <div class="ld-actions">
        <button type="button" data-source="camera"><svg viewBox="0 0 24 24"><path d="M3 6h4l1.5-2h7L17 6h4a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13" r="4"/></svg>Camera</button>
        <button type="button" data-source="gallery"><svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="9" cy="9" r="2"/><path d="m4 17 4-4 3 3 5-6 5 6"/></svg>Gallery</button>
        <button type="button" data-source="text"><svg viewBox="0 0 24 24"><path d="M2 19 8 5l6 14M4 15h8m4-3c6-3 6 0 6 3v4m0-5c-8-1-8 7 0 4"/></svg>Text</button>
      </div>
      <p></p>
    </div>
    <p id="ld-status" role="status"></p>
    <details id="ld-import" hidden>
      <summary><span class="ld-import-icon" aria-hidden="true">＋</span><span>Preview local photos and videos<small>Private to this browser</small></span><span class="ld-import-chevron" aria-hidden="true">⌄</span></summary>
      <div class="ld-import-body">
        <label>Programme session<select id="ld-import-session" required></select></label>
        <label class="ld-import-picker" for="ld-files"><svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m3 17 5-5 4 4 4-6 5 7"/></svg><strong>Choose photos &amp; videos</strong><small>Select multiple files</small></label>
        <input class="sr" type="file" multiple id="ld-files" aria-label="Preview files" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime">
        <p role="status"></p>
      </div>
    </details>
    <noscript>Enable JavaScript to watch and share stories.</noscript>
    <section id="ld-program" aria-labelledby="ld-program-title">
      <div class="ld-heading"><h2 id="ld-program-title">Programme</h2><span>Lusaka <time id="ld-time"></time></span></div>
      <ol id="ld-sessions"></ol>
    </section>
    <script type="application/json" id="ld-data">${JSON.stringify(LIVE_PROGRAM).replace(/</g,'\\u003c')}</script>
  </div>
  <dialog id="ld-view" aria-label="Day stories">
    <div id="ld-progress"></div>
    <div class="ld-controls"><span></span><button id="ld-remove" hidden>Remove</button><button id="ld-pause">Pause</button><button aria-label="Close stories" class="ld-close">×</button></div>
    <button id="ld-prev" aria-label="Previous story">‹</button><div id="ld-frame"></div><button id="ld-next" aria-label="Next story">›</button>
    <div id="ld-caption"><strong></strong><small></small><p></p></div>
  </dialog>
  <dialog id="ld-compose" aria-labelledby="ld-title">
    <form><div class="ld-heading"><h3 id="ld-title">Add story</h3><button type="button" class="ld-close" aria-label="Close composer">×</button></div>
    <fieldset id="ld-file">
      <legend class="sr">Choose story media</legend>
      <div class="ld-sources">
        <button type="button" id="ld-gallery"><svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="9" cy="9" r="2"/><path d="m4 17 4-4 3 3 5-6 5 6"/></svg>Gallery</button>
        <button type="button" id="ld-camera"><svg viewBox="0 0 24 24"><path d="M3 6h4l1.5-2h7L17 6h4a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13" r="4"/></svg>Camera</button>
      </div>
      <input hidden type="file" id="ld-library" accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm">
      <input hidden type="file" id="ld-still" accept="image/*" capture="environment">
      <input hidden type="file" id="ld-clip" accept="video/*" capture="environment">
      <small class="ld-limit">Photos and videos up to 25 MB</small>
      <div class="ld-media-preview" hidden>
        <div id="ld-preview"></div>
        <button hidden type="button" id="ld-clear" aria-label="Remove media">×</button>
      </div>
    </fieldset>
    <div class="ld-choice"><label for="ld-choice">When was this?</label><select id="ld-choice" required></select></div>
    <div class="ld-message"><textarea aria-label="Story text" rows="2" maxlength="300" placeholder="Write a status…"></textarea>
      <button type="submit" class="btn ld-add" aria-label="Share story"><span class="ld-send-label">Share story</span><span aria-hidden="true">➤</span></button>
    </div>
    <p id="ld-note" role="status"></p></form>
  </dialog>
  <dialog id="ld-capture" aria-label="Story camera">
    <div class="ld-camera-view"><div class="ld-camera-frame"><video id="ld-camera-preview" autoplay muted playsinline aria-hidden="true"></video></div></div>
    <header class="ld-capture-head"><button type="button" class="ld-close" aria-label="Back to story">×</button><span id="ld-camera-clock" hidden>0:00</span><button type="button" id="ld-camera-flip" aria-label="Switch to selfie camera"><span aria-hidden="true">⇄</span> <span id="ld-camera-facing">Selfie</span></button></header>
    <div id="ld-camera-message" role="status">Opening camera…</div>
    <div class="ld-capture-controls">
      <output id="ld-zoom-value" hidden aria-label="Camera zoom">1×</output>
      <div class="ld-camera-modes" role="group" aria-label="Capture mode">
        <button type="button" data-capture-mode="photo" aria-pressed="true">Photo</button>
        <button type="button" data-capture-mode="video" aria-pressed="false">Video</button>
      </div>
      <button type="button" id="ld-shutter" aria-label="Take photo" disabled><span></span></button>
      <button type="button" id="ld-native-camera" hidden>Use device camera</button>
    </div>
  </dialog>
</section>` };
const archive = { stories:true, file:'k26-archive.html', noindex:true, title:'Koi 26 Archive', desc:KSEO['k26-archive.html'][1], body:`
<section id="ld-gate" hidden><div class="wrap">
  <small>Koinonia Experience / 2026</small>
  <h1>Members’ gallery</h1>
  <p>Sign in with your member account to revisit all three days of The RESET.</p>
  <button class="btn" data-auth="in">Sign in</button>
</div></section>` + live.body };
const pages = [home, live, archive, registration, editionPage(EDITIONS.k24), editionPage(EDITIONS.k25), editionPage(EDITIONS.k26), ...PHOTO_EDS.slice().reverse().map(photosPage), updates, notFound];
/* page editor: text, photos, links and sections the Master Admin changed through Yuriel Prime (admin panel) are baked into the HTML */
const PAGE_CONTENT = SEO.loadPageContent('koinonia'), CONTENT_MAP = [];
for (const p of pages){ SEO.lint(p, KSEO[p.file][0], KSEO[p.file][1]); const html = SEO.editable(SEO.clean(layout(p)), { site:'koinonia', file:p.file, origin:ORIGIN, overrides:PAGE_CONTENT, map:CONTENT_MAP }); if (/[—–]/.test(html)) { console.error('dash in', p.file); process.exit(1); } fs.writeFileSync(path.join(__dirname, p.file), html); }
SEO.writeContentMap(__dirname, CONTENT_MAP, PAGE_CONTENT);
fs.writeFileSync(path.join(__dirname, 'sitemap.xml'), SEO.sitemapXml(ORIGIN, SEO.lastmods(__dirname, pages.map(p => Object.assign({ priority: { 'k26.html':'0.9', 'k25.html':'0.8', 'k25-photos.html':'0.7', 'k24-photos.html':'0.6' }[p.file], changefreq: ['index.html','updates.html','k26.html'].includes(p.file) ? 'weekly' : 'monthly' }, p)))));
fs.writeFileSync(path.join(__dirname, 'robots.txt'), SEO.robotsTxt(ORIGIN));
{ const ymd = d => new Date(Date.UTC(K26.y, K26.month, d)).toISOString().slice(0, 10).replace(/-/g, ''), ics = s => String(s).replace(/[\;,]/g, m => '\\' + m);
  fs.writeFileSync(path.join(__dirname, 'koi26.ics'), ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//CCFC Zambia//Koinonia Experience//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
    'UID:koi26@koinonia.ccfczambia.org', 'DTSTAMP:20261122T000000Z', `DTSTART;VALUE=DATE:${ymd(K26.a)}`, `DTEND;VALUE=DATE:${ymd(K26.b + 1)}`,
    `SUMMARY:${ics(`Koi 26': ${S.k26_theme} (Koinonia Experience)`)}`, `LOCATION:${ics(S.k26_where)}`,
    `DESCRIPTION:${ics(`Koinonia Experience 2026, the CCFC family conference. Theme: ${S.k26_theme}. Register at ${ORIGIN}/register`)}`, `URL:${ORIGIN}/k26`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n') + '\r\n'); }
fs.writeFileSync(path.join(__dirname, 'site.webmanifest'), SEO.manifestJson({ name: 'Koinonia Experience', short: 'Koinonia', themeColor: '#0A203D', background: '#0A203D' }).replaceAll('?v=3', '?v=' + ICONV));
console.log('built', pages.length, 'pages', V);

/* Knowledge base: the visible text of every page, rebuilt on each deploy (kb.json). Yuriel Prime's search_content reads it. */
function writeKb(pages, site){
  const strip = html => { const main = (html.match(/<main[^>]*>([\s\S]*?)<\/main>/) || [,''])[1];
    return main.replace(/<(script|style|svg|video|iframe|form)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&middot;|&amp;|&quot;|&#39;/g, m => ({'&nbsp;':' ','&middot;':'.','&amp;':'&','&quot;':'"','&#39;':"'"}[m])).replace(/\s+/g, ' ').trim().slice(0, 6000); };
  const out = { site, built: new Date().toISOString(), pages: pages.filter(p => !p.noindex).map(p => ({ url: site.origin + '/' + p.file.replace(/\.html$/, '').replace(/^index$/, ''), file: p.file, title: p.title, description: p.desc, text: strip(fs.readFileSync(path.join(__dirname, p.file), 'utf8')) })) };
  fs.writeFileSync(path.join(__dirname, 'kb.json'), JSON.stringify(out));
}

writeKb(pages, { key:'koinonia', name:'Koinonia Experience', origin:'https://koinonia.ccfczambia.org' });

// Generate program views with the same navigation, footer and theme as Koi 26.
require('./build-program.js');
