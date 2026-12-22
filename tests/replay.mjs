// Real browser integration test. Orbit takes 580 ms to show its result.
// An intentionally early 120 ms deadline must fail once and only once.
import assert from 'node:assert/strict';
import path from 'node:path';
import {demo} from '../scripts/demo.mjs';
const dest=path.resolve(process.argv[2]||'dist/replay-'+Date.now());
const report=await demo('orbit',dest,process.argv.includes('--draft'),true);
assert.equal(report.attempts.length,2);
assert.match(report.attempts[0].error,/Timeout/);
assert.equal(report.attempts[1].capture,true);
assert.equal(report.attempts[1].result.shots[2].ocr.matched,true);
console.log('Passed bounded browser replay and offline OCR');
