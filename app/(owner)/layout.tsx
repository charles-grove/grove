import '@fontsource-variable/mona-sans/standard.css';
import '@/styles/admin.css';

export const metadata = { title: 'Grove admin', icons: '/favicon.svg', robots: { index: false, follow: false } };
export default function Layout({ children }) { return <html lang="en"><body>{children}</body></html>; }
