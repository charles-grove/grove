import fs from 'fs';
const I=JSON.parse(fs.readFileSync('src/icons.json')),L=JSON.parse(fs.readFileSync('src/logos.json'));
const ic=(n,c='')=>`<svg class="ic ${c}" viewBox="${I[n].vb}" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${I[n].d}"/></svg>`;
const ar='<svg class="arr" viewBox="0 0 20 18" aria-hidden="true"><path d="M1 9h17M11 2l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const chips=n=>`<span class="chips" aria-hidden="true">${[['home','red'],['sprout','teal'],['spark','yellow']].slice(0,n).map(([a,b])=>`<span class="chip ${b}">${ic(a)}</span>`).join('')}</span>`;
const dots=`<span class="chips" aria-hidden="true"><span class="chip dot r">${ic('home')}</span><span class="chip dot s">${ic('sprout').replace('</svg>','<path d="M7.5 8.500L15 16.500M25 7.500L17.200 16.500" stroke="#fff" stroke-width="1.300" stroke-linecap="round"/></svg>')}</span><span class="chip dot lv">${ic('spark')}</span></span>`;
const ln=a=>a.map((t,i)=>`<span class="ln l${i+1}">${t}</span>`).join(' ');
const logos=['slack-icon','github-icon','figma','notion-icon','linear-icon','google-icon','python','openai-icon'],names=['Slack','GitHub','Figma','Notion','Linear','Google','Python','OpenAI'];
const face={ma:`<svg class="frame-a" viewBox="0 0 95 93" fill="none" stroke="#5b5a5d" stroke-width="2.4" aria-hidden="true"><rect x="1.5" y="1.5" width="92" height="90"/><rect x="1.5" y="1.5" width="92" height="90" rx="38"/></svg>`+ic('ma'),feather:ic('feather'),trees:'<img src="/img/trees.webp" alt="">',stars:ic('stars'),movy:ic('movy'),bag:ic('bag'),knot:ic('knot')};
const fk=Object.keys(face);
// order matters: lane i starts on pool[4i % 15], which puts the seven mockup tiles in the front row
const pool=['ma','movy','slack-icon','figma','feather','bag','python','google-icon','trees','knot','github-icon','notion-icon','stars','linear-icon','openai-icon'];
const pings=[['Slack—#general 14 new',0],['Email—Weekly report',0],['Calendar—Standup moved',0],['Figma—9 comments',0],['GitHub—Review requested',0],['Launch—Ana needs a yes',1]];
const wave='<svg class="wv" viewBox="0 0 26 26" aria-hidden="true"><path d="M1.5 11v4M6 8v10M10.5 4v18M15 1v24M19.500 7v12M24.500 11v4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',wave2='<svg class="wv" viewBox="0 0 26 26" aria-hidden="true"><path d="M7 11.500a3 3 0 0 1 0 4M12 8a7 7 0 0 1 0 11M17 4a13 13 0 0 1 0 19" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
const cols={Work:[['Assistant','/app.html#assistant'],['Studio','/app.html#studio'],['Build','/app.html#build'],['Routines','/app.html#routines']],Trust:[['Check a proof','/app.html#proof'],['How it learns','/app.html#evolve'],['Your AI key','/app.html#settings'],['Your data','/app.html#settings']],You:[['Journal','/app.html#journal'],['Memory','/app.html#memory'],['Desk','/app.html#home'],['Back to top','#hero']]};
const f=d=>`<path fill="currentColor" fill-rule="evenodd" d="${d}"/>`;
const gh='https://github.com/charles-grove/grove',ghi=`<svg viewBox="0 0 24 24" aria-hidden="true">${f('M12 .297c-6.630 0-12 5.373-12 12 0 5.303 3.438 9.800 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.040-.015-2.040-3.338.724-4.042-1.610-4.042-1.610C4.422 18.070 3.633 17.700 3.633 17.700c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.070 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.760-1.605-2.665-.3-5.466-1.332-5.466-5.930 0-1.310.465-2.380 1.235-3.220-.135-.303-.540-1.523.105-3.176 0 0 1.005-.322 3.300 1.230.960-.267 1.980-.399 3-.405 1.020.006 2.040.138 3 .405 2.280-1.552 3.285-1.230 3.285-1.230.645 1.653.240 2.873.120 3.176.765.840 1.230 1.910 1.230 3.220 0 4.610-2.805 5.625-5.475 5.920.420.360.810 1.096.810 2.220 0 1.606-.015 2.896-.015 3.286 0 .315.210.690.825.570C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12')}</svg>`;
const x='https://x.com/grovelyai',xi=`<svg viewBox="0 0 24 24" aria-hidden="true">${f('M18.244 2.250h3.308l-7.227 8.260 8.502 11.240H16.170l-5.214-6.817L4.990 21.750H1.680l7.730-8.835L1.254 2.250H8.080l4.713 6.231zm-1.161 17.520h1.833L7.084 4.126H5.117z')}</svg>`;
// The token address: put it in shared/token.json, then build. Until then the bar says where it will appear.
const {ca}=JSON.parse(fs.readFileSync('shared/token.json'));if(ca&&!/^0x[0-9a-fA-F]{40}$/.test(ca))throw new Error('shared/token.json: that is not a contract address');
// windmills in reference px: hub x, hub y, base y, blade length, seconds per turn, start angle
const mills=[[57,452,472,8,9,-20],[205,447,473,11,11,-15],[410,435,476,23,13,-12],[599,427,474,26,15,-22],[703,438,474,20,12,-32],[865,445,470,11,10,10],[1004,448,468,8,9,40]];
fs.writeFileSync('index.html',`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Grove: AI tools that learn from you</title>
<meta name="description" content="An assistant, 11 everyday tools and a memory that learn from your corrections. Use your own AI key and keep proof of the work you accept.">
<link rel="canonical" href="https://grovely.xyz/"><meta property="og:type" content="website"><meta property="og:url" content="https://grovely.xyz/"><meta property="og:title" content="Grove: AI tools that learn from you"><meta property="og:description" content="Correct an answer once and the tool gets better at it. Keep proof of the work you accept."><meta property="og:image" content="https://grovely.xyz/img/share.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:site" content="@grovelyai">
<meta name="theme-color" content="#d3e5f3">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preload" as="image" href="/img/scene.webp">
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<div class="progress" aria-hidden="true"></div>
<header class="top" id="header">
  <a class="logo" href="#hero" aria-label="Grove home"><img src="/logo.svg" alt="" width="34" height="25"><span class="word">Grove</span></a>
  <button class="menu" aria-expanded="false" aria-controls="nav">Menu</button>
  <nav id="nav" aria-label="Main">
    <a class="n1" href="#platform">Platform</a><a class="n2" href="#clarity">Proof</a><a class="n3" href="#focus">Sorting</a><a class="n4" href="/app.html#assistant">Assistant</a><a class="n5" href="/app.html#routines">Routines</a><a class="nx" href="${x}" target="_blank" rel="noopener">Follow on X</a><a class="nx" href="${gh}" target="_blank" rel="noopener">See the code</a>
  </nav>
  <a class="xl gh" href="${gh}" target="_blank" rel="noopener" aria-label="Grove on GitHub">${ghi}</a>
  <a class="xl" href="${x}" target="_blank" rel="noopener" aria-label="Grove on X">${xi}</a>
  <a class="btn red book" href="/app.html?connect"><span>Open Studio</span></a>
</header>
<main id="main">

<section class="hero" id="hero">
  <div class="scene"><img src="/img/scene.webp" alt="A white house beside blue, orange, red and green trees on a lake, where someone rows past in a small boat">
    <div class="sail" aria-hidden="true"><div class="bob">
      <div class="crew mirror"><img class="ppl" src="/img/rower.webp" alt=""><img src="/img/skiff.webp" alt=""></div>
      <i class="ring"></i><i class="ring two"></i><i class="wake"></i>
      <div class="crew"><img class="ppl" src="/img/rower.webp" alt=""><img src="/img/skiff.webp" alt=""></div>
    </div></div></div>
  <div class="letters" id="letters" aria-hidden="true"></div>
  <p class="eyebrow"><i></i><span>AI tools you can teach</span></p>
  <h1><span class="hl h1a">Grow</span> ${dots} <span class="hl h1b">intelligence on</span> <span class="hl h1c">your own soil.</span></h1>
  <p class="lead">${ln(['Grove gives you an assistant, tools','and a memory that learn from you,','with proof of what you made.'])}</p>
  <div class="acts"><a class="btn red b1" href="/app.html?connect"><span>Start building</span></a><a class="btn white b2" href="/app.html#proof"><span>See the proof</span></a></div>
  <div class="ca"><b><abbr title="Contract address">CA</abbr></b>${ca?`<code id="ca">${ca}</code><button id="cacopy" type="button" aria-label="Copy the contract address">Copy</button>`:'<span>Will be posted here at launch</span>'}</div>
  <p class="partners"><span>Runs on Claude, Robinhood Chain and MCP</span></p>
</section>

<section class="more" id="showcase">
  <div class="sheet"><div class="grid g2" aria-hidden="true"></div></div>
  <div class="melt" aria-hidden="true"></div>
  <canvas class="mos mL" data-m="moreL" aria-hidden="true"></canvas><canvas class="mos mR" data-m="moreR" aria-hidden="true"></canvas>
  <h2 class="vh">More, made from what you know</h2>
  <div class="word-more" aria-hidden="true"><span class="mo">mo</span><div class="slots" id="slots">${fk.map((k,i)=>`<div class="slot s${i}"><div class="reel"><div class="face f-${k}">${face[k]}</div></div></div>`).join('')}</div><div class="lanes" id="lanes"></div><span class="re">re</span></div>
  <template id="apps">${pool.map(k=>`<div class="face f-${k}" data-k="${k}">${face[k]??`<svg class="lg" viewBox="${L[k].vb}">${L[k].b}</svg>`}</div>`).join('')}</template>
  <div class="foot">
    <p class="rate"><svg class="star" viewBox="0 0 26 25" aria-hidden="true"><path fill="currentColor" d="M13 0l3.800 8.500 9.200.9-7 6.100 2.100 9.100L13 19.800l-8.100 4.800L7 15.500 0 9.400l9.200-.9z"/></svg><b>11 tools</b><small>All in Studio</small></p>
    <p class="claim">${ln(['We turn your notes and corrections into calm intelligence','that looks different, feels quieter, and stays yours.'])}</p>
    <p class="resp"><span class="r1">Bring your own key</span><a class="tl" href="#clarity"><span>See how proof works</span>${ar}</a></p>
  </div>
</section>

<section class="focus" id="focus">
  <div class="grid g3" aria-hidden="true"></div>
  <div class="fcopy">
    <p class="eyebrow"><i></i><span>Message sorter</span></p>
    <h2><span class="sans">Make room</span> ${chips(3)} <em>to think.</em></h2>
    <p class="body">${ln(['Paste a pile of messages. Grove sorts what needs you now,','what can wait, and what you can safely ignore.'])}</p>
    <div class="acts"><button class="btn red b1" id="try" aria-pressed="false"><span>Try the example</span>${ar}</button><a class="btn dark b2" href="#platform"><span>Learn more</span></a></div>
  </div>
  <div class="fpanel"><canvas class="mos" data-m="focus" aria-hidden="true"></canvas>
    <div class="panel">
      <p class="on" id="fstate">Focus · on</p>
      <p class="timer" id="timer" role="timer">48:00</p>
      <div class="meters"><div class="bar m1"><i></i></div><b class="v1" id="held">36</b><div class="bar m2"><i></i></div><b class="v2" id="through">1</b><p class="cap">Held · Let through</p></div>
      <ul id="pings" aria-label="Notifications. Select one to hold it or let it through.">${pings.map(([t,y],i)=>`<li><button data-i="${i}" aria-pressed="${!!y}"><i class="mk"></i><span class="tx">${t}</span><span class="st">${y?'Let through':'Held'}</span></button></li>`).join('')}</ul>
    </div>
  </div>
</section>

<section class="infra" id="platform">
  <div class="grid g4" aria-hidden="true"></div>
  <figure class="photo"><img loading="lazy" src="/img/island.webp" alt="A modern house on a small grassy island, surrounded by colourful trees and calm water"><canvas class="mos" data-m="infra" aria-hidden="true"></canvas>
    <figcaption><span class="tag t1"><i></i><span id="tagtxt">Your papers • Yours</span></span><span class="tag t2"><svg viewBox="0 0 22 26" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linejoin="round" aria-hidden="true"><path d="M11 1.500l9 3.200v7.300c0 6-3.800 10-9 12.500C5.800 22 2 18 2 12V4.700z"/><path d="M7.300 15.500h7.400M8 15.500v-3a3 3 0 0 1 6 0v3"/></svg><span>Your own key</span></span></figcaption></figure>
  <p class="eyebrow"><i></i><span>Made to be trusted</span></p>
  <h2><span class="sans">Intelligence on</span> ${chips(2)} <em>your own soil.</em></h2>
  <ul class="feats" id="feats">
    <li><button aria-pressed="true" data-t="Your papers • Yours"><span class="fi o">${ic('cube')}</span><span class="ft"><b>Runs on your computer</b> — Or use it here, straight from the browser.</span></button></li>
    <li><button aria-pressed="false" data-t="Memory • Shows sources"><span class="fi b">${ic('grid')}</span><span class="ft"><b>Memory that cites</b> — Ask your papers and read the exact source.</span></button></li>
    <li><button aria-pressed="false" data-t="Approvals • Yours"><span class="fi y"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.300" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.500"/><path d="M6.500 10v5.500a2 2 0 0 0 2 2H14"/><rect x="14" y="14" width="7" height="7" rx="1.500"/></svg></span><span class="ft"><b>Asks before acting</b> — Nothing outside the chat changes without your yes.</span></button></li>
  </ul>
  <a class="btn dark arch" href="/app.html#settings"><span>Set up your own key</span>${ar}</a>
</section>

<section class="clarity" id="clarity">
  <div class="grid g5" aria-hidden="true"></div>
  <p class="eyebrow"><span>It learns, with tests</span></p>
  <h2><span class="sans">Quiet speed for</span> <em>everyday work.</em></h2>
  <article class="card cA"><canvas class="mos" data-m="strip" aria-hidden="true"></canvas>
    <h3>${ln(['New versions take','an exam first'])}</h3>
    <div class="bars" role="img" aria-label="Drawing: three versions of a tool compared, and the best one stays">
      <div class="row">${wave}<div class="tr"><i class="c1" style="--a:0;--b:221"></i><i class="c2" style="--a:224;--b:320"></i><b class="k1" style="--a:325">v3</b></div></div>
      <div class="row">${wave}<div class="tr"><i class="c1" style="--a:0;--b:23"></i><i class="c2" style="--a:26;--b:96"></i><b class="k2" style="--a:101">v1</b><i class="c3" style="--a:166;--b:236"></i></div></div>
      <div class="row">${wave2}<div class="tr"><i class="c1" style="--a:0;--b:201"></i><i class="c2" style="--a:205;--b:234"></i><i class="c3" style="--a:238;--b:300"></i><b class="k3" style="--a:305">v2</b></div></div>
    </div></article>
  <article class="card cB"><h3 class="big">11</h3><p>${ln(['everyday tools','ready to use'])}</p><span class="pill"><span>Or add yours</span></span></article>
  <article class="card cC"><ul class="apps">${logos.map((n,i)=>`<li class="a${i}"><svg viewBox="${L[n].vb}" role="img" aria-label="${names[i]}">${L[n].b.replaceAll('SVG','apSVG')}</svg></li>`).join('')}</ul><a class="tl" href="/app.html#settings"><span>MCP apps, run locally</span>${ar}</a></article>
  <article class="card cD"><h3 class="say">${ln(['Every answer you accept gets a receipt.','Seal it on Robinhood Chain to show when','you had it.'])}</h3><p class="who">${ic('spectraMark')}<b>Proof</b><i class="d1">·</i><span class="w1">Hash only</span><i class="d2">·</i><span class="w2">Anyone can check</span></p></article>
</section>

<section class="start" id="start">
  <div class="grid g6" aria-hidden="true"></div>
  <div class="cta"><div class="soft"><img loading="lazy" src="/img/scene-soft.webp" alt=""></div><canvas class="mos" data-m="frame" aria-hidden="true"></canvas></div>
  <h2><span class="sans">Start growing</span> ${chips(3)} <em>room to think.</em></h2>
  <p class="sub">Everyday AI tools that learn from you, with proof you can show.</p>
  <div class="acts"><a class="btn red b1" href="/app.html?connect"><span>Start building</span></a><a class="btn dark b2" href="/app.html#evolve"><span>See it learn</span>${ar}</a></div>
</section>
<footer class="foot-scene" id="footer">
  <div class="fin">
    <div class="fbrand"><a class="logo" href="#hero" aria-label="Grove home"><img src="/logo.svg" alt="" width="34" height="25"><span class="word">Grove</span></a>
      <p>Grove is a desk of AI tools that learn from your corrections. You bring the key and decide what stays.</p>
      <ul class="social"><li><a href="${x}" target="_blank" rel="noopener" aria-label="Grove on X">${xi}</a></li><li><a href="${gh}" target="_blank" rel="noopener" aria-label="Grove on GitHub">${ghi}</a></li></ul></div>
    <div class="cols">${Object.entries(cols).map(([h,a])=>`<nav aria-label="${h}"><h3>${h}</h3><ul>${a.map(([t,u])=>`<li><a href="${u}">${t}</a></li>`).join('')}</ul></nav>`).join('')}</div>
    <div class="fend"><p>Grove ©2026. All Rights Reserved</p></div>
  </div>
  <div class="land" aria-hidden="true">
    <svg class="mills" viewBox="0 395 1061 258"><defs><linearGradient id="tw" x1="0" x2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#b9bfcc"/></linearGradient></defs>${mills.map(([x,y,b,l,s,a])=>`<g transform="translate(${x} ${y})"><path d="M${-l*.028} 0H${l*.028}L${l*.05} ${b-y}H${-l*.05}Z" fill="url(#tw)"/><g transform="rotate(${a})"><g class="rotor" style="--s:${s}s">${[0,120,240].map(r=>`<path transform="rotate(${r})" d="M${-l*.03} 0L${-l*.012} ${-l}H${l*.012}L${l*.055} ${-l*.2}Z" fill="#fdfdfe" stroke="#8f98ab" stroke-width=".35"/>`).join('')}</g></g><circle r="${l*.06}" fill="#eef0f5" stroke="#8f98ab" stroke-width=".3"/></g>`).join('')}</svg>
    <img class="meadow" loading="lazy" src="/img/meadow.webp" alt="">
    <div class="ufo"><div class="hover"><i class="beam"></i><img src="/img/ufo.webp" alt=""><i class="lamps"></i></div></div>
  </div>
</footer>
</main>
<script type="module" src="/src/main.js"></script>
</body></html>
`);

