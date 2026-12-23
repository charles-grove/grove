import { type CSSProperties, Fragment, type ReactNode } from 'react';
import icons from '@/lib/data/icons.json';
import logos from '@/lib/data/logos.json';

const X = 'https://x.com/grovelyai', GH = 'https://github.com/charles-grove/grove', out = { target: '_blank', rel: 'noopener' };
type Art = Record<string, { vb: string; d: string }>; type Logo = Record<string, { vb: string; b: string }>;
const I = icons as Art, L = logos as Logo;
const Ic = ({ n, c = '', children }: { n: string; c?: string; children?: ReactNode }) => <svg className={`ic ${c}`} viewBox={I[n].vb} aria-hidden="true"><path fill="currentColor" fillRule="evenodd" d={I[n].d} />{children}</svg>;
const Arrow = () => <svg className="arr" viewBox="0 0 20 18" aria-hidden="true"><path d="M1 9h17M11 2l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" /></svg>;
const Chips = ({ n }: { n: number }) => <span className="chips" aria-hidden="true">{[['home', 'red'], ['sprout', 'teal'], ['spark', 'yellow']].slice(0, n).map(([a, b]) => <span key={a} className={`chip ${b}`}><Ic n={a} /></span>)}</span>;
const Dots = () => <span className="chips" aria-hidden="true"><span className="chip dot r"><Ic n="home" /></span><span className="chip dot s"><Ic n="sprout"><path d="M7.5 8.5L15 16.5M25 7.5L17.2 16.5" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" /></Ic></span><span className="chip dot lv"><Ic n="spark" /></span></span>;
/** Text cut into the exact lines of the wide layout. */
const Lines = ({ of }: { of: string[] }) => of.map((t, i) => <Fragment key={i}>{i > 0 && ' '}<span className={`ln l${i + 1}`}>{t}</span></Fragment>);
const Sheet = ({ m, c = '' }: { m: string; c?: string }) => <canvas className={`mos ${c}`.trim()} data-m={m} aria-hidden="true" />;

const LOGOS = { 'slack-icon': 'Slack', 'github-icon': 'GitHub', figma: 'Figma', 'notion-icon': 'Notion', 'linear-icon': 'Linear', 'google-icon': 'Google', python: 'Python', 'openai-icon': 'OpenAI' };
const FACES: Record<string, ReactNode> = {
  ma: <><svg className="frame-a" viewBox="0 0 95 93" fill="none" stroke="#5b5a5d" strokeWidth="2.4" aria-hidden="true"><rect x="1.5" y="1.5" width="92" height="90" /><rect x="1.5" y="1.5" width="92" height="90" rx="38" /></svg><Ic n="ma" /></>,
  feather: <Ic n="feather" />, trees: <img src="/img/trees.webp" alt="" />, stars: <Ic n="stars" />, movy: <Ic n="movy" />, bag: <Ic n="bag" />, knot: <Ic n="knot" />,
};
// Order matters: lane i starts on POOL[4i % 15], which puts the seven tiles of the word in the front row.
const POOL = ['ma', 'movy', 'slack-icon', 'figma', 'feather', 'bag', 'python', 'google-icon', 'trees', 'knot', 'github-icon', 'notion-icon', 'stars', 'linear-icon', 'openai-icon'];
const Face = ({ k, ...p }: { k: string; 'data-k'?: string }) => <div className={`face f-${k}`} {...p}>{FACES[k] ?? <svg className="lg" viewBox={L[k].vb} dangerouslySetInnerHTML={{ __html: L[k].b }} />}</div>;
const PINGS = [['Slack—#general 14 new', 0], ['Email—Weekly report', 0], ['Calendar—Standup moved', 0], ['Figma—9 comments', 0], ['GitHub—Review requested', 0], ['Launch—Ana needs a yes', 1]];
const Wave = () => <svg className="wv" viewBox="0 0 26 26" aria-hidden="true"><path d="M1.5 11v4M6 8v10M10.5 4v18M15 1v24M19.5 7v12M24.5 11v4" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>;
const Wave2 = () => <svg className="wv" viewBox="0 0 26 26" aria-hidden="true"><path d="M7 11.5a3 3 0 0 1 0 4M12 8a7 7 0 0 1 0 11M17 4a13 13 0 0 1 0 19" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>;
const span = (c: string, a: number, b: number) => <i className={c} style={{ '--a': a, '--b': b } as CSSProperties} />, tag = (c: string, a: number, t: string) => <b className={c} style={{ '--a': a } as CSSProperties}>{t}</b>;
const LINKS = { Work: [['Assistant', '/app#assistant'], ['Studio', '/app#studio'], ['Build', '/app#build'], ['Routines', '/app#routines']], Trust: [['Check a proof', '/app#proof'], ['How it learns', '/app#evolve'], ['Your AI key', '/app#settings'], ['Your data', '/app#settings']], You: [['Journal', '/app#journal'], ['Memory', '/app#memory'], ['Desk', '/app#home'], ['Back to top', '#hero']] };
const Glyph = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fillRule="evenodd" d={d} /></svg>;
const GitHub = () => <Glyph d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />;
const XMark = () => <Glyph d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />;
const Brand = () => <a className="logo" href="#hero" aria-label="Grove home"><img src="/logo.svg" alt="" width="34" height="25" /><span className="word">Grove</span></a>;
// Windmills in reference px: hub x, hub y, base y, blade length, seconds per turn, start angle.
const MILLS = [[57, 452, 472, 8, 9, -20], [205, 447, 473, 11, 11, -15], [410, 435, 476, 23, 13, -12], [599, 427, 474, 26, 15, -22], [703, 438, 474, 20, 12, -32], [865, 445, 470, 11, 10, 10], [1004, 448, 468, 8, 9, 40]];
const Mill = ({ at: [x, y, base, l, s, a] }: { at: number[] }) => <g transform={`translate(${x} ${y})`}><path d={`M${-l * .028} 0H${l * .028}L${l * .05} ${base - y}H${-l * .05}Z`} fill="url(#tw)" /><g transform={`rotate(${a})`}><g className="rotor" style={{ '--s': `${s}s` } as CSSProperties}>{[0, 120, 240].map(r => <path key={r} transform={`rotate(${r})`} d={`M${-l * .03} 0L${-l * .012} ${-l}H${l * .012}L${l * .055} ${-l * .2}Z`} fill="#fdfdfe" stroke="#8f98ab" strokeWidth=".35" />)}</g></g><circle r={l * .06} fill="#eef0f5" stroke="#8f98ab" strokeWidth=".3" /></g>;

