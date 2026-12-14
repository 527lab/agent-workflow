'use strict';
// Tests for scripts/scan-sensitive. Every "sensitive" fixture is assembled at
// runtime inside a temporary git repo; nothing sensitive-looking is stored in
// this repository (string pieces are joined so this file itself stays clean).

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const SCANNER = path.join(__dirname, '..', 'scripts', 'scan-sensitive');
const REPO_ROOT = path.join(__dirname, '..');

function cleanEnv(extra = {}) {
  const env = { ...process.env, ...extra };
  if (!('SENSITIVE_DENYLIST' in extra)) delete env.SENSITIVE_DENYLIST;
  return env;
}

function makeRepo(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scan-sensitive-'));
  const git = (...a) => {
    const r = spawnSync('git', ['-C', dir, ...a], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
  };
  git('init', '-q');
  for (const [name, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), content);
  }
  git('add', '-A');
  return dir;
}

function run(dir, { env = {}, args = [] } = {}) {
  const r = spawnSync(process.execPath, [SCANNER, '--root', dir, ...args], {
    encoding: 'utf8',
    env: cleanEnv(env),
  });
  return { code: r.status, out: r.stdout, err: r.stderr, all: r.stdout + r.stderr };
}

const DENY = { SENSITIVE_DENYLIST: 'zz-never' + '-present-term' };
const ip = (...o) => o.join('.');

test('clean repo passes with a denylist present', () => {
  const dir = makeRepo({ 'a.txt': 'hello world\n', 'docs/b.md': 'public text, 8.8.8.8, ok\n' });
  const r = run(dir, { env: DENY });
  assert.equal(r.code, 0, r.all);
  assert.match(r.out, /0 hits/);
});

const GENERAL_CASES = [
  ['private-ipv4', ip(10, 1, 2, 3)],
  ['private-ipv4', ip(172, 16, 0, 9)],
  ['private-ipv4', ip(172, 31, 255, 1)],
  ['private-ipv4', ip(192, 168, 1, 20)],
  ['private-ipv4', ip(100, 64, 0, 1)],
  ['private-ipv4', ip(100, 127, 9, 9)],
  ['email', 'someone' + '@' + 'corp' + '.test'],
  ['container-id', 'C' + 'T' + '204'],
  ['container-id', 'vm' + '-' + '1010'],
  ['vpn-tunnel', 'tail' + 'scale up'],
  ['vpn-tunnel', 'host.tail1234.' + 'ts' + '.net'],
  ['vpn-tunnel', 'wire' + 'guard peer'],
  ['vpn-tunnel', 'ng' + 'rok http 80'],
  ['token-like', 'ghp_' + 'a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7R8'],
  ['token-like', 'AK' + 'IA' + 'ABCDEFGHIJKLMNOP'],
  ['token-like', '-----' + 'BEGIN ' + 'RSA PRIVATE KEY' + '-----'],
  ['token-like', 'api_key = "' + 'abcdefghij0123456789ABCD' + '"'],
];

for (const [rule, fixture] of GENERAL_CASES) {
  test(`hit: ${rule} (${rule}-fixture ${GENERAL_CASES.findIndex((c) => c[1] === fixture)})`, () => {
    const dir = makeRepo({ 'ok.txt': 'fine\n', 'src/x.txt': `line one\nvalue: ${fixture} end\n` });
    const r = run(dir, { env: DENY });
    assert.equal(r.code, 1, r.all);
    assert.ok(r.out.includes(`src/x.txt:2: ${rule}`), r.out);
    assert.ok(!r.out.includes('ok.txt:'), 'clean file must not be reported');
    assert.ok(!r.all.includes(fixture), 'matched content must not be printed');
  });
}

test('no hit: public IPs, range edges, allowed email domains', () => {
  const text = [
    ip(8, 8, 8, 8),
    ip(172, 32, 0, 1),
    ip(172, 15, 0, 1),
    ip(100, 128, 0, 1),
    ip(100, 63, 0, 1),
    ip(11, 0, 0, 1),
    ip(192, 169, 0, 1),
    'v' + ip(10, 0, 0, 1, 5), // five dotted numbers is a version string, not an address
    'a' + '@' + 'example.com',
    'b' + '@' + 'example.org',
    'c' + '@' + 'example.invalid',
    'noreply' + '@' + 'corp.test',
    'CT' + ' 12 or CT ' + '12345',
  ].join('\n');
  const dir = makeRepo({ 'edges.txt': text + '\n' });
  const r = run(dir, { env: DENY });
  assert.equal(r.code, 0, r.all);
});

