const fs=require('fs'),p=__dirname+'/';
const S=fs.readFileSync(p+'node_modules/three/examples/jsm/shaders/SMAAShader.js','utf8'),P=fs.readFileSync(p+'node_modules/three/examples/jsm/postprocessing/SMAAPass.js','utf8');
const blk=[...S.matchAll(/(vertexShader|fragmentShader): \/\* glsl \*\/`([\s\S]*?)`/g)].map(m=>m[2]);if(blk.length!==6)throw Error('smaa '+blk.length);
const b64=[...P.matchAll(/'(data:image\/png;base64,[^']+)'/g)].map(m=>m[1]);if(b64.length!==2)throw Error('smaa tex '+b64.length);
const smaa=`/* SMAA 著色器與查表：取自 three.js r160 examples（MIT） */\nconst SMAA_VS1=${JSON.stringify(blk[0])},SMAA_FS1=${JSON.stringify(blk[1])},SMAA_VS2=${JSON.stringify(blk[2])},SMAA_FS2=${JSON.stringify(blk[3])},SMAA_VS3=${JSON.stringify(blk[4])},SMAA_FS3=${JSON.stringify(blk[5])};\nconst SMAA_AREA='${b64[0]}',SMAA_SEARCH='${b64[1]}';\n`;
const files=fs.readdirSync(p+'src').filter(f=>/^\d\d_.*\.js$/.test(f)).sort();
/* cfg 需要 renderer，因此排在 01 之後 */
const order=['01_dx.js','01_core.js','00_cfg.js',...files.filter(f=>!/^0[01]_/.test(f))];
let js=order.map(f=>{const s=fs.readFileSync(p+'src/'+f,'utf8');return `/* ═════ ${f.replace(/^\d\d_|\.js$/g,'')} ═════ */\n`+(f==='07_post.js'?smaa:'')+s;}).join('\n');
const shell=fs.readFileSync(p+'src/shell.html','utf8');
const o=shell.replace('/*__GAME__*/',()=>js);
fs.mkdirSync(p+'out',{recursive:true});fs.writeFileSync(p+'out/wilds.html',o);
/* 網頁版：同一份原始碼，只切換版本旗標 */if(!o.includes('/*__WEB__*/false'))throw Error('找不到版本旗標');const w=o.replace('/*__WEB__*/false','true');fs.writeFileSync(p+'out/wilds-web.html',w);fs.writeFileSync(p+'index.html',w);
/* 語法檢查 */
const m=o.match(/<script>([\s\S]*)<\/script>/);try{new Function(m[1]);}catch(e){fs.writeFileSync(require('os').tmpdir()+'/nyanko_chk.js',m[1]);require('child_process').spawnSync('node',['--check',require('os').tmpdir()+'/nyanko_chk.js'],{stdio:'inherit'});process.exit(1);}
console.log('ok',(o.length/1024).toFixed(0)+'KB',order.join(' '));
