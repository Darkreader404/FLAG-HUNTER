import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempDisposableSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

test('Binwalk check is local, uses a fixed postcard and leaves the notebook closed', () => {
  using project = mkdtempDisposableSync(join(tmpdir(), 'postcard test '));
  const launcher = join(project.path, 'flag-hunter');
  copyFileSync(new URL('../flag-hunter', import.meta.url), launcher);
  const run = () => spawnSync(launcher, ['--json', 'binwalk'], {
    cwd: tmpdir(), input: 'ignored', encoding: 'utf8', timeout: 3000,
  });
  const missing = run();
  assert.equal(missing.status, 1);
  assert.match(JSON.parse(missing.stderr).error, /unavailable/);

  const tools = join(project.path, '.tools', 'binwalk');
  mkdirSync(tools, { recursive: true });
  writeFileSync(join(tools, 'binwalk'), `#!/bin/sh
[ "$#" -eq 1 ] || exit 2
if read -r data; then exit 3; fi
case "$1" in
  --version) echo 'binwalk 3.1.0' ;;
  .tools/binwalk/postcard.gz) echo 'gzip compressed data' ;;
  *) exit 4 ;;
esac
`, { mode: 0o700 });
  const sample = join(tools, 'postcard.gz');
  writeFileSync(sample, Buffer.from(
    'H4sIAAAAAAAAA3NUSMtMLsnMz0vMUSjILy5JTixKUUjLL1IoyUhVcPNxdNf1CPULcQ0CieUmlijkpBYX5+fpcQEAXcOnzjgAAAA=',
    'base64',
  ));
  const ready = run();
  assert.equal(ready.status, 0, ready.stderr);
  assert.deepEqual(JSON.parse(ready.stdout), {
    tool: 'binwalk', version: '3.1.0', sample: 'postcard.gz', format: 'gzip', verified: true,
  });
  writeFileSync(sample, 'different');
  const changed = run();
  assert.equal(changed.status, 1);
  assert.match(JSON.parse(changed.stderr).error, /changed/);
  assert.equal(existsSync(join(project.path, '.flag-hunter')), false);
});

test('Binwalk check refuses extra arguments through the normal CLI validator', () => {
  const out = spawnSync('./flag-hunter', ['--json', 'binwalk', 'another-file'], { encoding: 'utf8' });
  assert.equal(out.status, 1);
  assert.match(JSON.parse(out.stderr).error, /arguments/);
});
