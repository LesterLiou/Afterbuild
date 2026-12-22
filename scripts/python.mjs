import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
export const scripts=path.dirname(fileURLToPath(import.meta.url));
const venv=path.resolve(scripts,'..','.venv',process.platform==='win32'?'Scripts/python.exe':'bin/python');
export const python=process.env.AFTERBUILD_PYTHON||process.env.PROMO_PYTHON||(fs.existsSync(venv)?venv:'python3');
export function runPy(name,args){
 return execFileSync(python,[path.join(scripts,name),...args],{encoding:'utf8',maxBuffer:16*1024*1024});
}
