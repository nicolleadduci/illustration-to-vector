#!/usr/bin/env node
// Extract every image from a .pptx, slide by slide.
// usage: node extract.js deck.pptx outDir
// Writes outDir/media/* (original bytes) and outDir/manifest.json:
//   [{slide:2, order:0, file:"media/image3.png", w, h, name}]  (order = position in the slide XML = z/reading order)
const fs=require('fs'), path=require('path'), {execFileSync}=require('child_process');
const [deck,out]=process.argv.slice(2); if(!deck||!out){ console.error('usage: node extract.js deck.pptx outDir'); process.exit(1); }
const tmp=path.join(out,'_unzipped'); fs.mkdirSync(tmp,{recursive:true});
execFileSync('unzip',['-o','-q',deck,'-d',tmp]);
fs.mkdirSync(path.join(out,'media'),{recursive:true});
const slidesDir=path.join(tmp,'ppt','slides'); const slides=fs.readdirSync(slidesDir).filter(f=>/^slide\d+\.xml$/.test(f)).sort((a,b)=>parseInt(a.slice(5))-parseInt(b.slice(5)));
const size=f=>{ const b=fs.readFileSync(f); if(b.toString('ascii',1,4)==='PNG') return [b.readUInt32BE(16),b.readUInt32BE(20)];
  for(let i=2;i<b.length;){ if(b[i]!==0xFF){i++;continue;} const m=b[i+1]; if(m>=0xC0&&m<=0xC3) return [b.readUInt16BE(i+7),b.readUInt16BE(i+5)]; i+=2+b.readUInt16BE(i+2); } return [0,0]; };
const man=[];
for(const s of slides){ const n=parseInt(s.slice(5)); const xml=fs.readFileSync(path.join(slidesDir,s),'utf8');
  const relsF=path.join(slidesDir,'_rels',s+'.rels'); if(!fs.existsSync(relsF)) continue; const rels=fs.readFileSync(relsF,'utf8');
  const map={}; for(const m of rels.matchAll(/Id="([^"]+)"[^>]*Target="([^"]+)"/g)) map[m[1]]=m[2];
  let order=0; for(const m of xml.matchAll(/r:embed="([^"]+)"/g)){ const t=map[m[1]]; if(!t||!/media\//.test(t)) continue;
    const src=path.resolve(slidesDir,t), base=path.basename(src), dst=path.join(out,'media',base); fs.copyFileSync(src,dst);
    const [w,h]=size(dst); man.push({slide:n,order:order++,file:'media/'+base,w,h}); } }
fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify(man,null,1));
for(const m of man) console.log(`slide ${m.slide}  #${m.order}  ${m.file}  ${m.w}x${m.h}`);
