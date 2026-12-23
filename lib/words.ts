import DOMPurify from 'dompurify';
import { marked } from 'marked';

export const when = (t: number) => new Date(t).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
export const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;
export const who = (a: string) => short(a.split('-')[0]);
export const plural = (n: number, w: string) => `${n} ${n === 1 ? w : w.endsWith('try') ? w.slice(0, -1) + 'ies' : w + 's'}`;
export const markdown = (s: string, more = {}) => DOMPurify.sanitize(marked.parse(s) as string, { FORBID_TAGS: ['img', 'style', 'form', 'input', 'button'], FORBID_ATTR: ['style'], ...more });

export function save(name: string, data: BlobPart, type = 'application/json') {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([data], { type })), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
/** Shrinks a picture and returns it as base64 JPEG. */
export async function jpeg(f: Blob, max: number) {
  const b = await createImageBitmap(f), k = Math.min(1, max / Math.max(b.width, b.height)), c = Object.assign(document.createElement('canvas'), { width: b.width * k, height: b.height * k }), x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .85).split(',')[1];
}
