// Windows companion to the platform's POSIX development launcher.
// Load the same platform env without printing credential values.
const path = require('node:path');
const { spawn } = require('node:child_process');
const dotenv = require('dotenv');
process.chdir(path.resolve(__dirname, '..'));
dotenv.config({ path: '.env.local', quiet: true });
dotenv.config({ path: '.env', quiet: true });
process.env.NODE_ENV = 'development';
process.env.MIAODA_LOCAL_DEV = '1';
process.env.CLIENT_DEV_PORT = '8097';
process.env.SERVER_PORT = '3097';
if (process.env.SUDA_WEBUSER) {
  try { JSON.parse(process.env.SUDA_WEBUSER); }
  catch { process.env.SUDA_WEBUSER = process.env.SUDA_WEBUSER.replace(/\\"/g, '"'); }
}
const tasks = [
  spawn(process.execPath, ['node_modules/@nestjs/cli/bin/nest.js', 'start', '--watch'], { stdio: 'inherit', env: process.env }),
  spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--config', 'vite.config.ts'], { stdio: 'inherit', env: process.env }),
];
tasks.forEach((child) => child.on('error', (error) => {
  process.stderr.write(String(error)+'\n'); process.exitCode=1;
}));
process.on('SIGINT', () => { tasks.forEach((child) => child.kill()); process.exit(); });
