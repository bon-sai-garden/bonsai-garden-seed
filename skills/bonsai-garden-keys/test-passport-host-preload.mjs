// ---
// id: 01M6Y6KE0H04C0F6E4NA1DKMVH
// title: A preload under which any clock read, socket, DNS lookup, HTTP request or child process throws, for the host checks (T3)
// type: script
// tended-by: baisai
// created: 2026-11-08
// updated: 2026-11-08
// ---
//
// test-passport-host-preload.mjs — spec-passport.md 0.2.2 §8 T3 ("a preload sees no request, no socket, no DNS, no clock read in any check").
// Loaded with `node --import <this file> …`. Everything below is recorded in `globalThis.__hostAttempts` and then THROWS an Error whose message
// begins "forbidden in a check", so a check that tried would stop where it tried and the test would name what. What stays alive on purpose: a
// date PARSED from given numbers or text (`new Date(Date.UTC(...))`, `new Date('2026-11-08')`, which the real-day row uses) and the crypto the
// checks rest on. A parsed date reads no clock.

import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const attempts = [];
globalThis.__hostAttempts = attempts;
const trip = (what) => {
  attempts.push(what);
  throw new Error(`forbidden in a check: ${what}`);
};

// the clock
const RealDate = Date;
class GuardedDate extends RealDate {
  constructor(...args) {
    if (args.length === 0) trip('new Date()');
    super(...args);
  }
  static now() {
    return trip('Date.now()');
  }
}
globalThis.Date = GuardedDate;
performance.now = () => trip('performance.now()');
process.hrtime = Object.assign(() => trip('process.hrtime()'), { bigint: () => trip('process.hrtime.bigint()') });
process.uptime = () => trip('process.uptime()');

// the network and the world
const net = require('node:net');
for (const f of ['connect', 'createConnection']) net[f] = () => trip(`net.${f}`);
net.Socket.prototype.connect = function connect() {
  return trip('net.Socket.connect');
};
const dns = require('node:dns');
for (const f of ['lookup', 'resolve', 'resolve4', 'resolve6', 'reverse']) dns[f] = () => trip(`dns.${f}`);
for (const f of ['lookup', 'resolve', 'resolve4', 'resolve6', 'reverse']) dns.promises[f] = () => trip(`dns.promises.${f}`);
for (const m of ['node:http', 'node:https']) {
  const h = require(m);
  h.request = () => trip(`${m}.request`);
  h.get = () => trip(`${m}.get`);
}
globalThis.fetch = () => trip('fetch');
const cp = require('node:child_process');
for (const f of ['spawn', 'spawnSync', 'exec', 'execSync', 'execFile', 'execFileSync', 'fork']) cp[f] = () => trip(`child_process.${f}`);
