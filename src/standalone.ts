import { KornektApp } from './index';

declare global {
  interface Window {
    KornektApp?: typeof KornektApp;
  }
}

if (typeof window !== 'undefined') {
  window.KornektApp = KornektApp;
}
