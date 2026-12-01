const fs=require('fs'),zlib=require('zlib');
function readPNG(p){
  const b=fs.readFileSync(p); let o=8,w,h,bd,ct,idat=[];
  while(o<b.length){const len=b.readUInt32BE(o),type=b.toString('ascii',o+4,o+8);
    if(type==='IHDR'){w=b.readUInt32BE(o+8);h=b.readUInt32BE(o+12);bd=b[o+16];ct=b[o+17];}
    else if(type==='IDAT')idat.push(b.subarray(o+8,o+8+len));
    else if(type==='IEND')break;
    o+=12+len;}
  const raw=zlib.inflateSync(Buffer.concat(idat));
  const ch=ct===6?4:ct===2?3:1, bpp=ch*(bd/8), stride=w*bpp;
  const out=Buffer.alloc(h*stride); let pos=0;
  for(let y=0;y<h;y++){const f=raw[pos++];const line=raw.subarray(pos,pos+stride);pos+=stride;
    const cur=out.subarray(y*stride,(y+1)*stride);
    for(let i=0;i<stride;i++){const a=i>=bpp?cur[i-bpp]:0,bb=y>0?out[(y-1)*stride+i]:0,c=(i>=bpp&&y>0)?out[(y-1)*stride+i-bpp]:0;
      let v=line[i];
      if(f===1)v+=a; else if(f===2)v+=bb; else if(f===3)v+=(a+bb)>>1;
      else if(f===4){const pp=a+bb-c,pa=Math.abs(pp-a),pb=Math.abs(pp-bb),pc=Math.abs(pp-c);v+=(pa<=pb&&pa<=pc)?a:(pb<=pc?bb:c);}
      cur[i]=v&255;}}
  return {w,h,ch,data:out};
}
/** Write RGBA8 buffer as a PNG. */
function writePNG(p,w,h,rgba){
  const stride=w*4, raw=Buffer.alloc(h*(stride+1));
  for(let y=0;y<h;y++){ raw[y*(stride+1)]=0; rgba.copy(raw,y*(stride+1)+1,y*stride,(y+1)*stride); }
  const crcT=(()=>{const t=new Int32Array(256);
    for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;t[n]=c;}return t;})();
  const crc=(buf)=>{let c=-1;for(const b of buf)c=crcT[(c^b)&255]^(c>>>8);return (c^-1)>>>0;};
  const chunk=(type,data)=>{const len=Buffer.alloc(4);len.writeUInt32BE(data.length);
    const td=Buffer.concat([Buffer.from(type,'ascii'),data]);
    const cr=Buffer.alloc(4);cr.writeUInt32BE(crc(td));return Buffer.concat([len,td,cr]);};
  const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(w,0);ihdr.writeUInt32BE(h,4);
  ihdr[8]=8;ihdr[9]=6;ihdr[10]=0;ihdr[11]=0;ihdr[12]=0;
  fs.writeFileSync(p,Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),
    chunk('IHDR',ihdr),chunk('IDAT',zlib.deflateSync(raw,{level:9})),chunk('IEND',Buffer.alloc(0))]));
}
module.exports={readPNG,writePNG};
