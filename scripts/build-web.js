// Builds the phone app for browsers into public/app, which the server shows at "/" when it has a database.
// Run it again after changing anything in app/ or shared/, and commit public/app.
import { spawnSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const app = fileURLToPath(new URL('../app/', import.meta.url)), out = fileURLToPath(new URL('../public/app', import.meta.url));
rmSync(out, { recursive: true, force: true });
const r = spawnSync('npx', ['expo', 'export', '--platform', 'web', '--output-dir', '../public/app'], {
  cwd: app, stdio: 'inherit', shell: true,
  env: { ...process.env, WEB_PREVIEW: '1', EXPO_PUBLIC_API_URL: 'same-origin', EXPO_NO_TYPESCRIPT_SETUP: '1', EXPO_OFFLINE: '1', NODE_ENV: 'production' }
});
process.exit(r.status ?? 1);
