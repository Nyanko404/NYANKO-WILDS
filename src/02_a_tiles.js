/* ───── 瓷磚與鋪面：編號 271 起 ─────
   同一種排列共用一層貼圖，顏色靠頂點染色，多一種顏色不多佔顯示記憶體。
   貼圖的透明度＝染色遮罩（0.5 不染、1 全染），磚縫與白線保持原色。
   [編號,鍵,名稱,主色,主貼圖,是否染色,硬度] */
const TILEB=[
[271,'TL_WHITE','白釉面磁磚',0xf4f2ec,T.TL_SQ,1],[272,'TL_CELADON','青瓷磁磚',0x9ccbb6,T.TL_SQ,1],[273,'TL_INDIGO','靛藍磁磚',0x203c80,T.TL_SQ,1],[274,'TL_EMERALD','翡翠綠磁磚',0x0f7a55,T.TL_SQ,1],[275,'TL_WINE','酒紅磁磚',0x7c1a32,T.TL_SQ,1],[276,'TL_MUSTARD','芥末黃磁磚',0xdba52c,T.TL_SQ,1],[277,'TL_INK','墨黑磁磚',0x24252b,T.TL_SQ,1],
[278,'TL_SENTO_W','錢湯白方磚',0xeef2f0,T.TL_SENTO,1],[279,'TL_SENTO_A','錢湯水藍方磚',0x86cbd8,T.TL_SENTO,1],[280,'TL_SENTO_N','錢湯藏青方磚',0x1f3a6c,T.TL_SENTO,1],
[281,'TL_HEX_W','白六角磚',0xefece4,T.TL_HEX,1],[282,'TL_HEX_G','灰六角磚',0x7f878e,T.TL_HEX,1],[283,'TL_HEX_C','青綠六角磚',0x4c9c8a,T.TL_HEX,1],
[284,'TL_SCALE_T','孔雀藍魚鱗磚',0x0f7288,T.TL_SCALE,1],[285,'TL_SCALE_P','櫻粉魚鱗磚',0xf0aabe,T.TL_SCALE,1],[286,'TL_SCALE_G','松綠魚鱗磚',0x1c6e4c,T.TL_SCALE,1],
[287,'TL_SUB_W','白地鐵磚',0xf3f1ea,T.TL_SUB,1],[288,'TL_SUB_G','墨綠地鐵磚',0x1b4c3e,T.TL_SUB,1],[289,'TL_SUB_K','黑地鐵磚',0x212226,T.TL_SUB,1],
[290,'TL_HERR_W','米白人字拼磚',0xe0d6c2,T.TL_HERR,1],[291,'TL_HERR_R','赤陶人字拼磚',0xad5a3e,T.TL_HERR,1],[292,'TL_HERR_K','石墨人字拼磚',0x484c53,T.TL_HERR,1],
[293,'TL_ASA_B','靛藍麻葉磚',0x24458c,T.TL_ASA,1],[294,'TL_ASA_R','朱紅麻葉磚',0xb8321f,T.TL_ASA,1],
[295,'TL_ICHI_B','藍市松磚',0x2c62ae,T.TL_ICHI,1],[296,'TL_ICHI_G','綠市松磚',0x1c8a64,T.TL_ICHI,1],[297,'TL_ICHI_P','櫻色市松磚',0xe88ca8,T.TL_ICHI,1],
[298,'TL_SHIP_B','紺青七寶磚',0x1f427c,T.TL_SHIP,1],[299,'TL_SHIP_M','抹茶七寶磚',0x748f3c,T.TL_SHIP,1],
[300,'TL_AZUL','葡式青花磚',0x9fb6dc,T.TL_AZUL,0],[301,'TL_ZELL','摩洛哥星紋磚',0x3c7f9c,T.TL_ZELL,0],[302,'TL_MOSA','彩色馬賽克磚',0x5a9ab8,T.TL_MOSA,0],[303,'TL_CHECK','黑白棋盤磚',0x8c8c8e,T.TL_CHECK,0],
[304,'TL_MARB_W','白大理石地磚',0xf0eeea,T.TL_MARB,1],[305,'TL_MARB_G','墨綠大理石地磚',0x234c3c,T.TL_MARB,1],[306,'TL_MARB_R','玫瑰大理石地磚',0xb58880,T.TL_MARB,1],
[307,'TL_TERR_W','白水磨石',0xe8e4da,T.TL_TERR,1],[308,'TL_TERR_P','粉水磨石',0xe6b4ac,T.TL_TERR,1],[309,'TL_TERR_G','灰水磨石',0x8b9094,T.TL_TERR,1],
[310,'TL_GATO','巴紋瓦當',0x59636b,T.TL_GATO,0,2],[311,'TL_COTTA','赤陶地磚',0xb4623e,T.TL_COTTA,0,1.8],[312,'TL_GOLD','金箔磚',0xf0c04a,T.TL_LEAF,1],[313,'TL_SILVER','銀箔磚',0xdde2e8,T.TL_LEAF,1],
[314,'TL_ANTQ','仿古青磚',0x6f7c84,T.TL_ANTQ,1,2.4],[315,'TL_ANTQ_R','仿古紅磚',0x9c4c38,T.TL_ANTQ,1,2.4],[316,'TL_NAMAKO','海鼠壁',0x6c7074,T.TL_NAMAKO,0,2]];
const isTileBlock=id=>id>=271&&id<=316;
/** 頂點染色：線性色 × 256，貼圖底色取 0.5，暗色才有足夠的階數 */
const BTINT=[],linTint=h=>[16,8,0].map(s=>clamp(Math.round(((h>>s&255)/255)**2.2*256),2,255));
/* 體素只有一個位元組：271 起的方塊借用 99 起的裝備編號（裝備不會放進世界）。種類位元組 ≥4 代表染色編號 */
const VOX_CODE=new Uint8Array(512),VOX_ID=new Uint16Array(256),VTINT=[];for(let i=0;i<256;i++)VOX_CODE[i]=VOX_ID[i]=i;
for(const [id,k,zh,col,tile,tn,hd] of TILEB){BLOCK[k]=id;names[id]=zh;palette[id]=col;TILE_OF[id]=tile;NB_CLASS[id]='r';STYLE[id]='brick';T_OPAQUE[id]=1;creativeBlocks.push(id);const c=99+id-271;VOX_CODE[id]=c;VOX_ID[c]=id;if(tn){BTINT[id]=linTint(col);VTINT[id]=4+Object.keys(VTINT).length;}}
/* 有自發光的圖層：自發光貼圖只存這幾層（省下其餘空白層的記憶體），著色器也只在這些層取樣 */
const EMI_IDS=[11,19,56,57,63,66,67,68,78,79,86,88,116,136,137,167,168,169];
/* 每一層最高點的深度（0～255，0 是滿高；取 0.3% 分位再留 6 的餘裕）：視差從這裡開始走，不必每次都從頂端找起。改了烘焙配方要重新量 */
const TOP_D=[0,40,0,51,17,0,61,63,20,0,9,35,20,48,74,42,0,7,0,13,1,0,37,13,0,8,4,0,0,0,39,27,26,2,0,0,50,16,10,4,73,56,17,46,0,70,71,63,32,19,20,21,20,19,20,8,12,16,34,35,7,14,14,6,42,17,122,122,122,42,1,15,0,22,0,21,1,65,36,25,8,2,64,71,39,37,0,8,19,21,27,28,27,68,111,0,0,61,5,76,68,25,5,52,27,70,16,62,122,12,63,75,25,67,0,71,0,11,57,22,10,50,69,69,69,0,34,71,54,0,44,19,40,64,67,0,50,50,21,20,75,74,9,6,6,19,2,39,27,42,0,6,0,0,0,19,20,19,19,19,20,75,75,74,74,74,74,6,6,6,36,2,37,62,87,94,0,0,0,0,0,0,0,0,0,0,0,0,23,23,22,22,23,20,15,16,25,25,24,19,43,44,46,65,28,24,34,7];
const packLut=f=>{const a=new Uint32Array(52);for(let i=0;i<208;i++)a[i>>2]|=(f(i)&255)<<(i&3)*8;return a;};
const LUT_LIB=`uniform uvec4 uEmi[13],uTop[13];
#define lut(a,l) float((a[int(l+.5)>>4][(int(l+.5)>>2)&3]>>uint((int(l+.5)&3)*8))&255u)
`;
const VT_N=Object.keys(VTINT).length,VT_LIN=new Float32Array(Object.keys(VTINT).flatMap(i=>BTINT[i].map(v=>v/128)));
