import { BASE_CSS, el, logo } from './dom';

const CSS = `${BASE_CSS}
.back{position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(0,0,0,.45)}
.card{width:100%;max-width:320px;padding:24px;border-radius:18px;background:#fff;color:#111418;text-align:center;box-shadow:0 16px 48px rgba(0,0,0,.3)}
h2{margin:0 0 6px;font-size:18px;line-height:1.3}p{margin:0 0 20px;font-size:14px;line-height:1.5;color:#4b5563}
.later{width:100%;margin-top:8px;height:40px;border:0;border-radius:999px;background:none;color:inherit;font-size:14px;font-weight:600;cursor:pointer}
.later:focus-visible{outline:3px solid #5b8cff;outline-offset:2px}
@media (prefers-color-scheme:dark){.card{background:#1b1f26;color:#f3f4f6}p{color:#aab1bd}.k{background:#fff;color:#111418;border-color:#fff}}
`;

let open: Promise<boolean> | null = null;

/**
 * Kornekt's own small "Please sign in again" window. Resolves true if the
 * person chose to continue, false if they chose not now. It only asks:
 * signing in is up to the caller. Asking twice shows one window.
 */
export function askToSignInAgain(): Promise<boolean> {
  if (typeof document === 'undefined') return Promise.resolve(false);
  open ??= new Promise<boolean>((resolve) => {
    const before = document.activeElement as HTMLElement | null;
    const host = document.createElement('div');
    const root = host.attachShadow({ mode: 'closed' });
    const go = el('button', { className: 'k', type: 'button' }, logo(), 'Continue with Kornekt');
    const later = el('button', { className: 'later', type: 'button', textContent: 'Not now' });
    const card = el('div', { className: 'card' }, el('h2', { id: 't', textContent: 'Please sign in again' }), el('p', { textContent: 'Your Kornekt sign-in has ended. It only takes a moment.' }), go, later);
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    card.setAttribute('aria-labelledby', 't');
    const back = el('div', { className: 'back' }, card);
    const done = (answer: boolean) => {
      host.remove();
      open = null;
      before?.focus?.();
      resolve(answer);
    };
    go.onclick = () => done(true);
    later.onclick = () => done(false);
    back.onclick = (e) => { if (e.target === back) done(false); };
    back.onkeydown = (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); done(false); }
      if (e.key === 'Tab') { e.preventDefault(); (root.activeElement === go ? later : go).focus(); }
    };
    root.append(el('style', { textContent: CSS }), back);
    document.body.append(host);
    go.focus();
  });
  return open;
}
