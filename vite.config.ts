import {defineConfig} from 'vite'
import {execSync} from 'node:child_process'
import {copyFileSync,existsSync} from 'node:fs'
let sha='local'
try{sha=execSync('git rev-parse --short HEAD').toString().trim()}catch{}
for(let ext of ['mjs','wasm']){
let file='ort-wasm-simd-threaded.'+ext
copyFileSync('node_modules/onnxruntime-web/dist/'+file,'public/models/'+file)}
for(let name of ['development','results']) if(existsSync('benchmark/'+name+'.json'))copyFileSync('benchmark/'+name+'.json','public/'+name+'.json')
export default defineConfig({base:'./',define:{__BUILD__:JSON.stringify(sha)},worker:{format:'es'}})
