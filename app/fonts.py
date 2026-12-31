"""把介面用到的字做成離線子集字型。用法：python3 fonts.py <解開的 @fontsource 目錄> <src 目錄> <輸出目錄>"""
import sys,re,glob,os
from fontTools import subset
from fontTools.ttLib import TTFont
root,src,out=sys.argv[1:4]
txt=''.join(open(f,encoding='utf8').read() for f in glob.glob(src+'/*'))
need={ord(c) for c in txt if ord(c)>0x7f}|set(range(0x20,0x7f))
css=[]
def emit(name,weight,f,cps,idx):
    o=subset.Options();o.flavor='woff2';o.layout_features=['*'];o.notdef_outline=True
    s=subset.Subsetter(o);ft=TTFont(f);have=set(ft.getBestCmap())&cps
    if not have:return 0
    s.populate(unicodes=have);s.subset(ft);n=f'{name}-{weight}-{idx}.woff2'.replace(' ','');ft.flavor='woff2';ft.save(os.path.join(out,n))
    r=','.join('U+%X'%c for c in sorted(have));css.append(f"@font-face{{font-family:'{name}';font-weight:{weight};font-display:swap;src:url(fonts/{n}) format('woff2');unicode-range:{r}}}");return len(have)
for w in (400,500,600):
    left=set(need)
    for i,sub in enumerate(('latin','latin-ext')):
        f=glob.glob(f'{root}/*barlow*/package/files/*-{sub}-{w}-normal.woff2')
        # 已收過的字不重複收：只剩空白的字型檔瀏覽器會拒絕載入
        if f:
            cps=set(TTFont(f[0]).getBestCmap())&left
            if cps:emit('Barlow Condensed',w,f[0],cps,i);left-=cps
for name,key,ws in (('Noto Sans TC','sans-tc',(400,500,700)),('Noto Serif TC','serif-tc',(900,))):
    for w in ws:
        left=set(need)
        # 襯線字只用在標題，仍收全部介面用字，避免缺字換成別的字型
        for i,f in enumerate(sorted(glob.glob(f'{root}/*{key}*/package/files/*-{w}-normal*.woff2'))):
            cps=set(TTFont(f).getBestCmap())&left
            if cps:emit(name,w,f,cps,i);left-=cps
        print(name,w,'缺字',''.join(map(chr,sorted(left)))[:60])
open(os.path.join(out,'..','fonts.css'),'w').write('\n'.join(css));print(len(css),'個字型檔')
