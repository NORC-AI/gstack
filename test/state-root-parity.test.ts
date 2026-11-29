/**
 * Parity: lib/state-root.ts (TS) and bin/gstack-state-root.sh (bash) are the
 * two owners of the one state-root chain. Every row runs through both with an
 * empty PATH (the bash twin must use builtins only — hooks call it on every
 * tool use) and must produce byte-identical roots and config readings.
 * The NORC copy adds one slot, a NORC run (NORC_PACKS_DIR), after the three
 * explicit variables and before plugin data: its rows are at the end.
 */
import { describe, test, expect, beforeAll, afterAll } from 'bun:test';
import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { resolveStateRoot, readConfigKey } from '../lib/state-root';

const ROOT = path.resolve(import.meta.dir, '..');
const TWIN = path.join(ROOT, 'bin', 'gstack-state-root.sh').replace(/\\/g, '/');
const BASH = Bun.which('bash') ?? '/bin/bash';

type Row = { name: string; env: Record<string, string>; win?: boolean };

// On a Windows host the MSYS runtime fills HOME before Git Bash starts, so a
// row that leaves HOME unset or empty reaches the bash twin with the runtime's
// HOME. Those rows compare both twins under the HOME the child actually saw;
// the unset-HOME branches themselves are covered on POSIX hosts.
const HOST_FILLS_HOME = process.platform === 'win32';

function bashEval(row: Row, body: string): { out: string; home: string } {
  const ostype = row.win ? 'msys' : 'linux-gnu';
  const r = spawnSync(BASH, ['-c', `OSTYPE=${ostype}; printf '%s\\0' "\${HOME-}"; . "${TWIN}" && ${body}`], {
    env: { USERPROFILE: '', ...row.env, PATH: '' },
    encoding: 'utf-8',
    timeout: 10_000,
  });
  if (r.status !== 0) throw new Error(`bash twin failed for ${row.name}: ${r.stderr}`);
  const split = r.stdout.indexOf('\0');
  return { home: r.stdout.slice(0, split), out: r.stdout.slice(split + 1) };
}

function tsEnv(row: Row, childHome: string): Record<string, string> {
  const env: Record<string, string> = { USERPROFILE: '', ...row.env };
  if (HOST_FILLS_HOME && !row.env.HOME) env.HOME = childHome;
  return env;
}

