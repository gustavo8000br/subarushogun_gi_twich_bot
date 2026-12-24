// Stability policy of the *-browser-only runner (OPS-30, FT-52): investigate, never rerun until green.
// `--repeat N` is for proving stability: every run is recorded and a single failure fails the script.

export function parseRunnerArgs(argv) {
  const options = { only: undefined, repeat: 1 };
  for (let index = 0; index < argv.length; index += 2) {
    const [name, value] = [argv[index], argv[index + 1]];
    if (name !== '--only' && name !== '--repeat') throw new Error(`Unknown option: ${name}`);
    if (!value) throw new Error(`${name} needs a value.`);
    if (name === '--only') options.only = value;
    else if (/^[1-9]\d*$/.test(value)) options.repeat = Number(value);
    else throw new Error('--repeat needs a positive integer.');
  }
  return options;
}

// A hung renderer can leave a script waiting forever: it is killed, which counts as a failed run.
export function killAfter(child, ms, onExpire) {
  const timer = setTimeout(() => {
    onExpire?.();
    child.kill('SIGKILL');
  }, ms);
  child.once('exit', () => clearTimeout(timer));
}

// Whole rounds (not N runs of one script in a row), so that order-dependent instability also shows up.
export async function runRounds(scripts, repeat, run) {
  const results = [];
  for (let round = 1; round <= repeat; round += 1) {
    for (const { file } of scripts) results.push({ file, round, code: await run(file, round) });
  }
  return results;
}

export function summarizeRuns(files, repeat, results) {
  let ok = files.length > 0;
  const lines = files.map((file) => {
    const runs = results.filter((result) => result.file === file);
    const failed = runs.filter(({ code }) => code !== 0).map(({ round }) => round);
    const passed = runs.length - failed.length;
    if (passed !== repeat) ok = false;
    return `${passed === repeat ? 'PASS' : 'FAIL'}  ${file}  ${passed}/${repeat}${failed.length ? ` (failed runs: ${failed.join(', ')})` : ''}`;
  });
  return { ok, lines };
}
