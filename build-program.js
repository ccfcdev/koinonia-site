/* Reuse the generated Koi 26 shell so program pages share the site's theme and navigation. */
const fs = require('fs');
const shell = fs.readFileSync(__dirname + '/k26.html', 'utf8');
for (const detailed of [false, true]) {
  const slug = detailed ? 'program-detailed' : 'program';
  const title = detailed ? 'Detailed program' : 'Program at a glance';
  const main = `<main id="main" class="program-page">
<section class="program-intro"><div class="wrap">
<p class="program-date">18–20 December 2026 · Lusaka</p><h1>${title}</h1>
<p class="program-description">The RESET at Grace Exploits Event Center, Don Gordon Road, Chainama Minestone. All times are local to Lusaka (CAT).</p>
<nav class="program-views" aria-label="Program views"><a class="btn ${detailed ? 'btn--ghost' : ''}" href="/program"${detailed ? '' : ' aria-current="page"'}>At a glance</a><a class="btn ${detailed ? '' : 'btn--ghost'}" href="/program-detailed"${detailed ? ' aria-current="page"' : ''}>Detailed timetable</a></nav>
</div></section>
<div class="wrap"><div class="program-tabs" role="tablist" aria-label="Conference day" id="day-tabs"></div><p class="program-notice">Schedule based on program version 1.5. Items marked for confirmation may change.</p><div id="days" class="program-days"></div></div>
</main>`;
  let html = shell.replace(/<main id="main">[\s\S]*?<\/main>/, main)
    .replace(/<title>[\s\S]*?<\/title>/, `<title>Koi 26' ${title} | Koinonia Experience</title>`)
    .replace(/<meta name="description"[^>]*>/, `<meta name="description" content="${title} for Koinonia Experience 2026, The RESET, 18 to 20 December in Lusaka.">`)
    .replace(/<link rel="canonical"[^>]*>/, `<link rel="canonical" href="https://koinonia.ccfczambia.org/${slug}">`)
    .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, '')
    .replace(/<meta (?:property="og:|name="twitter:)[^>]*>/g, '')
    .replace('</head>', '<link rel="stylesheet" href="/program.css?v=3"></head>')
    .replace('<body class="k26-page">', `<body class="k26-page" data-view="${detailed ? 'detailed' : 'simple'}">`)
    .replace('</body>', '<script src="/program-data.js"></script><script src="/program-page.js?v=3"></script></body>');
  fs.writeFileSync(__dirname + '/' + slug + '.html', html);
}
