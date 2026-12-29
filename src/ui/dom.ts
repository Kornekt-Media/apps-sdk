import { LOGO } from './logo';

/** Everything the SDK draws lives in a shadow root, so page styles can't change it. */
export const BASE_CSS = `
:host{all:initial;display:inline-block;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
*{box-sizing:border-box;font-family:inherit}
.k{display:inline-flex;align-items:center;justify-content:center;gap:10px;width:100%;border:1px solid #111418;border-radius:999px;background:#111418;color:#fff;font-weight:600;line-height:1;white-space:nowrap;cursor:pointer;height:46px;padding:0 22px;font-size:15px}
.k.small{height:36px;padding:0 16px;font-size:13px}
.k.light{background:#fff;color:#111418;border-color:#c9ced6}
.k:hover{filter:brightness(1.12)}.k.light:hover{filter:brightness(.97)}
.k:focus-visible{outline:3px solid #5b8cff;outline-offset:2px}
.k[aria-disabled=true]{cursor:default;filter:none}
.k img{width:22px;height:22px;border-radius:6px;display:block}.k.small img{width:18px;height:18px}
.spin{width:16px;height:16px;border-radius:50%;border:2px solid currentColor;border-right-color:transparent;animation:s .8s linear infinite}
@keyframes s{to{transform:rotate(1turn)}}
@media (prefers-reduced-motion:reduce){.spin{animation-duration:3s}}
`;

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: Array<Node | string>): HTMLElementTagNameMap[K] {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

export const logo = () => el('img', { src: LOGO, alt: '' });
export const spinner = () => { const s = el('span', { className: 'spin' }); s.setAttribute('aria-hidden', 'true'); return s; };
