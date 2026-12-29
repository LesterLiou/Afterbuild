import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {execFileSync,spawnSync} from 'node:child_process';

test('Linux installer upgrades only its own link and launches without node on PATH',
 {skip:process.platform!=='linux'},t=>{
 const home=fs.mkdtempSync(path.join(os.tmpdir(),'afterbuild home-'));
 t.after(()=>fs.rmSync(home,{recursive:true,force:true}));
 const root=path.resolve(import.meta.dirname,'..'),bin=home+'/.local/bin';
 const cache=home+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin';
 for(const dir of [bin,cache])fs.mkdirSync(dir,{recursive:true});
 // Deliberately leave node out of the simulated terminal PATH.
 for(const cmd of ['bash','dirname','ln','mkdir','readlink'])fs.symlinkSync('/usr/bin/'+cmd,bin+'/'+cmd);
 fs.symlinkSync(process.execPath,cache+'/node');
 const cli=bin+'/afterbuild',install=root+'/scripts/install-local.sh';
 const opts={env:{HOME:home,PATH:bin},cwd:home,encoding:'utf8'};
 fs.symlinkSync(root+'/scripts/afterbuild.mjs',cli);
 for(let i=0;i<2;i++)assert.match(execFileSync('bash',[install],opts),/^Afterbuild \d/);
 assert.equal(fs.realpathSync(cli),root+'/scripts/afterbuild');
 assert.match(execFileSync('afterbuild',['--version'],opts),/^Afterbuild \d/);
 // A terminal with its own Node should retain priority over the fallback.
 fs.symlinkSync(process.execPath,bin+'/node');
 fs.unlinkSync(cache+'/node');
 fs.symlinkSync('/bin/false',cache+'/node');
 assert.match(execFileSync('afterbuild',['--version'],opts),/^Afterbuild \d/);
 fs.unlinkSync(cli);
 fs.symlinkSync('/bin/false',cli);
 assert.equal(spawnSync('bash',[install],opts).status,1);
 assert.equal(fs.readlinkSync(cli),'/bin/false');
});
