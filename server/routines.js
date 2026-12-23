// Jobs that run by themselves. Each run is a normal assistant chat, so anything risky still waits for a yes.
import { id, now } from './db.js';

const bad = (m, status = 400) => Object.assign(new Error(m), { status }), J = JSON.stringify, KEEP = 10;
const parts = (t, tz) => Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(t).map(p => [p.type, +p.value]));
const offset = (t, tz) => { const p = parts(t, tz); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(t / 6e4) * 6e4; };
/** The next moment a clock in `tz` shows `time` on one of `days` (0 is Sunday). */
export function nextRun({ time, days, tz }, from) {
  const [h, m] = time.split(':').map(Number), p = parts(from, tz);
  for (let i = 0; i < 9; i++) { const wall = Date.UTC(p.year, p.month - 1, p.day + i, h, m); if (!days.includes(new Date(wall).getUTCDay())) continue; const t = wall - offset(wall - offset(wall, tz), tz); if (t > from) return t; }
}
function read(b) {
  const name = String(b.name ?? '').trim().slice(0, 60), task = String(b.task ?? '').trim(), time = String(b.time ?? ''), tz = String(b.tz ?? 'UTC'), days = [...new Set(Array.isArray(b.days) ? b.days : [])].filter(d => Number.isInteger(d) && d >= 0 && d < 7).sort();
  if (!name) throw bad('Give it a name.'); if (!task) throw bad('Write what it should do.'); if (task.length > 8000) throw bad('That task is too long.', 413);
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw bad('Choose a time.'); if (!days.length) throw bad('Choose at least one day.'); try { parts(0, tz); } catch { throw bad('That time zone is not known.'); }
  return { name, task, time, tz, days };
}

export function createRoutines({ db, assistant }) {
  const running = new Set(), get = (s, r) => db.get('SELECT * FROM routines WHERE id=? AND space=?', r, s) ?? (() => { throw bad('That routine does not exist.', 404); })();
  const list = s => db.all('SELECT * FROM routines WHERE space=? ORDER BY at', s).map(({ space, chats, days, ...r }) => { const chat = JSON.parse(chats).at(-1), c = chat && db.get('SELECT pending FROM chats WHERE id=?', chat); return { ...r, days: JSON.parse(days), on: !!r.on, running: running.has(r.id), chat: c ? chat : null, waiting: !!c?.pending }; });
  return {
    list,
    save(s, b, r) {
      const x = read(b), next = nextRun(x, now());
      if (r) { get(s, r); db.run('UPDATE routines SET name=?,task=?,time=?,tz=?,days=?,next=?,error=NULL WHERE id=?', x.name, x.task, x.time, x.tz, J(x.days), next, r); return list(s); }
      if (db.get('SELECT COUNT(*) n FROM routines WHERE space=?', s).n >= 20) throw bad('You can keep up to 20 routines.');
      db.run('INSERT INTO routines VALUES (?,?,?,?,?,?,?,1,?,NULL,NULL,?,?)', id(), s, x.name, x.task, x.time, x.tz, J(x.days), next, '[]', now()); return list(s);
    },
    toggle(s, r, on) { const x = get(s, r); db.run('UPDATE routines SET "on"=?, next=? WHERE id=?', +!!on, nextRun({ ...x, days: JSON.parse(x.days) }, now()), r); return list(s); },
    remove(s, r) { get(s, r); db.run('DELETE FROM routines WHERE id=?', r); return list(s); },
    due: s => db.all(`SELECT id, space FROM routines WHERE "on"=1 AND next<=?${s ? ' AND space=?' : ''} ORDER BY next`, now(), ...(s ? [s] : [])),
    /** With `due`, runs only if its time has come and nobody else took this turn. */
    async run(ctx, r, { due, send, signal }) {
      const x = get(ctx.s, r); if (running.has(r)) throw bad('This one is already running.', 409);
      if (due && !(x.on && x.next <= now() && db.run('UPDATE routines SET next=? WHERE id=? AND next=?', nextRun({ ...x, days: JSON.parse(x.days) }, now()), r, x.next).changes)) throw bad('Not due.', 409);
      running.add(r); let c, error = null; const chats = JSON.parse(x.chats);
      try {
        const old = chats.at(-1) && db.get('SELECT messages FROM chats WHERE id=?', chats.at(-1)), was = old && JSON.parse(old.messages).findLast(m => m.role === 'assistant')?.content.filter(b => b.type === 'text').map(b => b.text).join('').slice(0, 4000);
        await assistant.say({ ...ctx, send, signal }, null, x.task, e => { if (e.type === 'chat') { c = e.id; db.run('UPDATE chats SET title=? WHERE id=?', x.name, c); } send(e); }, signal,
          `This is the routine "${x.name}". It runs by itself, so nobody is reading along. Finish without asking questions, and start with what matters most.${was ? ` What you reported last time is below. Say what is new since then instead of repeating it.\n<last_report>\n${was.replaceAll('</', '<\\/')}\n</last_report>` : ''}`);
      } catch (e) { error = signal.aborted ? 'It was stopped before it finished.' : e.status || e.code ? e.message : 'Something broke on our side.'; throw e; }
      finally {
        running.delete(r); if (c) chats.push(c);
        db.run('UPDATE routines SET last=?, error=?, chats=? WHERE id=?', now(), error, J(chats.slice(-KEEP)), r); for (const o of chats.slice(0, -KEEP)) db.run('DELETE FROM chats WHERE id=? AND pending IS NULL', o);
      }
      return c;
    },
  };
}