const A = '/state/a', B = '/state/b', C = '/state/c';
// A NORC run: the runner exports the run's packs folder; state goes beside it.
const PACKS = '/runs/42/.norc-packs', RUN_STATE = '/runs/42/.gstack-state';
const rootRows: Row[] = [
  { name: 'nothing set, HOME set', env: { HOME: '/home/u' } },
  { name: 'GSTACK_STATE_ROOT alone', env: { HOME: '/home/u', GSTACK_STATE_ROOT: A } },
  { name: 'GSTACK_HOME alone', env: { HOME: '/home/u', GSTACK_HOME: B } },
  { name: 'GSTACK_STATE_DIR alone', env: { HOME: '/home/u', GSTACK_STATE_DIR: C } },
  { name: 'STATE_ROOT + HOME differ', env: { HOME: '/home/u', GSTACK_STATE_ROOT: A, GSTACK_HOME: B } },
  { name: 'STATE_ROOT + STATE_DIR differ', env: { HOME: '/home/u', GSTACK_STATE_ROOT: A, GSTACK_STATE_DIR: C } },
  { name: 'GSTACK_HOME + STATE_DIR differ', env: { HOME: '/home/u', GSTACK_HOME: B, GSTACK_STATE_DIR: C } },
  { name: 'all three differ', env: { HOME: '/home/u', GSTACK_STATE_ROOT: A, GSTACK_HOME: B, GSTACK_STATE_DIR: C } },
  { name: 'plugin data with gstack plugin root', env: { HOME: '/home/u', CLAUDE_PLUGIN_DATA: '/plug', CLAUDE_PLUGIN_ROOT: '/plugins/gstack' } },
  { name: 'plugin data with mixed-case gstack root', env: { HOME: '/home/u', CLAUDE_PLUGIN_DATA: '/plug', CLAUDE_PLUGIN_ROOT: '/plugins/GStack-1.2' } },
  { name: 'plugin data with foreign plugin root', env: { HOME: '/home/u', CLAUDE_PLUGIN_DATA: '/plug', CLAUDE_PLUGIN_ROOT: '/plugins/codex' } },
  { name: 'plugin data without plugin root', env: { HOME: '/home/u', CLAUDE_PLUGIN_DATA: '/plug' } },
  { name: 'GSTACK_STATE_DIR beats plugin data', env: { HOME: '/home/u', GSTACK_STATE_DIR: C, CLAUDE_PLUGIN_DATA: '/plug', CLAUDE_PLUGIN_ROOT: '/plugins/gstack' } },
  { name: 'empty strings count as unset', env: { HOME: '/home/u', GSTACK_STATE_ROOT: '', GSTACK_HOME: '', GSTACK_STATE_DIR: '', CLAUDE_PLUGIN_DATA: '', CLAUDE_PLUGIN_ROOT: '' } },
  { name: 'empty STATE_ROOT falls to GSTACK_HOME', env: { HOME: '/home/u', GSTACK_STATE_ROOT: '', GSTACK_HOME: B } },
  { name: 'empty plugin data with gstack root', env: { HOME: '/home/u', CLAUDE_PLUGIN_DATA: '', CLAUDE_PLUGIN_ROOT: '/plugins/gstack' } },
  { name: 'unset HOME', env: {} },
  { name: 'empty HOME', env: { HOME: '' } },
  { name: 'unset HOME ignores USERPROFILE off Windows', env: { USERPROFILE: 'C:/Users/u' } },
  { name: 'path with spaces and newline', env: { HOME: '/home/u', GSTACK_HOME: '/state/with space\n' } },
  { name: 'Windows: HOME unset uses USERPROFILE', env: { USERPROFILE: 'C:/Users/u' }, win: true },
  { name: 'Windows: HOME wins over USERPROFILE', env: { HOME: '/c/Users/h', USERPROFILE: 'C:/Users/u' }, win: true },
  { name: 'Windows: nothing set', env: {}, win: true },
  { name: 'Windows: GSTACK_HOME backslash path', env: { GSTACK_HOME: 'C:\\gstack\\state', USERPROFILE: 'C:/Users/u' }, win: true },
  { name: 'NORC_PACKS_DIR alone', env: { HOME: '/home/u', NORC_PACKS_DIR: PACKS } },
  { name: 'NORC_PACKS_DIR without HOME', env: { NORC_PACKS_DIR: PACKS } },
  { name: 'GSTACK_STATE_ROOT beats NORC_PACKS_DIR', env: { HOME: '/home/u', GSTACK_STATE_ROOT: A, NORC_PACKS_DIR: PACKS } },
  { name: 'GSTACK_HOME beats NORC_PACKS_DIR', env: { HOME: '/home/u', GSTACK_HOME: B, NORC_PACKS_DIR: PACKS } },
  { name: 'GSTACK_STATE_DIR beats NORC_PACKS_DIR', env: { HOME: '/home/u', GSTACK_STATE_DIR: C, NORC_PACKS_DIR: PACKS } },
  { name: 'a relative GSTACK_STATE_ROOT still beats NORC_PACKS_DIR', env: { HOME: '/home/u', GSTACK_STATE_ROOT: '.gstack-state', NORC_PACKS_DIR: PACKS } },
  { name: 'NORC_PACKS_DIR beats gstack plugin data', env: { HOME: '/home/u', NORC_PACKS_DIR: PACKS, CLAUDE_PLUGIN_DATA: '/plug', CLAUDE_PLUGIN_ROOT: '/plugins/gstack' } },
  { name: 'empty NORC_PACKS_DIR counts as unset', env: { HOME: '/home/u', NORC_PACKS_DIR: '' } },
  { name: 'empty NORC_PACKS_DIR falls to gstack plugin data', env: { HOME: '/home/u', NORC_PACKS_DIR: '', CLAUDE_PLUGIN_DATA: '/plug', CLAUDE_PLUGIN_ROOT: '/plugins/gstack' } },
  { name: 'empty explicit variables fall to NORC_PACKS_DIR', env: { HOME: '/home/u', GSTACK_STATE_ROOT: '', GSTACK_HOME: '', GSTACK_STATE_DIR: '', NORC_PACKS_DIR: PACKS } },
  { name: 'NORC_PACKS_DIR with one trailing slash', env: { HOME: '/home/u', NORC_PACKS_DIR: `${PACKS}/` } },
  { name: 'NORC_PACKS_DIR with several trailing slashes', env: { HOME: '/home/u', NORC_PACKS_DIR: `${PACKS}///` } },
  { name: 'NORC_PACKS_DIR directly under /', env: { HOME: '/home/u', NORC_PACKS_DIR: '/packs' } },
  { name: 'NORC_PACKS_DIR is /', env: { HOME: '/home/u', NORC_PACKS_DIR: '/' } },
  { name: 'NORC_PACKS_DIR is //', env: { HOME: '/home/u', NORC_PACKS_DIR: '//' } },
  { name: 'NORC_PACKS_DIR with no slash', env: { HOME: '/home/u', NORC_PACKS_DIR: '.norc-packs' } },
  { name: 'NORC_PACKS_DIR with no slash but a trailing one', env: { HOME: '/home/u', NORC_PACKS_DIR: '.norc-packs/' } },
  { name: 'NORC_PACKS_DIR relative', env: { HOME: '/home/u', NORC_PACKS_DIR: 'run/.norc-packs' } },
  { name: 'NORC_PACKS_DIR with spaces and newlines', env: { HOME: '/home/u', NORC_PACKS_DIR: '/runs/with space\n/.norc-packs\n' } },
  { name: 'NORC_PACKS_DIR whose parent ends in a newline', env: { HOME: '/home/u', NORC_PACKS_DIR: '/runs/42\n/.norc-packs' } },
  { name: 'Windows: NORC_PACKS_DIR with forward slashes', env: { NORC_PACKS_DIR: 'C:/runs/42/.norc-packs', USERPROFILE: 'C:/Users/u' }, win: true },
  { name: 'Windows: NORC_PACKS_DIR backslash path', env: { NORC_PACKS_DIR: 'C:\\runs\\42\\.norc-packs', USERPROFILE: 'C:/Users/u' }, win: true },
];

