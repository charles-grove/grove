'use client';
import { type ComponentType, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { boot, signInWallet, VIEWS } from '@/lib/engine';
import { go, useGrove } from '@/lib/store';
import { who } from '@/lib/words';
import Assistant from './assistant';
import Build from './build';
import Desk, { setTheme, tidy, useMoved } from './desk';
import Evolve from './evolve';
import Journal from './journal';
import Memory from './memory';
import Proof from './proof';
import Routines from './routines';
import Settings from './settings';
import Tools from './tools';
import { Act, Down } from './ui';
import WalletPicker from './wallet-picker';

const SCREENS: Record<string, ComponentType> = { home: Desk, assistant: Assistant, studio: Tools, build: Build, journal: Journal, routines: Routines, memory: Memory, evolve: Evolve, proof: Proof, settings: Settings };
const name = (k: string) => k === 'home' ? 'Desk' : k[0].toUpperCase() + k.slice(1);

function Clock() {
  const [now, setNow] = useState(''); useEffect(() => { const tick = () => setNow(new Date().toLocaleString('en', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })); tick(); const t = setInterval(tick, 10000); return () => clearInterval(t); }, []);
  return <time id="clock">{now}</time>;
}

export default function Shell() {
  const { view, from, state, down, toast, toasting } = useGrove(), main = useRef<HTMLElement>(null), nav = useRef<HTMLElement>(null), moved = useMoved(), Screen = SCREENS[view];
  useEffect(() => { setTheme(localStorage.getItem('grove-theme')); boot(); }, []);
  useLayoutEffect(() => {
    document.body.dataset.view = view; document.title = `${name(view) === 'Desk' ? 'Home' : name(view)} · Grove`; nav.current.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
    if (from) { main.current.scrollTop = 0; main.current.focus({ preventScroll: true }); }
  }, [view, from]);
  return <>
    <a className="skip" href="#view" onClick={e => { e.preventDefault(); main.current.focus(); }}>Skip to content</a>
    <div className="sky" aria-hidden="true"><img src="/img/desk/clouds.webp" alt="" /></div>
    <div className="win">
      <header className="menu"><a className="logo" href="#home"><img src="/logo.svg" alt="" width="30" height="22" /><b>Grove</b></a>
        <nav aria-label="Menu" ref={nav}>{VIEWS.map(k => <a key={k} href={`#${k}`} aria-current={k === view ? 'page' : undefined}><img src={`/img/desk/${k}.webp`} alt="" /><span>{name(k)}</span></a>)}</nav>
        <div className="foot"><Act id="join" className="" hidden={!state} onAct={() => state.wallets.length ? go('settings') : signInWallet()}>{state?.wallets.length ? who(state.wallets[0]) : 'Connect wallet'}</Act><button id="tidy" hidden={view !== 'home' || !moved} onClick={tidy}>Tidy up the desk</button><a href="/">Website</a>
          <p id="meter">{state && (state.own ? `Your key: about $${state.spend.used.toFixed(2)} today` : `Today: $${state.spend.used.toFixed(2)} of $${state.spend.cap.toFixed(2)}`)}</p><Clock /><p className="note">AI can be wrong. Check anything important.</p></div></header>
      <div className="screen"><div id="notice" role="status">{state && !state.ai.ok && <><b>The AI is not answering.</b> {state.ai.message}{state.ai.code === 'no_key' && <> <a href="#settings">Add your own key</a> to start. You can look around without one.</>}</>}</div>
        <main id="view" tabIndex={-1} ref={main}>{down ? <Down title="The engine is not running" message={down} /> : state && <Screen key={view} />}</main></div></div>
    <div id="toast" role="status" className={toasting ? 'on' : ''}>{toast}</div>
    <WalletPicker />
  </>;
}
