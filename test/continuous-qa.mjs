// =============================================================================
// 24/7 CONTINUOUS QA TESTER — runs all test suites on a loop
// Runs every 5 minutes, logs results, alerts on failures.
// =============================================================================

import { execSync } from 'child_process';
import { writeFileSync, readFileSync, existsSync } from 'fs';

const SUITES = [
  { name: 'v09-core', file: 'v09-check.mjs', critical: true },
  { name: 'v10-physics', file: 'v10-check.mjs', critical: true },
  { name: 'mobile', file: '_run-safe.mjs mobile-qa.mjs', critical: true },
  { name: 'g560-lowend', file: '_run-safe.mjs g560-check.mjs', critical: false },
];

const LOG_FILE = 'test/qa-log.json';
const INTERVAL = 5 * 60 * 1000; // 5 minutes
let runCount = 0;

function loadLog() {
  if (existsSync(LOG_FILE)) {
    try { return JSON.parse(readFileSync(LOG_FILE, 'utf-8')); } catch { }
  }
  return { runs: [], totalRuns: 0, totalPass: 0, totalFail: 0, lastFail: null };
}

function saveLog(log) {
  writeFileSync(LOG_FILE, JSON.stringify(log, null, 2));
}

function runSuite(suite) {
  try {
    const cmd = `timeout 90 node test/${suite.file} 2>&1`;
    const output = execSync(cmd, { encoding: 'utf-8', timeout: 100000 });
    const passed = output.includes('ALL') && output.includes('PASS') ||
                   output.includes('passed') ||
                   output.includes('PASSED');
    const fail = output.includes('FAIL') && !output.includes('PASSED');
    return { passed: passed && !fail, output: output.slice(-500) };
  } catch (e) {
    return { passed: false, output: e.message?.slice(0, 500) || 'timeout/error' };
  }
}

function runCycle() {
  runCount++;
  const timestamp = new Date().toISOString();
  console.log(`\n${'='.repeat(60)}`);
  console.log(`QA Cycle #${runCount} — ${timestamp}`);
  console.log('='.repeat(60));

  const results = {};
  let allPass = true;

  for (const suite of SUITES) {
    const r = runSuite(suite);
    results[suite.name] = r;
    const status = r.passed ? '✅ PASS' : '❌ FAIL';
    console.log(`  ${suite.name.padEnd(15)} ${status}`);
    if (!r.passed) {
      allPass = false;
      if (suite.critical) {
        console.log(`    CRITICAL FAILURE! Output: ${r.output.slice(0, 200)}`);
      }
    }
  }

  // Log
  const log = loadLog();
  log.totalRuns++;
  if (allPass) log.totalPass++; else log.totalFail++;
  if (!allPass) log.lastFail = { cycle: runCount, timestamp, results };
  log.runs.push({ cycle: runCount, timestamp, allPass, results });
  if (log.runs.length > 100) log.runs.shift(); // keep last 100
  saveLog(log);

  console.log(`\nSummary: ${allPass ? 'ALL PASS' : 'FAILURES'} | Total: ${log.totalPass}P/${log.totalFail}F over ${log.totalRuns} runs`);
  return allPass;
}

// Main loop
console.log('VELARA 24/7 Continuous QA Tester started');
console.log(`Running ${SUITES.length} suites every ${INTERVAL / 1000}s`);

// Run immediately
runCycle();

// Then loop
setInterval(() => {
  try {
    runCycle();
  } catch (e) {
    console.error('QA cycle error:', e.message);
  }
}, INTERVAL);
