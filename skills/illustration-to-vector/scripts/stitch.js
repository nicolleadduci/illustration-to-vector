#!/usr/bin/env node
// Reconstruct illustrations that were cut into neighbouring tiles (common when a deck places one
// generated sheet as several cropped images). Finds which tile edges continue into which, then moves the
// small edge fragments back to the drawing they belong to.
//
// usage: node stitch.js outDir tileA.png tileB.png ... [--band 70] [--min 0.45] [--speck 60] [--dry]
//   --band   a fragment must stay within this many px of the edge to count as "belongs to the neighbour"
//   --min    minimum edge-overlap score (0..1) to accept a match
//   --speck  components smaller than this (px) touching an edge are deleted after stitching
// Writes outDir/<name>.png (trimmed, 6px margin) and outDir/stitch-report.json. ALWAYS check the report and
// a contact sheet: a wrong match moves the wrong pixels. Use --dry first.
const fs=require('fs'),path=require('path'); const {readPNG,writePNG}=require('./png.js');
const args=process.argv.slice(2); const out=args.shift(); const opt={band:70,min:.45,speck:60,dry:false}; const files=[];
for(let i=0;i<args.length;i++){ const a=args[i]; if(a==='--dry') opt.dry=true; else if(a.startsWith('--')) opt[a.slice(2)]=+args[++i]; else files.push(a); }
fs.mkdirSync(out,{recursive:true});
const rgba=p=>{ if(p.ch===4) return Buffer.from(p.data); const d=Buffer.alloc(p.w*p.h*4); for(let i=0;i<p.w*p.h;i++){ for(let c=0;c<3;c++) d[i*4+c]=p.data[i*p.ch+(p.ch>=3?c:0)]; d[i*4+3]=255; } return d; };
const T=files.map(f=>{ const p=readPNG(f); return {name:path.basename(f,'.png'),w:p.w,h:p.h,w0:p.w,h0:p.h,d:rgba(p),ox:0,oy:0}; });
const A=(p,x,y)=>x>=0&&y>=0&&x<p.w&&y<p.h?p.d[(y*p.w+x)*4+3]:0;
const op=(p,x,y)=>A(p,x,y)>60?1:0;
// 1) score every ordered pair: does A's right edge continue into B's left edge (or A's bottom into B's top)?
function best(a,b,dir){ let bs=null; const R=Math.max(a.h,a.w,b.h,b.w);
  for(let sh=-R;sh<=R;sh++){ let m=0,n=0;
    if(dir==='H') for(let y=0;y<a.h;y++){ const u=op(a,a.w-1,y),v=op(b,0,y+sh); if(u||v){n++; if(u&&v)m++;} }
    else for(let x=0;x<a.w;x++){ const u=op(a,x,a.h-1),v=op(b,x+sh,0); if(u||v){n++; if(u&&v)m++;} }
    const sc=n?m/n:0; if(m>=4&&(!bs||sc>bs.score||(sc===bs.score&&m>bs.m))) bs={score:+sc.toFixed(2),shift:sh,m}; }
  return bs; }
const matches=[];
for(const a of T) for(const b of T){ if(a===b) continue; for(const dir of ['H','V']){ const r=best(a,b,dir); if(r&&r.score>=opt.min&&r.m>=8) matches.push({from:a.name,to:b.name,dir,...r}); } }
// keep each edge's single best partner
const keep=[]; for(const mm of matches.sort((x,y)=>y.score*y.m-x.score*x.m)){ if(keep.some(k=>(k.from===mm.from&&k.dir===mm.dir)||(k.to===mm.to&&k.dir===mm.dir))) continue; keep.push(mm); }
// 2) fragments: edge-touching components that never go deeper than --band px from that edge
function edgeFrags(p,edge,band){ const seen=new Uint8Array(p.w*p.h), frags=[], st0=[];
  if(edge==='L')for(let y=0;y<p.h;y++)st0.push([0,y]); if(edge==='R')for(let y=0;y<p.h;y++)st0.push([p.w-1,y]);
  if(edge==='T')for(let x=0;x<p.w;x++)st0.push([x,0]); if(edge==='B')for(let x=0;x<p.w;x++)st0.push([x,p.h-1]);
  for(const [sx,sy] of st0){ const k=sy*p.w+sx; if(seen[k]||A(p,sx,sy)<20) continue; const comp=[],st=[k]; seen[k]=1; let ok=true;
    while(st.length){ const i=st.pop(),x=i%p.w,y=(i/p.w)|0; comp.push(i); const far=edge==='L'?x:edge==='R'?p.w-1-x:edge==='T'?y:p.h-1-y; if(far>band) ok=false;
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]]){ const xx=x+dx,yy=y+dy; if(xx<0||yy<0||xx>=p.w||yy>=p.h) continue; const j=yy*p.w+xx; if(!seen[j]&&A(p,xx,yy)>=20){ seen[j]=1; st.push(j);} } }
    if(ok) frags.push(comp); }
  return frags; }