test('denylist via env: case-insensitive, term never printed', () => {
  const term = 'Quux' + 'Widget';
  const dir = makeRepo({ 'n.txt': `x\nsome ${term.toUpperCase()} here\n` });
  const r = run(dir, { env: { SENSITIVE_DENYLIST: `# comment\n\n${term.toLowerCase()}\n` } });
  assert.equal(r.code, 1, r.all);
  assert.ok(r.out.includes('n.txt:2: denylist'), r.out);
  assert.ok(!r.all.toLowerCase().includes(term.toLowerCase()), 'denylist term must not be printed');
});

test('denylist via --denylist file', () => {
  const term = 'Frob' + 'nicate';
  const dir = makeRepo({ 'n.txt': `${term}\n` });
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'deny-')), 'list.txt');
  fs.writeFileSync(f, `other\n  ${term.toUpperCase()}  \n`);
  const r = run(dir, { args: ['--denylist', f] });
  assert.equal(r.code, 1, r.all);
  assert.ok(r.out.includes('n.txt:1: denylist'));
  assert.ok(!r.all.toLowerCase().includes(term.toLowerCase()));
});

test('file name hits are reported without printing the name', () => {
  const term = 'Snaf' + 'fu';
  const dir = makeRepo({ [`notes-${term}.txt`]: 'clean content\n', 'b.txt': 'x\n' });
  const r = run(dir, { env: { SENSITIVE_DENYLIST: term } });
  assert.equal(r.code, 1, r.all);
  assert.match(r.out, /<tracked file #\d+>: denylist \(file name\)/);
  assert.ok(!r.all.toLowerCase().includes(term.toLowerCase()));
});

test('general rules also apply to file names, and the name is masked', () => {
  const name = 'srv-' + ip(192, 168, 7, 7) + '.txt';
  const dir = makeRepo({ [name]: 'clean\n' });
  const r = run(dir, { env: DENY });
  assert.equal(r.code, 1, r.all);
  assert.match(r.out, /private-ipv4 \(file name\)/);
  assert.ok(!r.all.includes(ip(192, 168, 7, 7)));
});

test('fail closed: missing, empty or unreadable denylist is never a pass', () => {
  const dir = makeRepo({ 'a.txt': 'clean\n' });
  for (const env of [{}, { SENSITIVE_DENYLIST: '' }, { SENSITIVE_DENYLIST: ' \n# only a comment\n\n' }]) {
    const r = run(dir, { env });
    assert.equal(r.code, 2, JSON.stringify(env) + r.all);
    assert.match(r.err, /fail closed/);
    assert.ok(!/0 hits/.test(r.out), 'must not claim a clean result');
  }
  const r = run(dir, { args: ['--denylist', path.join(dir, 'does-not-exist.txt')] });
  assert.equal(r.code, 2, r.all);
  assert.match(r.err, /fail closed/);
  const empty = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'deny-')), 'empty.txt');
  fs.writeFileSync(empty, '\n');
  assert.equal(run(dir, { args: ['--denylist', empty] }).code, 2);
});

test('only tracked files are scanned; binary files are skipped', () => {
  const dir = makeRepo({ 'a.txt': 'clean\n' });
  fs.writeFileSync(path.join(dir, 'untracked.txt'), ip(10, 9, 9, 9) + '\n');
  fs.writeFileSync(path.join(dir, 'bin.dat'), Buffer.concat([Buffer.from([0, 1, 2]), Buffer.from(ip(10, 9, 9, 9))]));
  spawnSync('git', ['-C', dir, 'add', 'bin.dat']);
  const r = run(dir, { env: DENY });
  assert.equal(r.code, 0, r.all);
  assert.match(r.out, /1 skipped/);
});

test('not a git repository is an error, not a pass', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nogit-'));
  const r = run(dir, { env: DENY });
  assert.equal(r.code, 2, r.all);
});

test('this repository passes its own scan (dummy denylist)', () => {
  const r = run(REPO_ROOT, { env: DENY });
  assert.equal(r.code, 0, r.all);
});
