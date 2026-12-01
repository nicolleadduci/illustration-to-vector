#!/usr/bin/env node
// Split one illustration into three clean plates, ready for Illustrator to trace:
//   <name>_paper.png   black = the closed silhouette (traced, then filled with the paper colour)
//   <name>_ink.png     the drawing posterised to a few flat greys (screen-print look, no noisy tones)
//   <name>_accent.png  accent areas snapped to exact brand tones (+ a separate warm-metal class)
//
// usage: node plates.js in.png outDir [--scale 4] [--greys 22,52,96,140,186,214] [--close 12]
//          [--accent F84000] [--accentDark A02400] [--accentMid D63400] [--gold E2B262,C4863A,966022]
//          [--goldRatio 0.5] [--unsharp 0.9]
//   --close   closing radius (px, at the upscaled size) for the paper silhouette. 12 for drawings with a
//             clean outline; 40 for drawings cropped at the image edge (otherwise the paper leaks).
//   --greys   output ink tones, darkest → lightest; anything lighter than ~238 becomes paper.
//   --accent* the three accent tones (light/base, mid, shadow). Hex, no #.
//   --gold    three warm-metal tones (light, mid, dark); pixels whose g/r > goldRatio are gold, not accent.
const fs=require('fs'),path=require('path'); const {readPNG,writePNG}=require('./png.js');
const a=process.argv.slice(2); const inp=a.shift(), out=a.shift(); if(!inp||!out){ console.error('usage: node plates.js in.png outDir [options]'); process.exit(1); }
const o={scale:4,greys:'22,52,96,140,186,214',close:12,accent:'F84000',accentMid:'D63400',accentDark:'A02400',gold:'E2B262,C4863A,966022',goldRatio:.5,unsharp:.9};
for(let i=0;i<a.length;i+=2) o[a[i].slice(2)]=a[i+1];
const hex=h=>[0,2,4].map(i=>parseInt(String(h).replace('#','').slice(i,i+2),16));
const S=+o.scale, name=path.basename(inp,'.png'); fs.mkdirSync(out,{recursive:true});
const p=readPNG(inp), w=p.w, h=p.h, ch=p.ch;
// --- bicubic (Catmull-Rom) upscale on premultiplied RGBA: keeps edges soft, never darkens transparent fringes
const K=t=>{t=Math.abs(t);return t<1?1.5*t*t*t-2.5*t*t+1:t<2?-.5*t*t*t+2.5*t*t-4*t+2:0;};
const src=new Float32Array(w*h*4); for(let i=0;i<w*h;i++){ const al=ch===4?p.data[i*4+3]/255:1; for(let c=0;c<3;c++) src[i*4+c]=p.data[i*ch+(ch>=3?c:0)]*al; src[i*4+3]=al*255; }
const W=w*S,H=h*S,N=W*H, tmp=new Float32Array(W*h*4), U=new Float32Array(N*4);
for(let y=0;y<h;y++)for(let x=0;x<W;x++){ const sx=(x+.5)/S-.5,x0=Math.floor(sx); for(let c=0;c<4;c++){ let s=0,ws=0; for(let j=-1;j<=2;j++){ const xx=Math.min(w-1,Math.max(0,x0+j)),k=K(sx-(x0+j)); s+=k*src[(y*w+xx)*4+c]; ws+=k; } tmp[(y*W+x)*4+c]=s/ws; } }
for(let y=0;y<H;y++){ const sy=(y+.5)/S-.5,y0=Math.floor(sy); for(let x=0;x<W;x++)for(let c=0;c<4;c++){ let s=0,ws=0; for(let j=-1;j<=2;j++){ const yy=Math.min(h-1,Math.max(0,y0+j)),k=K(sy-(y0+j)); s+=k*tmp[(yy*W+x)*4+c]; ws+=k; } U[(y*W+x)*4+c]=s/ws; } }
const blur=(arr,r)=>{ const t=new Float32Array(N),q=new Float32Array(N); for(let y=0;y<H;y++)for(let x=0;x<W;x++){let s=0,n=0;for(let d=-r;d<=r;d++){const xx=x+d;if(xx<0||xx>=W)continue;s+=arr[y*W+xx];n++;}t[y*W+x]=s/n;} for(let y=0;y<H;y++)for(let x=0;x<W;x++){let s=0,n=0;for(let d=-r;d<=r;d++){const yy=y+d;if(yy<0||yy>=H)continue;s+=t[yy*W+x];n++;}q[y*W+x]=s/n;} return q; };
const A=new Float32Array(N),L=new Float32Array(N),R=new Float32Array(N),G=new Float32Array(N),B=new Float32Array(N),ACC=new Float32Array(N);
for(let i=0;i<N;i++){ const al=Math.max(0,Math.min(255,U[i*4+3]))/255; A[i]=al; const r=al?U[i*4]/al:255,g=al?U[i*4+1]/al:255,b=al?U[i*4+2]/al:255; R[i]=r;G[i]=g;B[i]=b;
  L[i]=.2126*r+.7152*g+.0722*b; ACC[i]=(r>140&&r-b>70&&g<r*.82)?Math.min(1,(r-b-70)/60)*al:0; }
