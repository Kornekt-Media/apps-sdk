import { getTransport } from '../bridge';
import { signIn, getRedirectResult } from '../platform/auth';
import { pay } from '../platform/payments';
import { BASE_CSS, el, logo, spinner } from './dom';
import { askToSignInAgain } from './signInAgain';

/** What your own server gets, to pass to kornekt.auth.verify(). Exactly one is set. */
export interface SignInCredential { proof?: string; accessToken?: string }
export interface CreatedPayment { requestId: string; confirmUrl?: string }

export interface KornektSignInButton extends HTMLElement {
  /** Send the credential to your server and return its response. A 401 shows "Please sign in again". */
  signIn: ((credential: SignInCredential) => Promise<unknown>) | null;
}
export interface KornektPayButton extends HTMLElement {
  /** Ask your server to create the payment and return what payments.create gave it. */
  createPayment: (() => Promise<CreatedPayment>) | null;
}

declare global {
  interface HTMLElementTagNameMap {
    'kornekt-signin-button': KornektSignInButton;
    'kornekt-pay-button': KornektPayButton;
  }
}

const RETRIED_KEY = 'kornekt_signin_retried';
const session = {
  get: () => { try { return sessionStorage.getItem(RETRIED_KEY) === '1'; } catch { return false; } },
  set: (on: boolean) => { try { on ? sessionStorage.setItem(RETRIED_KEY, '1') : sessionStorage.removeItem(RETRIED_KEY); } catch { /* private window */ } },
};

const CSS = `${BASE_CSS}
:host([size=full]){display:block}
.note{min-height:0;margin:8px 0 0;font-size:13px;line-height:1.4;color:#4b5563;text-align:center}.note:empty{display:none}
.note.bad{color:#c62828}
:host([theme=light]) .note{color:#c9ced6}:host([theme=light]) .note.bad{color:#ff9b9b}
`;

const codeOf = (e: unknown) => (e as { code?: string } | null)?.code;
const messageOf = (e: unknown, fallback: string) => {
  const m = (e as { message?: unknown } | null)?.message;
  return typeof m === 'string' && m && codeOf(e) !== 'INTERNAL' ? m : fallback;
};

/** Your server said Kornekt no longer accepts this sign-in. */
function mustSignInAgain(answer: unknown): boolean {
  const a = answer as { status?: unknown; code?: string } | null;
  return a?.status === 401 || a?.code === 'REAUTHENTICATE' || a?.code === 'WRONG_APP';
}

let registered = false;

