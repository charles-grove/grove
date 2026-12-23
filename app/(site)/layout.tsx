import '@fontsource-variable/mona-sans/standard.css';
import '@fontsource-variable/source-serif-4/opsz-italic.css';
import '@/styles/site.css';
import '@/styles/desktop-text.css';

const title = 'Grove: AI tools that learn from you';
export const viewport = { themeColor: '#d3e5f3' };
export const metadata = {
  metadataBase: new URL('https://grovely.xyz'), title, alternates: { canonical: '/' }, icons: '/favicon.svg',
  description: 'An assistant, 11 everyday tools and a memory that learn from your corrections. Use your own AI key and keep proof of the work you accept.',
  openGraph: { type: 'website', url: '/', title, description: 'Correct an answer once and the tool gets better at it. Keep proof of the work you accept.', images: [{ url: '/img/share.jpg', width: 1200, height: 630 }] },
  twitter: { card: 'summary_large_image', site: '@grovelyai' },
};
export default function Layout({ children }) { return <html lang="en"><body>{children}</body></html>; }
