// Starts the Expo dev server from the project root (same as: cd app; npx expo start --dev-client --offline).
// --offline: the phone only needs this laptop, and networks that re-sign HTTPS (college filters) crash the online mode.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import dgram from 'node:dgram';

// The laptop's address on the network it is using now. Connecting a UDP socket sends nothing; it only picks the route.
const ip = await new Promise(resolve => {
  const s = dgram.createSocket('udp4');
  s.on('error', () => resolve(null));
  s.connect(53, '8.8.8.8', () => { const { address } = s.address(); s.close(); resolve(address); });
});
if (ip) console.log('Phone address for BolPay Dev: http://' + ip + ':8081   (server check: http://' + ip + ':3000/healthz)');
else console.log('No network found; using the address in app/.env.');
const cwd = fileURLToPath(new URL('../app/', import.meta.url));
const child = spawn(process.execPath, ['node_modules/expo/bin/cli', 'start', '--dev-client', '--offline', '--port', '8081', ...process.argv.slice(2)], {
  cwd, stdio: 'inherit',
  // Skips Expo's check for the typescript package, which is not on the approved list; Metro does not need it to run.
  env: { ...process.env, EXPO_NO_TYPESCRIPT_SETUP: '1',
    ...(ip ? { EXPO_PUBLIC_API_URL: 'http://' + ip + ':3000', REACT_NATIVE_PACKAGER_HOSTNAME: ip } : {}) }
});
child.on('exit', code => process.exit(code ?? 0));
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => child.kill());
