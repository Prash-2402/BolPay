// Builds the phone app for browsers into public/app, which the server shows at "/" when it has a database.
// Run it again after changing anything in app/ or shared/, and commit public/app.
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const app = fileURLToPath(new URL('../app/', import.meta.url)), out = fileURLToPath(new URL('../public/app', import.meta.url));
rmSync(out, { recursive: true, force: true });
const r = spawnSync('npx', ['expo', 'export', '--platform', 'web', '--output-dir', '../public/app'], {
  cwd: app, stdio: 'inherit', shell: true,
  env: { ...process.env, WEB_PREVIEW: '1', EXPO_PUBLIC_API_URL: 'same-origin', EXPO_NO_TYPESCRIPT_SETUP: '1', EXPO_OFFLINE: '1', NODE_ENV: 'production' }
});
if (r.status) process.exit(r.status);

// Fonts come out in a folder named node_modules, which Git and Docker both leave out. Give it another name.
const files = readdirSync(out, { recursive: true, withFileTypes: true }).filter(f => f.isFile() && /\.(js|html|json|css)$/.test(f.name)).map(f => path.join(f.parentPath, f.name));
// The scripts change after Expo named them, so they get their own folder too: browsers keep them for a year.
const renames = [['assets/node_modules/', 'assets/packages/'], ['_expo/static/js/web/', '_expo/static/js/site/']];
for (const file of files) { const text = readFileSync(file, 'utf8'); writeFileSync(file, renames.reduce((t, [from, to]) => t.replaceAll(from, to), text)); }
renameSync(path.join(out, '_expo/static/js/web'), path.join(out, '_expo/static/js/site'));
renameSync(path.join(out, 'assets/node_modules'), path.join(out, 'assets/packages'));
