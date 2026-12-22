import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {inspectChanges} from '../scripts/changes.mjs';

test('read committed changes and feature evidence without touching uncommitted work',t=>{
 const repo=fs.mkdtempSync(path.join(os.tmpdir(),'ab-history-'));
 t.after(()=>fs.rmSync(repo,{recursive:true,force:true}));
 const git=(...args)=>execFileSync('git',['-C',repo,...args]);
 git('init','-q','-b','main');
 const commit=msg=>{git('add','index.html');git('-c','user.name=Test','-c','user.email=test@example.invalid','commit','-qm',msg)};
 const page=repo+'/index.html';
 fs.writeFileSync(page,'<p>one</p>');commit('initial');
 fs.writeFileSync(page,'<button id="switch">go</button>');commit('feat: add switch');
 fs.writeFileSync(page,'private changes');
 const report=inspectChanges(repo,'HEAD^','HEAD');
 assert.equal(report.files.length,1);
 assert.equal(report.featureCandidates.length,1);
 assert.deepEqual(report.evidence[0].names,['switch']);
 assert.equal(fs.readFileSync(page,'utf8'),'private changes');
 assert.throws(()=>inspectChanges(repo,'HEAD','HEAD'));
});
test('release subtitle locales are normalized before capture',async()=>{
 const {releaseLanguage}=await import('../scripts/changes.mjs');
 assert.equal(releaseLanguage('zh-TW'),'zho');
 assert.equal(releaseLanguage('en'),'eng');
 assert.equal(releaseLanguage('zho'),'zho');
 assert.throws(()=>releaseLanguage('invalid'));
});