function Header() {
  return <header className="top" id="header">
    <Brand />
    {' '}<button className="menu" aria-expanded="false" aria-controls="nav">Menu</button>
    {' '}<nav id="nav" aria-label="Main">
      <a className="n1" href="#platform">Platform</a><a className="n2" href="#clarity">Proof</a><a className="n3" href="#focus">Sorting</a><a className="n4" href="/app#assistant">Assistant</a><a className="n5" href="/app#routines">Routines</a><a className="nx" href={X} {...out}>Follow on X</a><a className="nx" href={GH} {...out}>See the code</a>
    </nav>
    {' '}<a className="xl gh" href={GH} {...out} aria-label="Grove on GitHub"><GitHub /></a>
    {' '}<a className="xl" href={X} {...out} aria-label="Grove on X"><XMark /></a>
    {' '}<a className="btn red book" href="/app?connect"><span>Open Studio</span></a>
  </header>;
}

function Hero() {
  const crew = <><img className="ppl" src="/img/rower.webp" alt="" /><img src="/img/skiff.webp" alt="" /></>;
  return <section className="hero" id="hero">
    <div className="scene"><img src="/img/scene.webp" fetchPriority="high" alt="A white house beside blue, orange, red and green trees on a lake, where someone rows past in a small boat" />
      <div className="sail" aria-hidden="true"><div className="bob"><div className="crew mirror">{crew}</div><i className="ring" /><i className="ring two" /><i className="wake" /><div className="crew">{crew}</div></div></div></div>
    <div className="letters" id="letters" aria-hidden="true" />
    <p className="eyebrow"><i /><span>AI tools you can teach</span></p>
    <h1><span className="hl h1a">Grow</span> <Dots /> <span className="hl h1b">intelligence on</span> <span className="hl h1c">your own soil.</span></h1>
    <p className="lead"><Lines of={['Grove gives you an assistant, tools', 'and a memory that learn from you,', 'with proof of what you made.']} /></p>
    <div className="acts"><a className="btn red b1" href="/app?connect"><span>Start building</span></a><a className="btn white b2" href="/app#proof"><span>See the proof</span></a></div>
    {/* The engine writes the address set at /admin into this bar before it sends the page, so React leaves what is inside alone. */}
    <div className="ca" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: '<b><abbr title="Contract address">CA</abbr></b><span>Will be posted here at launch</span>' }} />
    <p className="partners"><span>Runs on Claude, Robinhood Chain and MCP</span></p>
  </section>;
}

