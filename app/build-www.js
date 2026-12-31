/* 把單檔遊戲轉成離線 App 用的網頁資料夾（安卓與電腦版共用）：引擎與字型改讀本機檔案 */
const fs=require('fs'),p=__dirname+'/';let h=fs.readFileSync(p+'../out/wilds.html','utf8');
const rep=(a,b)=>{if(!h.includes(a))throw Error('找不到 '+a.slice(0,60));h=h.replace(a,()=>b);};
rep('<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>','');
h=h.replace(/<link rel="stylesheet" media="print"[^>]*fonts\.googleapis[^>]*>/,'<link rel="stylesheet" href="fonts.css">');
rep('https://cdnjs.cloudflare.com/ajax/libs/three.js/0.160.0/three.min.js','three.min.js');
h=h.replace(/tryFallback\(\['https:[^\]]*\],0\)/,'tryFallback([],0)');
if(/https:\/\/(cdnjs|fonts|unpkg|cdn\.)/.test(h))throw Error('仍有外部網址');
fs.writeFileSync(p+'www/index.html',h);fs.copyFileSync(p+'../node_modules/three/build/three.min.js',p+'www/three.min.js');
console.log('www',(h.length/1024|0)+'KB');
