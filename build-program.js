/* Reuse the generated Koi 26 shell so program pages share the site's theme and navigation. */
const fs = require('fs');
const shell = fs.readFileSync(__dirname + '/k26.html', 'utf8');
for (const detailed of [false, true]) {
  const slug = detailed ? 'program-detailed' : 'program';
  const title = detailed ? 'Detailed program' : 'Program at a glance';
  const main = `<main id="main" class="program-page">
<section class="prog-hero" aria-labelledby="prog-title"><div class="wrap">
  <h1 id="prog-title">Koi 26' program</h1>
  <p class="prog-hero__theme">The RESET</p>
  <p class="prog-hero__when"><span data-setting="k26_when">18 to 20 December 2026</span><span><span data-setting="k26_where">Grace Exploits Event Center, Don Gordon Road (opposite Don Gordon School), Chainama Minestone, Lusaka</span></span></p>
  <p class="prog-hero__verses">Theme scriptures: <a href="https://www.biblegateway.com/passage/?search=Psalm%2051%3A10-12&amp;version=NKJV" target="_blank" rel="noopener">Psalm 51:10-12</a>, <a href="https://www.biblegateway.com/passage/?search=Isaiah%2043%3A18-19&amp;version=NKJV" target="_blank" rel="noopener">Isaiah 43:18-19</a>, <a href="https://www.biblegateway.com/passage/?search=2%20Corinthians%205%3A17&amp;version=NKJV" target="_blank" rel="noopener">2 Corinthians 5:17</a></p>
  <div class="row prog-hero__actions"><a class="btn btn--ghost" href="/register">Register for Koi 26'</a><a class="btn btn--ghost" href="koi26.ics" download>Add to calendar</a></div>
<div class="program-views" role="group" aria-label="Program detail"><button type="button" class="btn ${detailed ? 'btn--ghost' : ''}" data-program-view="simple" aria-pressed="${!detailed}">Simplified</button><button type="button" class="btn ${detailed ? '' : 'btn--ghost'}" data-program-view="detailed" aria-pressed="${detailed}">Detailed</button></div><p class="program-version">Program v1.5 · All times CAT (Lusaka). Items marked TBC remain subject to confirmation.</p></div></section>
<nav class="prog-days" aria-label="Program days"><div class="wrap" id="day-tabs"></div></nav>
<div id="days" class="prog"></div>
<section class="prog-close"><div class="wrap"><p class="prog-close__words">Encounter. Renew. Transform. Multiply.</p><p>Love, connect, grow: like Christ, like family, like disciples.</p><div class="row"><a class="btn" href="/register">Register for Koi 26'</a><a class="btn btn--ghost" href="/k26#details">Venue, fees and directions</a></div></div></section>
</main>`;
  let html = shell.replace(/<main id="main">[\s\S]*?<\/main>/, main)
    .replace(/<title>[\s\S]*?<\/title>/, `<title>Koi 26' ${title} | Koinonia Experience</title>`)
    .replace(/<meta name="description"[^>]*>/, `<meta name="description" content="${title} for Koinonia Experience 2026, The RESET, 18 to 20 December in Lusaka.">`)
    .replace(/<link rel="canonical"[^>]*>/, `<link rel="canonical" href="https://koinonia.ccfczambia.org/${slug}">`)
    .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, '')
    .replace(/<meta (?:property="og:|name="twitter:)[^>]*>/g, '')
    .replace('</head>', '<link rel="stylesheet" href="/program.css?v=5"></head>')
    .replace('<body class="k26-page">', `<body class="k26-page" data-view="${detailed ? 'detailed' : 'simple'}">`)
    .replace('</body>', '<script src="/program-data.js?v=5"></script><script src="/program-page.js?v=5"></script></body>');
  fs.writeFileSync(__dirname + '/' + slug + '.html', html);
}