function More() {
  return <section className="more" id="showcase">
    <div className="sheet"><div className="grid g2" aria-hidden="true" /></div>
    <div className="melt" aria-hidden="true" />
    <Sheet m="moreL" c="mL" /><Sheet m="moreR" c="mR" />
    <h2 className="vh">More, made from what you know</h2>
    <div className="word-more" aria-hidden="true"><span className="mo">mo</span><div className="slots" id="slots">{Object.keys(FACES).map((k, i) => <div key={k} className={`slot s${i}`}><div className="reel"><Face k={k} /></div></div>)}</div><div className="lanes" id="lanes" /><span className="re">re</span></div>
    <div id="apps" hidden>{POOL.map(k => <Face key={k} k={k} data-k={k} />)}</div>
    <div className="foot">
      <p className="rate"><svg className="star" viewBox="0 0 26 25" aria-hidden="true"><path fill="currentColor" d="M13 0l3.8 8.5 9.2.9-7 6.1 2.1 9.1L13 19.8l-8.1 4.8L7 15.5 0 9.4l9.2-.9z" /></svg><b>11 tools</b><small>All in Studio</small></p>
      <p className="claim"><Lines of={['We turn your notes and corrections into calm intelligence', 'that looks different, feels quieter, and stays yours.']} /></p>
      <p className="resp"><span className="r1">Bring your own key</span><a className="tl" href="#clarity"><span>See how proof works</span><Arrow /></a></p>
    </div>
  </section>;
}

function Focus() {
  return <section className="focus" id="focus">
    <div className="grid g3" aria-hidden="true" />
    <div className="fcopy">
      <p className="eyebrow"><i /><span>Message sorter</span></p>
      <h2><span className="sans">Make room</span> <Chips n={3} /> <em>to think.</em></h2>
      <p className="body"><Lines of={['Paste a pile of messages. Grove sorts what needs you now,', 'what can wait, and what you can safely ignore.']} /></p>
      <div className="acts"><button className="btn red b1" id="try" aria-pressed="false"><span>Try the example</span><Arrow /></button><a className="btn dark b2" href="#platform"><span>Learn more</span></a></div>
    </div>
    <div className="fpanel"><Sheet m="focus" />
      <div className="panel">
        <p className="on" id="fstate">Focus · on</p>
        <p className="timer" id="timer" role="timer">48:00</p>
        <div className="meters"><div className="bar m1"><i /></div><b className="v1" id="held">36</b><div className="bar m2"><i /></div><b className="v2" id="through">1</b><p className="cap">Held · Let through</p></div>
        <ul id="pings" aria-label="Notifications. Select one to hold it or let it through.">{PINGS.map(([t, y], i) => <li key={i}><button data-i={i} aria-pressed={!!y}><i className="mk" /><span className="tx">{t}</span><span className="st">{y ? 'Let through' : 'Held'}</span></button></li>)}</ul>
      </div>
    </div>
  </section>;
}

function Platform() {
  return <section className="infra" id="platform">
    <div className="grid g4" aria-hidden="true" />
    <figure className="photo"><img loading="lazy" src="/img/island.webp" alt="A modern house on a small grassy island, surrounded by colourful trees and calm water" /><Sheet m="infra" />
      <figcaption><span className="tag t1"><i /><span id="tagtxt">Your papers • Yours</span></span><span className="tag t2"><svg viewBox="0 0 22 26" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" aria-hidden="true"><path d="M11 1.5l9 3.2v7.3c0 6-3.8 10-9 12.5C5.8 22 2 18 2 12V4.7z" /><path d="M7.3 15.5h7.4M8 15.5v-3a3 3 0 0 1 6 0v3" /></svg><span>Your own key</span></span></figcaption></figure>
    <p className="eyebrow"><i /><span>Made to be trusted</span></p>
    <h2><span className="sans">Intelligence on</span> <Chips n={2} /> <em>your own soil.</em></h2>
    <ul className="feats" id="feats">
      <li><button aria-pressed="true" data-t="Your papers • Yours"><span className="fi o"><Ic n="cube" /></span><span className="ft"><b>Runs on your computer</b> — Or use it here, straight from the browser.</span></button></li>
      <li><button aria-pressed="false" data-t="Memory • Shows sources"><span className="fi b"><Ic n="grid" /></span><span className="ft"><b>Memory that cites</b> — Ask your papers and read the exact source.</span></button></li>
      <li><button aria-pressed="false" data-t="Approvals • Yours"><span className="fi y"><svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5" /><path d="M6.5 10v5.5a2 2 0 0 0 2 2H14" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></svg></span><span className="ft"><b>Asks before acting</b> — Nothing outside the chat changes without your yes.</span></button></li>
    </ul>
    <a className="btn dark arch" href="/app#settings"><span>Set up your own key</span><Arrow /></a>
  </section>;
}