describe('state root parity (bash twin vs lib/state-root.ts)', () => {
  for (const row of rootRows) {
    test(row.name, () => {
      const bash = bashEval(row, 'gstack_state_root; printf x');
      expect(bash.out.replace(/x$/, '')).toBe(resolveStateRoot(tsEnv(row, bash.home), row.win ? 'win32' : 'linux'));
    });
  }

  test('precedence is GSTACK_STATE_ROOT, GSTACK_HOME, GSTACK_STATE_DIR, a NORC run, gstack plugin data, $HOME/.gstack, .gstack', () => {
    const plugin = { HOME: '/home/u', CLAUDE_PLUGIN_DATA: '/plug', CLAUDE_PLUGIN_ROOT: '/x/gstack' };
    const base = { ...plugin, NORC_PACKS_DIR: PACKS };
    expect(resolveStateRoot({ ...base, GSTACK_STATE_ROOT: A, GSTACK_HOME: B, GSTACK_STATE_DIR: C }, 'linux')).toBe(A);
    expect(resolveStateRoot({ ...base, GSTACK_HOME: B, GSTACK_STATE_DIR: C }, 'linux')).toBe(B);
    expect(resolveStateRoot({ ...base, GSTACK_STATE_DIR: C }, 'linux')).toBe(C);
    expect(resolveStateRoot(base, 'linux')).toBe(RUN_STATE);
    expect(resolveStateRoot(plugin, 'linux')).toBe('/plug');
    expect(resolveStateRoot({ HOME: '/home/u' }, 'linux')).toBe('/home/u/.gstack');
    expect(resolveStateRoot({}, 'linux')).toBe('.gstack');
  });

  // The NORC copy's slot (CHANGES.md section 5). The rows above only say the
  // twins agree; these say what both must answer.
  test('a NORC run keeps state in <parent of NORC_PACKS_DIR>/.gstack-state, in both twins', () => {
    const expected: Array<[string, string]> = [
      [PACKS, RUN_STATE],
      [`${PACKS}/`, RUN_STATE],
      [`${PACKS}///`, RUN_STATE],
      ['/run with space/.norc-packs', '/run with space/.gstack-state'],
      ['/packs', '/.gstack-state'],
      ['/', '/.gstack-state'],
      ['run/.norc-packs', 'run/.gstack-state'],
      ['.norc-packs', '.gstack-state'],
    ];
    for (const [packs, root] of expected) {
      const row: Row = { name: `NORC_PACKS_DIR=${packs}`, env: { HOME: '/home/u', NORC_PACKS_DIR: packs } };
      expect(`${packs} -> ${resolveStateRoot(row.env, 'linux')}`).toBe(`${packs} -> ${root}`);
      expect(`${packs} -> ${bashEval(row, 'gstack_state_root; printf x').out.replace(/x$/, '')}`).toBe(`${packs} -> ${root}`);
      const selected = bashEval(row, 'gstack_state_root_select; printf %s "$_gstack_sr_var"').out;
      expect(selected).toBe('NORC_PACKS_DIR');
    }
  });

  test('a NORC run never resolves to the home default, and an explicit variable still moves it', () => {
    const env = { HOME: '/home/u', NORC_PACKS_DIR: PACKS };
    expect(resolveStateRoot(env, 'linux')).not.toContain('/home/u');
    expect(bashEval({ name: 'norc', env }, 'gstack_state_root; printf x').out).toBe(`${RUN_STATE}x`);
    for (const name of ['GSTACK_STATE_ROOT', 'GSTACK_HOME', 'GSTACK_STATE_DIR']) {
      const moved = { ...env, [name]: A };
      expect(resolveStateRoot(moved, 'linux')).toBe(A);
      expect(bashEval({ name, env: moved }, 'gstack_state_root_select; printf %s "$_gstack_sr_root|$_gstack_sr_var"').out).toBe(`${A}|${name}`);
    }
  });
});

