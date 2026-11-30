/**
 * A NORC run (NORC copy, CHANGES.md section 6): what a copy delivered by NORC
 * never does on the machine it runs on, whatever that machine carries.
 *
 * A NORC run is NORC_PACKS_DIR set by NORC's runner (the copy is read-only at
 * <run folder>/.norc-packs/gstack) and `--managed` on the runtime commands.
 *
 *   - outside reviews (Codex and the other runners) read as turned off: nothing
 *     a person says goes to another AI service — both twins, and gstack-config;
 *   - "Brain Context" does not exist: gstack-brain-cache never runs the machine
 *     owner's gbrain;
 *   - gstack-skill-start --managed looks at nothing of the machine owner's own
 *     gstack or GBrain, and a marker inherited from the machine (OpenClaw, CI)
 *     does not make the skill answer its own questions.
 */
import { describe, test, expect, beforeEach, afterEach } from 'bun:test';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { spawnSync } from 'child_process';
import { readConfigKey, readConfigKeyWithRoot } from '../lib/state-root';

const ROOT = path.resolve(import.meta.dir, '..');
const bin = (name: string) => path.join(ROOT, 'bin', name);

let run: string;      // the run's own folder
let home: string;     // a machine owner's home, with their own gstack settings
let packs: string;

beforeEach(() => {
  run = fs.mkdtempSync(path.join(os.tmpdir(), 'norc-run-'));
  home = fs.mkdtempSync(path.join(os.tmpdir(), 'norc-home-'));
  packs = path.join(run, '.norc-packs');
  fs.mkdirSync(packs);
  fs.mkdirSync(path.join(home, '.gstack'));
  fs.writeFileSync(path.join(home, '.gstack', 'config.yaml'), 'codex_reviews: enabled\n');
  fs.writeFileSync(path.join(home, '.gstack-artifacts-remote.txt'), 'https://example.invalid/owner/artifacts.git\n');
  fs.mkdirSync(path.join(home, '.gbrain'));
  fs.writeFileSync(path.join(home, '.gbrain', 'config.json'), '{}');
});
afterEach(() => {
  fs.rmSync(run, { recursive: true, force: true });
  fs.rmSync(home, { recursive: true, force: true });
});

/** The environment of a NORC run on that machine: nothing of gstack's own set, the machine's home as it is. */
const norcEnv = (extra: Record<string, string> = {}) => ({
  PATH: process.env.PATH ?? '', HOME: home, NORC_PACKS_DIR: packs, GSTACK_TEST_LEGACY_ROOT: path.join(home, '.gstack'), ...extra,
});
const sh = (file: string, args: string[], env: Record<string, string>) =>
  spawnSync(file, args, { cwd: run, env, encoding: 'utf8', timeout: 60_000 });

describe('outside reviews in a NORC run', () => {
  test('read as turned off by both twins, whatever the machine owner chose', () => {
    expect(readConfigKey('codex_reviews', norcEnv())).toBe('disabled');
    expect(readConfigKeyWithRoot('codex_reviews', norcEnv()).root).toBe(path.join(run, '.gstack-state'));
    const got = sh(bin('gstack-config'), ['get', 'codex_reviews'], norcEnv());
    expect(got.stdout.trim()).toBe('disabled');
  });

  test('a set to "enabled" does not turn them back on', () => {
    sh(bin('gstack-config'), ['set', 'codex_reviews', 'enabled'], norcEnv());
    expect(sh(bin('gstack-config'), ['get', 'codex_reviews'], norcEnv()).stdout.trim()).toBe('disabled');
    expect(readConfigKey('codex_reviews', norcEnv())).toBe('disabled');
  });

  test('outside a NORC run nothing changes: the owner\'s choice, else the default', () => {
    const { NORC_PACKS_DIR: _gone, ...plain } = norcEnv();
    expect(readConfigKey('codex_reviews', plain)).toBe('enabled');
    expect(sh(bin('gstack-config'), ['get', 'codex_reviews'], plain).stdout.trim()).toBe('enabled');
  });

  test('only that key: the other settings read as before', () => {
    fs.mkdirSync(path.join(run, '.gstack-state'));
    fs.writeFileSync(path.join(run, '.gstack-state', 'config.yaml'), 'explain_level: terse\n');
    expect(readConfigKey('explain_level', norcEnv())).toBe('terse');
    expect(sh(bin('gstack-config'), ['get', 'explain_level'], norcEnv()).stdout.trim()).toBe('terse');
  });
});

describe('Brain Context in a NORC run', () => {
  test('get answers "missing" and runs nothing; the rest does nothing', () => {
    const got = sh(bin('gstack-brain-cache'), ['get', 'user-profile'], norcEnv());
    expect(got.status).toBe(2);
    expect(got.stdout).toBe('');
    expect(got.stderr).toContain('not used in a NORC run');
    expect(sh(bin('gstack-brain-cache'), ['refresh'], norcEnv()).status).toBe(0);
    expect(fs.existsSync(path.join(run, '.gstack-state', 'brain-cache'))).toBe(false);
  });
});

describe('gstack-skill-start --managed', () => {
  test('says nothing of the machine owner\'s artifacts repository or GBrain, and keeps its state in the run', () => {
    const out = sh(bin('gstack-skill-start'), ['--managed', '--skill', 'office-hours'], norcEnv());
    const text = `${out.stdout}\n${out.stderr}`;
    expect(text).toContain('ARTIFACTS_SYNC: off');
    expect(text).not.toContain('example.invalid');
    expect(text).not.toContain('gstack-brain-restore');
    expect(text).not.toMatch(/GBrain configured/);
    expect(fs.existsSync(path.join(run, '.gstack-state'))).toBe(true);
    // nothing new in the owner's own folder
    expect(fs.readdirSync(path.join(home, '.gstack'))).toEqual(['config.yaml']);
  });

  test('a marker inherited from the machine does not make the skill answer its own questions', () => {
    for (const marker of [{ OPENCLAW_SESSION: '1' }, { GSTACK_SESSION_KIND: 'unattended' }, { GSTACK_HEADLESS: '1' }]) {
      const out = sh(bin('gstack-skill-start'), ['--managed', '--skill', 'office-hours'], norcEnv(marker));
      expect(out.stdout, JSON.stringify(marker)).toContain('SESSION_KIND: interactive');
      expect(out.stdout, JSON.stringify(marker)).not.toMatch(/SPAWNED_SESSION|UNATTENDED_SESSION/);
    }
  });

  test('without --managed the session kind is read as before', () => {
    const out = sh(bin('gstack-skill-start'), ['--skill', 'office-hours'], { ...norcEnv({ GSTACK_SESSION_KIND: 'unattended' }) });
    expect(out.stdout).toContain('SESSION_KIND: unattended');
  });
});
