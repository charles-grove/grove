import Panel from '@/components/panel';

export default function Page() {
  return <main><a className="logo" href="/" aria-label="Grove home"><img src="/logo.svg" alt="" width="40" height="29" /><span>Grove</span></a><div id="v" aria-live="polite"><Panel /></div></main>;
}
