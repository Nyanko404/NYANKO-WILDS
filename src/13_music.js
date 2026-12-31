/* ───── 背景音樂：依生態系即時作曲。換區時舊曲在小節結尾收尾、餘音自然散去，新曲同時淡入 ───── */
const MODE={ion:[0,2,4,5,7,9,11],lyd:[0,2,4,6,7,9,11],mix:[0,2,4,5,7,9,10],dor:[0,2,3,5,7,9,10],aeo:[0,2,3,5,7,8,10],phd:[0,1,4,5,7,8,10],hir:[0,2,3,5,7,8,11]};
/* 音色：[泛音倍率, 音量, 衰減秒]…、起音秒、聲道偏移 */
const VOICE={piano:[[[1,1,1.7],[2,.32,.8],[3,.10,.4]],.006],harp:[[[1,1,1.5],[2,.18,.5],[4,.06,.2]],.003],bell:[[[1,.8,2.4],[2.76,.22,1.2],[5.4,.08,.5]],.002],flute:[[[1,1,.9],[2,.14,.6]],.07],marimba:[[[1,1,.6],[3.93,.20,.12]],.002],kalimba:[[[1,1,1.0],[5.9,.10,.15],[2,.12,.4]],.002],glass:[[[1,.8,3.0],[2,.25,2.0],[4.1,.08,1.0]],.03],oboe:[[[1,.7,.9],[2,.42,.8],[3,.26,.6]],.06]};
/* 主音、調式、速度、主奏、密度、每小節八分音符數、和弦進行、和聲墊亮度 */
const MUSIC={menu:[60,'ion',84,'kalimba',.62,8,[0,5,3,4],900],
 ocean:[62,'lyd',66,'harp',.5,6,[0,1,5,4],700],warm_ocean:[65,'ion',76,'marimba',.6,8,[0,3,5,4],900],frozen_ocean:[62,'aeo',54,'glass',.32,8,[0,5,2,6],600],river:[67,'ion',80,'harp',.68,6,[0,4,5,3],850],
 shore:[60,'mix',78,'marimba',.55,8,[0,6,3,0],950],snow_shore:[57,'aeo',58,'bell',.36,6,[0,3,5,4],600],meadow:[67,'ion',86,'piano',.6,8,[0,3,4,5],950],flower:[62,'lyd',90,'kalimba',.68,6,[0,1,4,5],1000],
 forest:[60,'dor',74,'flute',.5,8,[0,3,6,0],750],birch:[65,'ion',80,'piano',.52,6,[0,2,3,4],850],cherry:[62,'hir',70,'harp',.56,8,[0,5,3,4],900],pine:[57,'dor',68,'oboe',.45,8,[0,6,3,4],650],
 marsh:[62,'dor',58,'oboe',.34,8,[0,1,6,0],480],rainforest:[55,'mix',94,'marimba',.72,8,[0,6,3,0],800],savanna:[60,'mix',92,'kalimba',.66,6,[0,3,6,3],950],desert:[62,'phd',72,'oboe',.48,8,[0,1,0,6],650],
 badlands:[57,'dor',76,'harp',.46,8,[0,6,5,3],620],snowfield:[65,'lyd',56,'glass',.34,8,[0,4,1,5],650],snowtaiga:[62,'aeo',60,'bell',.40,8,[0,5,6,3],620],icespikes:[64,'lyd',52,'bell',.30,6,[0,1,5,1],700],
 alpine:[60,'lyd',62,'flute',.42,8,[0,4,1,0],800],cliffs:[62,'mix',66,'flute',.42,6,[0,6,3,4],700],volcanic:[57,'phd',60,'glass',.30,8,[0,1,0,5],380],mushroom:[65,'lyd',70,'kalimba',.46,6,[0,1,2,1],780],u_glow:[62,'lyd',58,'kalimba',.42,6,[0,1,4,1],700],u_lush:[65,'ion',62,'harp',.46,8,[0,3,5,4],760],u_crystal:[64,'lyd',54,'bell',.40,8,[0,1,5,4],900],u_ice:[60,'aeo',50,'glass',.34,6,[0,5,2,4],620],u_inferno:[50,'phd',60,'oboe',.34,8,[0,1,6,0],340],cave:[57,'aeo',46,'glass',.22,8,[0,5,0,3],360]};
