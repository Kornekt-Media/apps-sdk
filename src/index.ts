import * as lifecycle from './lifecycle';
import * as navigation from './navigation';
import * as user from './platform/user';
import * as auth from './platform/auth';
import * as payments from './platform/payments';
import * as location from './platform/location';
import * as contacts from './platform/contacts';
import * as notifications from './platform/notifications';
import * as storage from './platform/storage';
import * as camera from './platform/camera';
import * as microphone from './platform/microphone';
import * as biometrics from './platform/biometrics';
import * as clipboard from './platform/clipboard';
import * as connect from './platform/connect';
import { share } from './platform/share';

export const KornektApp = {
  onLaunch: lifecycle.onLaunch,
  onForeground: lifecycle.onForeground,
  onBackground: lifecycle.onBackground,
  onSuspend: lifecycle.onSuspend,
  onResume: lifecycle.onResume,
  onClose: lifecycle.onClose,
  onPip: lifecycle.onPip,

  minimize: navigation.minimize,
  close: navigation.close,
  setNavBar: navigation.setNavBar,
  pip: navigation.pip,
  onBackPressed: navigation.onBackPressed,
  preventLeave: navigation.preventLeave,

  user,
  auth,
  payments,
  connect,
  location,
  contacts,
  notifications,
  storage,
  camera,
  microphone,
  biometrics,
  clipboard,
  share,
};

export { Runtime, isDevEnvironment } from './detect';
export type {
  BridgeError,
  AppSnapshot,
  Unsubscribe,
  NavAction,
  NavBarOpts,
  PipOpts,
  KornektUser,
  SignInOptions,
  AuthRedirectResult,
  PayOpts,
  PayResult,
  ContactPickOpts,
  ShareContent,
  NotificationOpts,
  LocationOpts,
  Location,
  CameraOpts,
  MediaCapture,
  RecordOpts,
  AudioCapture,
  RecordingController,
  BiometricOpts,
  BiometricResult,
} from './types';
