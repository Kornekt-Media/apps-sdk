import { KornektApp } from './index';
import { registerButtons } from './ui/buttons';

declare global {
  interface Window {
    KornektApp?: typeof KornektApp;
  }
}

if (typeof window !== 'undefined') {
  window.KornektApp = KornektApp;
  registerButtons();
}
