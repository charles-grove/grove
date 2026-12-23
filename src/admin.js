import './admin.css';
const $ = s => document.querySelector(s), v = $('#v'), esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
async function call(path, body) {
  const r = await fetch('/api/admin' + path, body ? { method: 'POST', headers: { 'x-grove': '1' }, body: JSON.stringify(body) } : {}).catch(() => { throw new Error('Cannot reach the server.'); });
  const d = await r.json().catch(() => null); if (!r.ok || !d) throw new Error(d?.error ?? 'Cannot reach the server.'); return d;
}
const on = (el, ev, fn) => el?.addEventListener(ev, async e => { e.preventDefault(); const b = el.matches('form') ? el.querySelector('.go') : el; b.disabled = true; $('#say').textContent = ''; try { await fn(); } catch (x) { $('#say').textContent = x.message; } finally { b.disabled = false; } });
const say = '<p class="bad" id="say" role="alert"></p>';
function login(d) {
  v.innerHTML = d.on ? `<h1>Admin</h1><p>Publish the token's contract address on the front page.</p><form id="f"><label for="p">Password</label><input id="p" type="password" autocomplete="current-password" required><div class="row"><button class="go">Sign in</button></div></form>${say}` : '<h1>The panel is off</h1><p>Set GROVE_ADMIN_PASSWORD on the server, then restart Grove.</p>';
  on($('#f'), 'submit', async () => { try { panel(await call('/login', { password: $('#p').value })); } catch (e) { $('#p').value = ''; $('#p').focus(); throw e; } });
}
function panel(d, note = '') {
  v.innerHTML = `<h1>Contract address</h1><p>This is what people see and copy on the front page.</p>
  <h2>On the site now</h2><div class="now">${d.ca ? `<span class="mono">${esc(d.ca)}</span>` : 'Nothing yet. The bar says "Will be posted here at launch".'}</div>${note && `<p class="ok">${note}</p>`}
  <form id="f"><label for="a">${d.ca ? 'New address' : 'Address'}</label><input id="a" class="mono" autocomplete="off" spellcheck="false" placeholder="0x…" required><div class="row"><button class="go">Check it</button></div></form>${say}<div id="c"></div>
  ${d.log.length ? `<h2>History</h2><ul>${d.log.map(x => `<li><span class="mono">${x.ca ? esc(x.ca) : 'Removed'}</span><br><small>${esc(new Date(x.at).toLocaleString())}</small></li>`).join('')}</ul>` : ''}
  <div class="row">${d.ca ? '<button id="rm" type="button">Take it off the site</button>' : ''}<button id="out" type="button">Sign out</button></div>`;
  $('#a').oninput = () => { $('#c').innerHTML = ''; $('#say').textContent = ''; };
  on($('#f'), 'submit', async () => {
    const t = await call('/check', { ca: $('#a').value });
    $('#c').innerHTML = `${t.state === 'token' ? `<p class="ok">Found on Robinhood Chain: <b>${esc(t.name)} (${esc(t.symbol)})</b>. Check that this is your token.</p>` : `<p class="warn">${{ seal: '<b>This is Grove\'s seal contract, not a token.</b> Do not publish it as the CA.', none: '<b>There is no contract at this address on Robinhood Chain.</b> Check that you copied the token address and not a wallet.', other: '<b>There is a contract here, but it does not look like a token.</b> Check the address again.', offline: 'Robinhood Chain did not answer, so this address was not checked. Compare it yourself before publishing.' }[t.state]}</p>`}
    <p class="mono" style="margin-top:14px">${esc(t.ca)}</p><div class="row"><button class="${t.state === 'token' ? 'go' : ''}" id="pub" type="button">${t.state === 'token' ? 'Publish on the site' : 'Publish anyway'}</button></div>`;
    on($('#pub'), 'click', async () => panel(await call('/ca', { ca: t.ca }), 'Published. It is on the front page now.')); $('#pub').focus();
  });
  let sure; on($('#rm'), 'click', async () => { if (!sure) { sure = true; $('#rm').textContent = 'Yes, take it off'; return; } panel(await call('/ca', { ca: '' }), 'Taken off the site.'); });
  on($('#out'), 'click', async () => login(await call('/logout', {})));
}
call('').then(d => d.in ? panel(d) : login(d), e => { v.innerHTML = `<p class="bad">${esc(e.message)}</p>`; });