/** Adds <kornekt-signin-button> and <kornekt-pay-button> to the page. Safe to call more than once. */
export function registerButtons(): void {
  if (registered || typeof window === 'undefined' || !window.customElements) return;
  registered = true;

  abstract class Base extends HTMLElement {
    static observedAttributes = ['theme', 'size'];
    protected abstract label: string;
    protected busy = false;
    private readonly button = el('button', { className: 'k', type: 'button' });
    private readonly note = el('p', { className: 'note' });

    constructor() {
      super();
      const root = this.attachShadow({ mode: 'closed', delegatesFocus: true });
      this.note.setAttribute('role', 'status');
      root.append(el('style', { textContent: CSS }), this.button, this.note);
      this.button.onclick = () => { if (!this.busy) void this.start(); };
    }

    connectedCallback() { if (!this.button.hasChildNodes()) this.show(this.label); else this.paint(); }
    attributeChangedCallback() { this.paint(); }
    protected abstract start(): Promise<void>;

    /** A property set before this element was defined would hide the real one. */
    protected adopt(name: string) {
      if (!Object.prototype.hasOwnProperty.call(this, name)) return;
      const self = this as unknown as Record<string, unknown>;
      const value = self[name];
      delete self[name];
      self[name] = value;
    }

    private paint() {
      this.button.className = `k ${this.getAttribute('theme') === 'light' ? 'light' : ''} ${this.getAttribute('size') === 'small' ? 'small' : ''}`;
    }

    protected show(text: string, opts: { busy?: boolean; note?: string; bad?: boolean } = {}) {
      this.busy = !!opts.busy;
      this.paint();
      this.button.setAttribute('aria-disabled', String(this.busy));
      this.button.replaceChildren(this.busy ? spinner() : logo(), text);
      this.note.className = opts.bad ? 'note bad' : 'note';
      this.note.textContent = opts.note ?? '';
    }

    protected tell(name: string, detail: unknown) {
      this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true }));
    }
  }

  class SignInButton extends Base implements KornektSignInButton {
    protected label = 'Continue with Kornekt';
    private send: KornektSignInButton['signIn'] = null;
    private resumed = false;

    get signIn() { return this.send; }
    set signIn(fn) { this.send = fn; void this.resume(); }

    connectedCallback() { super.connectedCallback(); this.adopt('signIn'); void this.resume(); }

    /** Back from Kornekt's page on a website: finish what the tap started. */
    private async resume() {
      if (this.resumed || !this.send || !this.isConnected) return;
      this.resumed = true;
      try {
        const back = await getRedirectResult();
        if (back) await this.finish({ accessToken: back.accessToken });
      } catch (err) { this.fail(err); }
    }

    protected async start() {
      if (!this.send) { this.show(this.label, { bad: true, note: 'This button isn’t set up yet.' }); return; }
      this.show('Opening Kornekt…', { busy: true });
      try {
        // On a website this leaves the page, and resume() carries on after.
        const user = await signIn({ clientId: this.getAttribute('client-id') ?? undefined, redirectUri: this.getAttribute('redirect-uri') ?? undefined });
        if (!user.proof) throw { code: 'NOT_AVAILABLE', message: 'Update Kornekt to sign in here.' };
        await this.finish({ proof: user.proof });
      } catch (err) { this.fail(err); }
    }

    private async finish(credential: SignInCredential) {
      this.show('Signing in…', { busy: true });
      let answer: unknown;
      try { answer = await this.send!(credential); } catch (err) { if (!mustSignInAgain(err)) throw err; answer = err; }

      if (mustSignInAgain(answer)) {
        // Asked once already: asking forever wouldn't help.
        if (session.get()) { session.set(false); throw { code: 'FAILED', message: 'Kornekt couldn’t confirm this sign-in. Please try again later.' }; }
        this.show(this.label);
        if (!(await askToSignInAgain())) return;
        session.set(true);
        return this.start();
      }
      if (answer instanceof Response && !answer.ok) throw { code: 'INTERNAL' };
      session.set(false);
      this.show('Signed in ✓');
      this.tell('signedin', answer);
    }

    private fail(err: unknown) {
      const cancelled = codeOf(err) === 'USER_CANCELLED';
      this.show(this.label, cancelled ? { note: 'Sign-in cancelled' } : { bad: true, note: messageOf(err, 'Couldn’t sign you in. Please try again.') });
      this.tell(cancelled ? 'cancelled' : 'failed', err);
    }
  }

  class PayButton extends Base implements KornektPayButton {
    protected label = 'Pay with Kornekt';
    private create: KornektPayButton['createPayment'] = null;

    get createPayment() { return this.create; }
    set createPayment(fn) { this.create = fn; }

    connectedCallback() { super.connectedCallback(); this.adopt('createPayment'); }

    protected async start() {
      if (!this.create) { this.show(this.label, { bad: true, note: 'This button isn’t set up yet.' }); return; }
      this.show('Starting…', { busy: true });
      try {
        const { requestId, confirmUrl } = await this.create();
        if (!requestId) throw { code: 'INTERNAL' };
        if (!(await getTransport())) {
          if (!confirmUrl || new URL(confirmUrl, location.href).protocol !== 'https:') throw { code: 'INTERNAL' };
          this.show('Opening Kornekt…', { busy: true });
          // Coming back with the Back button shows the page as it was left
          window.addEventListener('pageshow', () => this.show(this.label), { once: true });
          window.location.assign(confirmUrl);
          return;
        }
        this.show('Waiting for you to approve', { busy: true });
        const result = await pay({ requestId });
        this.show('Paid ✓');
        this.tell('approved', result);
      } catch (err) {
        const cancelled = codeOf(err) === 'USER_CANCELLED';
        this.show(this.label, cancelled ? { note: 'Payment cancelled. Nothing was charged.' } : { bad: true, note: messageOf(err, 'The payment didn’t go through. Please try again.') });
        this.tell(cancelled ? 'cancelled' : 'failed', err);
      }
    }
  }

  window.customElements.define('kornekt-signin-button', SignInButton);
  window.customElements.define('kornekt-pay-button', PayButton);
}

registerButtons();
