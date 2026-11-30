/**
 * Development server.
 *
 * esbuild serves the folder and rebuilds the bundle on change; sass watches the
 * stylesheet alongside it. Two child processes, no extra dependency — `npm-run-all`
 * and a separate static server would both be dead weight for this.
 *
 * Both tools are started through this Node binary rather than through their shell
 * wrappers: that keeps it working the same on Windows, where PATH is delimited
 * differently and killing a `.cmd` wrapper would leave the tool itself running.
 */

import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import process from 'node:process';

const require = createRequire(import.meta.url);
const PORT = process.env.PORT ?? '8080';

const tasks = [
  [require.resolve('sass/sass.js'), [
    '--watch',
    '--quiet-deps',
    'assets/sass/base.scss',
    'assets/dist/base.css',
  ]],
  [require.resolve('esbuild/bin/esbuild'), [
    'assets/scripts/main.js',
    '--bundle',
    '--format=iife',
    '--sourcemap',
    '--target=es2022',
    '--outfile=assets/dist/app.js',
    '--watch',
    '--servedir=.',
    `--serve=${PORT}`,
  ]],
];

const children = tasks.map(([script, args]) =>
  spawn(process.execPath, [script, ...args], { stdio: 'inherit' })
);

/** Stops every watcher when one of them exits or the terminal goes away. */
function shutdown(code = 0) {
  children.forEach((child) => child.kill());
  process.exit(code);
}

children.forEach((child) => child.on('exit', (code) => shutdown(code ?? 0)));
process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