describe('config key parity (gstack_read_config_key vs readConfigKey)', () => {
  let tmp: string;
  let resolved: string, home: string, legacyOverride: string, norcPacks: string;

  beforeAll(() => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-cfg-parity-'));
    resolved = path.join(tmp, 'resolved');
    home = path.join(tmp, 'home');
    legacyOverride = path.join(tmp, 'legacy');
    fs.mkdirSync(resolved, { recursive: true });
    fs.mkdirSync(path.join(home, '.gstack'), { recursive: true });
    fs.mkdirSync(legacyOverride, { recursive: true });
    fs.writeFileSync(path.join(resolved, 'config.yaml'), [
      '# telemetry: off   (comment lines never match)',
      'telemetry: community',
      'codex_reviews: enabled',
      'update_check:   true   ',
      'memorable_recall: on\r',
      'proactive: true',
      'proactive: false',
      'founder_resources: true',
      'empty_key:',
    ].join('\n'));
    fs.writeFileSync(path.join(home, '.gstack', 'config.yaml'), [
      'telemetry: anonymous',
      'codex_reviews: disabled',
      'memorable_recall: bogus',
      'proactive: true',
      'founder_resources: false',
      'only_legacy: yes',
    ].join('\n'));
    fs.writeFileSync(path.join(legacyOverride, 'config.yaml'), 'telemetry: off\nupdate_check: false');
    norcPacks = path.join(tmp, 'run', '.norc-packs').replace(/\\/g, '/');
    fs.mkdirSync(path.join(tmp, 'run', '.gstack-state'), { recursive: true });
    fs.copyFileSync(path.join(resolved, 'config.yaml'), path.join(tmp, 'run', '.gstack-state', 'config.yaml'));
  });
  afterAll(() => fs.rmSync(tmp, { recursive: true, force: true }));

  const keys = ['telemetry', 'codex_reviews', 'update_check', 'memorable_recall', 'proactive', 'founder_resources', 'empty_key', 'only_legacy', 'missing'];

  test('every key reads identically through both twins, with and without the test legacy override', () => {
    const envs: Row[] = [
      { name: 'resolved + real home', env: { HOME: home, GSTACK_HOME: resolved } },
      { name: 'legacy override', env: { HOME: home, GSTACK_HOME: resolved, GSTACK_TEST_LEGACY_ROOT: legacyOverride } },
      { name: 'resolved is the default root', env: { HOME: home } },
      { name: 'no HOME', env: { GSTACK_HOME: resolved } },
      { name: 'Windows USERPROFILE home', env: { USERPROFILE: home, GSTACK_HOME: resolved }, win: true },
      // A NORC run: the resolved root is <parent of NORC_PACKS_DIR>/.gstack-state;
      // merged privacy keys are still read from $HOME/.gstack.
      { name: 'NORC run + real home', env: { HOME: home, NORC_PACKS_DIR: norcPacks } },
      { name: 'NORC run, no HOME', env: { NORC_PACKS_DIR: norcPacks } },
    ];
    for (const row of envs) {
      for (const key of keys) {
        const bash = bashEval(row, `gstack_read_config_key ${key}; printf x`);
        const ts = readConfigKey(key, tsEnv(row, bash.home), row.win ? 'win32' : 'linux') ?? '';
        expect(`${row.name}/${key}=${bash.out.replace(/x$/, '')}`).toBe(`${row.name}/${key}=${ts}`);
      }
    }
  });

  test('merged keys take the most restrictive value; other keys read the resolved root only', () => {
    const env = { HOME: home, GSTACK_HOME: resolved };
    expect(readConfigKey('telemetry', env, 'linux')).toBe('anonymous');
    expect(readConfigKey('codex_reviews', env, 'linux')).toBe('disabled');
    expect(readConfigKey('update_check', env, 'linux')).toBe('true');
    expect(readConfigKey('memorable_recall', env, 'linux')).toBe('bogus');
    expect(readConfigKey('proactive', env, 'linux')).toBe('false');
    expect(readConfigKey('founder_resources', env, 'linux')).toBe('true');
    expect(readConfigKey('only_legacy', env, 'linux')).toBeNull();
    expect(readConfigKey('empty_key', env, 'linux')).toBeNull();
    const overridden = { ...env, GSTACK_TEST_LEGACY_ROOT: legacyOverride };
    expect(readConfigKey('telemetry', overridden, 'linux')).toBe('off');
    expect(readConfigKey('codex_reviews', overridden, 'linux')).toBe('enabled');
  });

  test('a NORC run reads its own root, and merged privacy keys from $HOME/.gstack too', () => {
    const env = { HOME: home, NORC_PACKS_DIR: norcPacks };
    expect(resolveStateRoot(env, 'linux')).toBe(`${path.dirname(norcPacks)}/.gstack-state`);
    expect(readConfigKey('telemetry', env, 'linux')).toBe('anonymous');
    expect(readConfigKey('codex_reviews', env, 'linux')).toBe('disabled');
    expect(readConfigKey('proactive', env, 'linux')).toBe('false');
    expect(readConfigKey('founder_resources', env, 'linux')).toBe('true');
    expect(readConfigKey('only_legacy', env, 'linux')).toBeNull();
  });
});