function grow(p,l,t,r,b){ const W=p.w+l+r,H=p.h+t+b,d=Buffer.alloc(W*H*4); for(let y=0;y<p.h;y++) p.d.copy(d,((y+t)*W+l)*4,(y*p.w)*4,(y*p.w+p.w)*4); p.d=d; p.w=W; p.h=H; p.ox+=l; p.oy+=t; }
const report=[];
for(const k of keep){ const a=T.find(t=>t.name===k.from), b=T.find(t=>t.name===k.to);
  // the side that has shallow edge fragments is holding pieces of its neighbour; move those across.
  // (the owner's side continues deep into its own drawing, so it yields no shallow fragments)
  const fa=edgeFrags(a,k.dir==='H'?'R':'B',opt.band).flat().length, fb=edgeFrags(b,k.dir==='H'?'L':'T',opt.band).flat().length;
  if(!fa&&!fb){ report.push({...k,pixels:0,note:'edges touch but no shallow fragments; nothing to move'}); continue; }
  const useB = fa&&fb ? fb<=fa : fb>0;
  const [src,dst,srcEdge]= useB ? [b,a,k.dir==='H'?'L':'T'] : [a,b,k.dir==='H'?'R':'B'];
  const ids=edgeFrags(src,srcEdge,opt.band).flat();
  const opaque=(()=>{ let n=0; for(let i=3;i<src.d.length;i+=4) if(src.d[i]>20) n++; return n; })();
  if(ids.length>opaque*.12){ report.push({...k,movedFrom:src.name,pixels:0,note:`skipped: ${ids.length}px is too much of ${src.name} to be a stray piece`}); continue; }
  report.push({...k,movedFrom:src.name,movedTo:dst.name,pixels:ids.length}); if(opt.dry||!ids.length) continue;
  // offset of src coords in dst coords
  // offset from src's ORIGINAL frame to dst's ORIGINAL frame (best() pairs a's row y with b's row y+shift)
  let dx,dy; if(k.dir==='H'){ if(src===b){ dx=a.w0; dy=-k.shift; } else { dx=-a.w0; dy=k.shift; } }
  else { if(src===b){ dx=-k.shift; dy=a.h0; } else { dx=k.shift; dy=-a.h0; } }
  const sx=i=>i%src.w-src.ox, sy=i=>((i/src.w)|0)-src.oy;
  // grow dst so the fragment fits
  const xs=ids.map(i=>sx(i)+dx+dst.ox), ys=ids.map(i=>sy(i)+dy+dst.oy);
  const gl=Math.max(0,-Math.min(...xs)), gt=Math.max(0,-Math.min(...ys)), gr=Math.max(0,Math.max(...xs)-dst.w+1), gb=Math.max(0,Math.max(...ys)-dst.h+1);
  if(gl||gt||gr||gb) grow(dst,gl,gt,gr,gb);
  for(const i of ids){ const X=sx(i)+dx+dst.ox, Y=sy(i)+dy+dst.oy, s=i*4, t=(Y*dst.w+X)*4; if(src.d[s+3]>dst.d[t+3]) src.d.copy(dst.d,t,s,s+4); src.d[s+3]=0; } }
// 3) remove leftover specks near edges, trim, write
for(const p of T){ const seen=new Uint8Array(p.w*p.h);
  for(let s=0;s<p.w*p.h;s++){ if(seen[s]||p.d[s*4+3]<20) continue; const comp=[],st=[s]; seen[s]=1;
    while(st.length){ const i=st.pop(); comp.push(i); const x=i%p.w,y=(i/p.w)|0; for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]]){ const xx=x+dx,yy=y+dy; if(xx<0||yy<0||xx>=p.w||yy>=p.h) continue; const j=yy*p.w+xx; if(!seen[j]&&p.d[j*4+3]>=20){ seen[j]=1; st.push(j);} } }
    const xs=comp.map(i=>i%p.w); if(comp.length<opt.speck&&(Math.min(...xs)<4||Math.max(...xs)>p.w-5)) comp.forEach(i=>p.d[i*4+3]=0); }
  let x0=p.w,y0=p.h,x1=0,y1=0; for(let y=0;y<p.h;y++)for(let x=0;x<p.w;x++) if(p.d[(y*p.w+x)*4+3]>12){ if(x<x0)x0=x; if(y<y0)y0=y; if(x>x1)x1=x; if(y>y1)y1=y; }
  x0=Math.max(0,x0-6);y0=Math.max(0,y0-6);x1=Math.min(p.w-1,x1+6);y1=Math.min(p.h-1,y1+6); const W=x1-x0+1,H=y1-y0+1,d=Buffer.alloc(W*H*4);
  for(let y=0;y<H;y++) p.d.copy(d,y*W*4,((y+y0)*p.w+x0)*4,((y+y0)*p.w+x1+1)*4);
  if(!opt.dry) writePNG(path.join(out,p.name+'.png'),W,H,d); }
fs.writeFileSync(path.join(out,'stitch-report.json'),JSON.stringify(report,null,1));
for(const r of report) console.log(`${r.dir} ${r.from} -> ${r.to}  score ${r.score} (${r.m} px)  ` + (r.pixels? `moved ${r.pixels}px from ${r.movedFrom} into ${r.movedTo}` : (r.note||"nothing moved")));
if(!report.length) console.log('no cut illustrations found');