function Clarity() {
  return <section className="clarity" id="clarity">
    <div className="grid g5" aria-hidden="true" />
    <p className="eyebrow"><span>It learns, with tests</span></p>
    <h2><span className="sans">Quiet speed for</span> <em>everyday work.</em></h2>
    <article className="card cA"><Sheet m="strip" />
      <h3><Lines of={['New versions take', 'an exam first']} /></h3>
      <div className="bars" role="img" aria-label="Drawing: three versions of a tool compared, and the best one stays">
        <div className="row"><Wave /><div className="tr">{span('c1', 0, 221)}{span('c2', 224, 320)}{tag('k1', 325, 'v3')}</div></div>
        <div className="row"><Wave /><div className="tr">{span('c1', 0, 23)}{span('c2', 26, 96)}{tag('k2', 101, 'v1')}{span('c3', 166, 236)}</div></div>
        <div className="row"><Wave2 /><div className="tr">{span('c1', 0, 201)}{span('c2', 205, 234)}{span('c3', 238, 300)}{tag('k3', 305, 'v2')}</div></div>
      </div></article>
    <article className="card cB"><h3 className="big">11</h3><p><Lines of={['everyday tools', 'ready to use']} /></p><span className="pill"><span>Or add yours</span></span></article>
    <article className="card cC"><ul className="apps">{Object.entries(LOGOS).map(([n, name], i) => <li key={n} className={`a${i}`}><svg viewBox={L[n].vb} role="img" aria-label={name} dangerouslySetInnerHTML={{ __html: L[n].b.replaceAll('SVG', 'apSVG') }} /></li>)}</ul><a className="tl" href="/app#settings"><span>MCP apps, run locally</span><Arrow /></a></article>
    <article className="card cD"><h3 className="say"><Lines of={['Every answer you accept gets a receipt.', 'Seal it on Robinhood Chain to show when', 'you had it.']} /></h3><p className="who"><Ic n="spectraMark" /><b>Proof</b><i className="d1">·</i><span className="w1">Hash only</span><i className="d2">·</i><span className="w2">Anyone can check</span></p></article>
  </section>;
}

function Start() {
  return <section className="start" id="start">
    <div className="grid g6" aria-hidden="true" />
    <div className="cta"><div className="soft"><img loading="lazy" src="/img/scene-soft.webp" alt="" /></div><Sheet m="frame" /></div>
    <h2><span className="sans">Start growing</span> <Chips n={3} /> <em>room to think.</em></h2>
    <p className="sub">Everyday AI tools that learn from you, with proof you can show.</p>
    <div className="acts"><a className="btn red b1" href="/app?connect"><span>Start building</span></a><a className="btn dark b2" href="/app#evolve"><span>See it learn</span><Arrow /></a></div>
  </section>;
}

function Footer() {
  return <footer className="foot-scene" id="footer">
    <div className="fin">
      <div className="fbrand"><Brand />
        <p>Grove is a desk of AI tools that learn from your corrections. You bring the key and decide what stays.</p>
        <ul className="social"><li><a href={X} {...out} aria-label="Grove on X"><XMark /></a></li><li><a href={GH} {...out} aria-label="Grove on GitHub"><GitHub /></a></li></ul></div>
      <div className="cols">{Object.entries(LINKS).map(([h, a]) => <nav key={h} aria-label={h}><h3>{h}</h3><ul>{a.map(([t, u]) => <li key={t}><a href={u}>{t}</a></li>)}</ul></nav>)}</div>
      <div className="fend"><p>Grove ©2026. All Rights Reserved</p></div>
    </div>
    <div className="land" aria-hidden="true">
      <svg className="mills" viewBox="0 395 1061 258"><defs><linearGradient id="tw" x1="0" x2="1"><stop stopColor="#fff" /><stop offset="1" stopColor="#b9bfcc" /></linearGradient></defs>{MILLS.map((m, i) => <Mill key={i} at={m} />)}</svg>
      <img className="meadow" loading="lazy" src="/img/meadow.webp" alt="" />
      <div className="ufo"><div className="hover"><i className="beam" /><img src="/img/ufo.webp" alt="" /><i className="lamps" /></div></div>
    </div>
  </footer>;
}

export default function Landing() {
  return <><a className="skip" href="#main">Skip to content</a><div className="progress" aria-hidden="true" /><Header /><main id="main"><Hero /><More /><Focus /><Platform /><Clarity /><Start /><Footer /></main></>;
}
