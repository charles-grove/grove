import '@fontsource-variable/mona-sans/standard.css';
import '@fontsource-variable/source-serif-4/opsz-italic.css';
import '@/styles/studio.css';

export const viewport = { themeColor: '#3f73b0', viewportFit: 'cover' };
export const metadata = { title: 'Grove', icons: '/favicon.svg', manifest: '/app.webmanifest', description: 'Everyday AI tools that learn from your corrections, with proof of the work you accepted on Robinhood Chain.' };
export default function Layout({ children }) { return <html lang="en" suppressHydrationWarning><body data-view="home" suppressHydrationWarning>{children}</body></html>; }