const mus={bus:null,lp:null,wet:null,deck:null,old:[],want:'',held:0,key:'',biT:0};
function musicInit(){const b=mus.bus=AC.createGain(),l=mus.lp=AC.createBiquadFilter(),c=AC.createConvolver(),w=mus.wet=AC.createGain(),n=AC.sampleRate*2.4|0,ir=AC.createBuffer(2,n,AC.sampleRate);for(let k=0;k<2;k++){const d=ir.getChannelData(k);let y=0;for(let i=0;i<n;i++){y+=((Math.random()*2-1)-y)*.35;d[i]=y*Math.pow(1-i/n,2.6)*Math.min(1,i/400);}}
 c.buffer=ir;b.gain.value=0;w.gain.value=.55;l.type='lowpass';l.frequency.value=9000;l.Q.value=.3;b.connect(l);l.connect(master);l.connect(c);c.connect(w);w.connect(master);}
const midi=n=>440*Math.pow(2,(n-69)/12);
/** 一個音：起音與衰減都用平滑曲線，不會有爆音 */
function musNote(D,t,n,v,inst,len=1,pan=0){const [P,at]=VOICE[inst],f=midi(n);let out=D.g;if(pan){out=AC.createStereoPanner();out.pan.value=pan;out.connect(D.g);}
 for(const [r,a,d] of P){if(f*r>9000)continue;const o=AC.createOscillator(),g=AC.createGain(),e=d*len;o.frequency.value=f*r;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v*a,t+at);g.gain.setTargetAtTime(0,t+at,e*.36);o.connect(g);g.connect(out);o.start(t);o.stop(t+at+e*2.6);if(pan&&r===1)o.onended=()=>out.disconnect();}}
function musPad(D,t,notes,v,dur,cut){const l=AC.createBiquadFilter(),g=AC.createGain();l.type='lowpass';l.frequency.value=cut;g.gain.setValueAtTime(0,t);g.gain.setTargetAtTime(v,t,dur*.18);g.gain.setTargetAtTime(0,t+dur*.86,dur*.16);l.connect(g);g.connect(D.g);let q;for(const n of notes)for(const c of [-4,4]){const o=q=AC.createOscillator();o.type='triangle';o.frequency.value=midi(n);o.detune.value=c;o.connect(l);o.start(t);o.stop(t+dur*1.7);}q.onended=()=>g.disconnect();}
function musDeck(key,t){const g=AC.createGain();g.gain.setValueAtTime(0,t);g.gain.setTargetAtTime(1,t,2.4);g.connect(mus.bus);const D={key,S:MUSIC[key],g,next:t+.15,i:0,deg:2+Math.random()*4|0,A:null,B:null};D.A=musMotif(D);D.B=musMotif(D);return D;}
/** 動機：兩小節，級進為主、偶爾跳進，強拍落在和弦音 */
function musMotif(D){const [,,,,den,n]=D.S,m=[];let p=Math.random()*5|0;for(let i=0;i<n*2;i++){const st=i%(n===6?3:4)===0;if(Math.random()<den*(st?1.15:.62)){p+=Math.random()<.78?(Math.random()<.5?-1:1):(Math.random()<.5?-2:3);p=clamp(p,-2,8);m.push([p,st]);}else m.push(null);}return m;}
function musStep(D,night){const [root,mode,bpm,lead,den,n,prog,cut]=D.S,sc=MODE[mode],e=30/bpm,s=D.i%n,bar=D.i/n|0,t=D.next,at=d=>root+sc[((d%7)+7)%7]+12*Math.floor(d/7),ch=prog[(bar>>1)%prog.length],q=D.key==='cave';
 if(s===0&&bar%2===0){musPad(D,t,[at(ch)-12,at(ch+4)-12,at(ch+2),at(ch+6)-(Math.random()<.5?0:12)],.020,e*n*2,cut*(night?.7:1));if(bar&&bar%8===0){D.A=D.B;D.B=musMotif(D);}}
 if(s===0||(s===(n===6?3:4)&&den>.5&&!night))musNote(D,t,at(ch)-24,s?.05:.085,'piano',1.5);
 /* 分解和弦 */if(!q&&(s%2===0?Math.random()<den*.9:Math.random()<den*.25)&&!night)musNote(D,t+Math.random()*.012,at(ch+[0,2,4,7,4,2,7,4][s])-(root>62?12:0),.022+Math.random()*.012,lead==='harp'?'piano':'harp',1,(s/n-.5)*.7);
 /* 主旋律：A A′ B 休息 */const ph=(bar%8)>>1,M=ph===2?D.B:D.A,x=ph===3&&bar%16<8?null:M[(bar%2)*n+s];if(x&&!(night&&Math.random()<.4)){let d=x[0];if(x[1]){let b=0,bd=9;for(const k of [0,2,4])for(const o of [-7,0,7]){const c=ch%7+k+o;if(Math.abs(c-d)<bd){bd=Math.abs(c-d);b=c;}}d=b;}if(ph===1&&s>n/2)d+=1;musNote(D,t+Math.random()*.01,at(d)+(night||root>64?0:12),(.050+Math.random()*.018)*(night?.75:1),lead,q?1.6:1.1,rs()*.25);}
 D.i++;D.next+=e;}
