import { defineConfig } from 'tsup';

const entries = [
  'src/index.ts',
  'src/types.ts',
  'src/lifecycle/index.ts',
  'src/navigation/index.ts',
  'src/platform/user.ts',
  'src/platform/auth.ts',
  'src/platform/payments.ts',
  'src/platform/connect.ts',
  'src/platform/location.ts',
  'src/platform/contacts.ts',
  'src/platform/notifications.ts',
  'src/platform/storage.ts',
  'src/platform/camera.ts',
  'src/platform/microphone.ts',
  'src/platform/biometrics.ts',
  'src/platform/clipboard.ts',
  'src/platform/share.ts',
  'src/ui/buttons.ts',
  'src/server/index.ts',
];

export default defineConfig([
  {
    entry: entries,
    format: ['esm'],
    outDir: 'dist/esm',
    dts: true,
    sourcemap: true,
    clean: true,
    target: 'es2020',
  },
  {
    entry: entries,
    format: ['cjs'],
    outDir: 'dist/cjs',
    dts: false,
    sourcemap: true,
    target: 'es2020',
  },
  {
    entry: { bridge: 'src/standalone.ts' },
    format: ['iife'],
    outDir: 'dist',
    globalName: 'KornektAppBundle',
    minify: true,
    sourcemap: true,
    target: 'es2020',
    outExtension: () => ({ js: '.js' }),
  },
]);
