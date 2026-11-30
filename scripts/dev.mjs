/**
 * Development server.
 *
 * esbuild serves the folder and rebuilds the bundle on change; sass watches the
 * stylesheet alongside it. Two child processes, no extra dependency — `npm-run-all`
 * and a separate static server would both be dead weight for this.
 */

import { spawn } from 'node:child_process';
import process from 'node:process';

const PORT = process.env.PORT ?? '8080';

const tasks = [
  ['sass', ['--watch', '--quiet-deps', 'assets/sass/base.scss', 'assets/dist/base.css']],
  ['esbuild', [
    'assets/scripts/main.js',
    '--bundle',
    '--format=iife',
    '--sourcemap',
    '--target=es2022',
    '--outfile=assets/dist/app.js',
    '--watch',
    `--servedir=.`,
    `--serve=${PORT}`,
  ]],
];

const children = tasks.map(([command, args]) =>
  spawn(process.platform === 'win32' ? `${command}.cmd` : command, args, {
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: { ...process.env, PATH: `node_modules/.bin:${process.env.PATH}` },
  })
);

/** Stops every watcher when one of them exits or the terminal goes away. */
function shutdown(code = 0) {
  children.forEach((child) => child.kill());
  process.exit(code);
}

children.forEach((child) => child.on('exit', (code) => shutdown(code ?? 0)));
process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
