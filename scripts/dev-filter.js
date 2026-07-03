#!/usr/bin/env bun
// Filter script to suppress system warnings from dev output

import { spawn } from 'child_process';

const vite = spawn('bun', ['vite'], {
  stdio: ['inherit', 'inherit', 'pipe'],
  shell: true
});

vite.stderr.on('data', (data) => {
  const str = data.toString();

  // Filter out fontconfig warnings
  if (str.includes('Fontconfig warning')) return;

  // Filter out Chrome V8 sync errors
  if (str.includes('GetVSyncParametersIfAvailable')) return;

  // Pass through other errors
  process.stderr.write(data);
});

vite.on('close', (code) => {
  process.exit(code);
});
