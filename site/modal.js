// Opens a game over the page instead of leaving it. The game fills a see-through frame and draws its own solid surface, so the surface follows the pictures as they change size.
// Esc and the close button belong to the game, which says 'leave' to its frame. The address gains #breakpane and so on, so a game can be linked to and the browser's Back closes it.
const games = new Map([...document.querySelectorAll('a.game')].map(a => [a.getAttribute('href').split('/').at(-2), a]));
const dialog = document.body.appendChild(document.createElement('dialog')); dialog.className = 'arcade'; let open = null;

function show(name) {
  if (open === name) return; hide(); open = name; const a = games.get(name), title = a.querySelector('h3').textContent, frame = document.createElement('iframe'), note = document.createElement('p');
  frame.dataset.doubleWide = 'modal'; frame.title = title; frame.allow = 'accelerometer; gyroscope; gamepad; autoplay; screen-wake-lock'; frame.src = a.href; note.textContent = 'Opening ' + title; dialog.setAttribute('aria-label', title); dialog.replaceChildren(note, frame);
  frame.addEventListener('leave', close); frame.addEventListener('load', () => { note.remove(); const w = frame.contentWindow; w.focus(); w.addEventListener('keydown', e => { if (e.code === 'Escape' && !w.__doubleWide) close(); }); });   // if a game cannot start, Esc still works
  dialog.showModal();
}
function hide() { if (!open) return; open = null; dialog.replaceChildren(); if (dialog.open) dialog.close(); }
function close() { if (history.state?.game) history.back(); else { history.replaceState(null, '', location.pathname + location.search); hide(); } }
const follow = () => { const name = location.hash.slice(1); if (games.has(name)) show(name); else hide(); };

for (const [name, a] of games) a.addEventListener('click', e => { if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); history.pushState({game: true}, '', '#' + name); follow(); });
dialog.addEventListener('cancel', e => { e.preventDefault(); close(); }); dialog.addEventListener('close', () => { if (open && !dialog.open) close(); });   // the event comes late, when another game may already be open
addEventListener('popstate', follow); addEventListener('hashchange', follow); follow();