const bl=blur(L,3); for(let i=0;i<N;i++) L[i]=Math.max(0,Math.min(255,L[i]+(+o.unsharp)*(L[i]-bl[i])));
// --- paper: alpha → closed silhouette (fills the transparent "paper" inside the drawing)
const inn=new Uint8Array(N), Ab=blur(A,2); for(let i=0;i<N;i++) inn[i]=Ab[i]>.5?1:0;
const dist=(seed)=>{ const D=new Float32Array(N); for(let i=0;i<N;i++) D[i]=seed[i]?0:1e9;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x;if(x>0)D[i]=Math.min(D[i],D[i-1]+1);if(y>0)D[i]=Math.min(D[i],D[i-W]+1);if(x>0&&y>0)D[i]=Math.min(D[i],D[i-W-1]+1.41);if(x<W-1&&y>0)D[i]=Math.min(D[i],D[i-W+1]+1.41);}
  for(let y=H-1;y>=0;y--)for(let x=W-1;x>=0;x--){const i=y*W+x;if(x<W-1)D[i]=Math.min(D[i],D[i+1]+1);if(y<H-1)D[i]=Math.min(D[i],D[i+W]+1);if(x<W-1&&y<H-1)D[i]=Math.min(D[i],D[i+W+1]+1.41);if(x>0&&y<H-1)D[i]=Math.min(D[i],D[i+W-1]+1.41);} return D; };
const RAD=+o.close, Din=dist(inn), outside=new Uint8Array(N), st=[];
for(let x=0;x<W;x++) st.push(x,(H-1)*W+x); for(let y=0;y<H;y++) st.push(y*W,y*W+W-1);
while(st.length){ const i=st.pop(); if(outside[i]||Din[i]<=RAD) continue; outside[i]=1; const x=i%W,y=(i/W)|0; if(x>0)st.push(i-1); if(x<W-1)st.push(i+1); if(y>0)st.push(i-W); if(y<H-1)st.push(i+W); }
const Dout=dist(outside);
const paper=Buffer.alloc(N*4); for(let i=0;i<N;i++){ const v=(inn[i]||Dout[i]>RAD-1)?0:255; paper[i*4]=paper[i*4+1]=paper[i*4+2]=v; paper[i*4+3]=255; }
// --- ink: 3x3 median, then snap to the grey ramp
const greys=String(o.greys).split(',').map(Number); const bounds=greys.map((g,i)=>i<greys.length-1?(g+greys[i+1])/2:238);
const comp=new Float32Array(N); for(let i=0;i<N;i++){ let l=A[i]*L[i]+(1-A[i])*255; if(ACC[i]>.35) l=255; comp[i]=l; }
const ink=Buffer.alloc(N*4);
for(let y=0;y<H;y++)for(let x=0;x<W;x++){ const v=[]; for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){ const xx=Math.min(W-1,Math.max(0,x+dx)),yy=Math.min(H-1,Math.max(0,y+dy)); v.push(comp[yy*W+xx]); } v.sort((m,n)=>m-n); const m=v[4];
  let t=255; if(m<238){ t=greys[greys.length-1]; for(let k=0;k<greys.length;k++){ if(m<=bounds[k]){ t=greys[k]; break; } } }
  const i=(y*W+x)*4; ink[i]=ink[i+1]=ink[i+2]=t; ink[i+3]=255; }
// --- accent: three exact brand tones; warm metal (gold) kept apart
const ac=[hex(o.accent),hex(o.accentMid),hex(o.accentDark)], gd=String(o.gold).split(',').map(hex);
const acc=Buffer.alloc(N*4);
for(let i=0;i<N;i++){ let c=[255,255,255]; if(ACC[i]>.35){ const l=L[i], gold=G[i]/Math.max(1,R[i])>(+o.goldRatio);
    c= gold ? (l<120?gd[2]:l<170?gd[1]:gd[0]) : (l<95?ac[2]:l<140?ac[1]:ac[0]); }
  acc[i*4]=c[0];acc[i*4+1]=c[1];acc[i*4+2]=c[2];acc[i*4+3]=255; }
writePNG(path.join(out,name+'_paper.png'),W,H,paper); writePNG(path.join(out,name+'_ink.png'),W,H,ink); writePNG(path.join(out,name+'_accent.png'),W,H,acc);
console.log(name,W+'x'+H,'plates written');