/** 每幀呼叫：排好未來 1.2 秒的音；換區需停留數秒才換曲，來回踩邊界不會一直切 */
function stepMusic(dt,key,un,night,t=AC.currentTime){if(!mus.bus)musicInit();const on=cfg.music>.005;mus.bus.gain.setTargetAtTime(on?cfg.music*(player.dead?.4:gameStarted&&!playing()&&screenName!=='inventory'?.55:1):0,t,cfg.music!==mus.cv?.12:.6);mus.cv=cfg.music;/* 暫停時音樂退到後面 */mus.lp.frequency.setTargetAtTime(un?520:9000,t,.5);if(!on&&!mus.deck)return;
 if(key!==mus.want){mus.want=key;mus.held=0;}else mus.held+=dt;
 const D=mus.deck;if(!on){if(D){musEnd(D,t);mus.deck=null;}}
 else if(!D)mus.deck=musDeck(key,t);
 else if(D.key!==mus.want&&mus.held>(D.key==='menu'||mus.want==='menu'?.3:4)&&D.i%D.S[5]===0){musEnd(D,D.next);mus.deck=musDeck(mus.want,D.next);}
 const E=mus.deck;if(E){if(E.next<t-.05)E.next=t+.1;/* 排程只在小節線停下來檢查換曲 */for(let k=0;k<24&&E.next<t+1.2;k++){musStep(E,night);if(E.key!==mus.want&&E.i%E.S[5]===0)break;}}
 for(let i=mus.old.length-1;i>=0;i--)if(t>mus.old[i].end){mus.old[i].g.disconnect();mus.old.splice(i,1);}}
function musEnd(D,t){D.g.gain.cancelScheduledValues(t);D.g.gain.setTargetAtTime(0,t+.2,2.6);D.end=t+16;/* 最多同時兩首：更早的舊曲立刻收掉 */for(const o of mus.old){o.g.gain.cancelScheduledValues(t);o.g.gain.setTargetAtTime(0,t,.25);o.end=Math.min(o.end,t+2);}mus.old.push(D);}
function musicKey(){if(!gameStarted)return'menu';if(UND.cur)return UND.cur;const p=player.pos,x=Math.floor(p.x/B),z=Math.floor(p.z/B);return column(x,z).h*B>p.y+18?'cave':biomeCode(x,z);}
