/* ───── 玻璃反射圖：半解析度，每個像素只追最近的那一片玻璃 ───── */
const glassRefMat=mat({side:THREE.DoubleSide,uniforms:{...G,uRefSrc:uOpaque.uScene,uGlS:uGlass.uGlS},vs:GLASS_VS,
 fs:COMMON+GBUF+SKY_SAMPLE+CLOUD_LIB+TRACE_LIB+REFL_LIB+`uniform vec2 uGlS;varying vec2 vUv2;flat varying vec4 vG;varying vec3 vW,vRel,vN;${ATL_FN}`+GLASS_LIB+`
void main(){vec2 uv=gl_FragCoord.xy/uGlS;float z=linZ(gl_FragCoord.z);if(z>linZ(textureLod(gDep,uv,0.).r)+.02+z*.01)discard;
 vec3 V=-normalize(vRel),n=normalize(vN);if(dot(n,V)<0.)n=-n;int st=int(vG.a+.5);float a=texture(uAtlasC,atl(vUv2)).a;GP g=glassPat(st,vG.rgb,vW,n,V);if(st<3?a>.94:g.fr>.97){gl_FragColor=vec4(0);return;}
 vec3 R=reflect(-V,g.n);if(dot(R,n)<.02)R=normalize(R+n*(.03-dot(R,n)));
#if REFL_MODE==3
 vec3 c=reflWorld(vW,n,R,0.,96.,.5).rgb;
#else
 vec4 ir=irrSmooth(vW/BS+n*.55);vec3 c=sampleSky(R,0.)*(uIrrOn>.5?min(vec3(1),ir.rgb*2.5):vec3(1)),sc;float f=ssShort(vRel+n*.02,R,80.,.5,sc);c=mix(c,sc,f);
#endif
 if(nanV(c))c=vec3(0);gl_FragColor=vec4(min(c,vec3(12.)),z);}`},{REFL_MODE:3,REFL_BOUNCE:2,REFL_SS:14,REFL_SG:'1.36',REFL_LIT:1});
let glassN=0;
function glassRefStep(){const on=glassN>0&&cfg.refl!=='sky'&&cfg.glassRefl>0;uGlass.uGlOn.value=on?1:0;if(!on)return;
 /* 附近有鏡面玻璃時用完整解析度，倒影才清楚 */let k=.5;for(const c of mirCh)if(Math.hypot((c.cx+.5)*CHUNK-camera.position.x,(c.cz+.5)*CHUNK-camera.position.z)<CHUNK*1.6)k=1;const r=rt.glass,W=Math.ceil(view.RW*k),H=Math.ceil(view.RH*k);if(r.width!==W||r.height!==H)r.setSize(W,H);const o=camera.layers.mask,c=renderer.autoClear;uGlass.uGlR.value=null;uGlass.uGlS.value.set(r.width,r.height);renderer.setRenderTarget(r);renderer.setClearColor(0,0);renderer.clear(true,true,false);
 camera.layers.set(LAYER_GLASS);transparentScene.overrideMaterial=glassRefMat;renderer.autoClear=false;renderer.render(transparentScene,camera);renderer.autoClear=c;transparentScene.overrideMaterial=null;camera.layers.mask=o;uGlass.uGlR.value=r.texture;}
