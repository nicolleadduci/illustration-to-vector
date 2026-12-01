#!/usr/bin/env node
// QA sheet: every SVG on paper / accent / charcoal, plus a zoomed crop next to the source PNG.
// usage: node qa.js svgDir sourcePngDir out.png [accentHex F84000] [paperHex FDF8F3] [darkHex 232323]
// Uses headless Chrome. Read the PNG: look for see-through paper, stray hues, specks, lost gold.
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');
const [svgDir,srcDir,out,acc='F84000',pap='FDF8F3',dark='232323']=process.argv.slice(2);
const svgs=fs.readdirSync(svgDir).filter(f=>f.endsWith('.svg')).sort(); const bgs=['#'+pap,'#'+acc,'#'+dark];
const rows=svgs.map((f,i)=>{ const n=path.basename(f,'.svg'), src=path.join(srcDir,n+'.png'), u='file://'+path.resolve(svgDir,f);
  return `<div class="r">${bgs.map(b=>`<div style="background:${b}"><img src="${u}"></div>`).join('')}
  <div class="z"><img src="${u}" style="width:300%;margin:-12% 0 0 -100%"></div>${fs.existsSync(src)?`<div class="z"><img src="file://${path.resolve(src)}" style="width:300%;margin:-12% 0 0 -100%;image-rendering:auto"></div>`:'<div></div>'}</div>`; }).join('');
const html=`<html><body style="margin:0;background:#fff;font:12px sans-serif"><style>.r{display:grid;grid-template-columns:repeat(5,1fr);height:260px}.r>div{display:flex;align-items:center;justify-content:center;overflow:hidden;padding:10px}.r img{max-width:100%;max-height:100%}.z{background:#fff;border-left:1px solid #ddd}.z img{max-width:none!important;max-height:none!important}</style>${rows}</body></html>`;
const tmp=path.join(path.dirname(path.resolve(out)),'_qa.html'); fs.writeFileSync(tmp,html);
const chrome='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
execFileSync(chrome,['--headless=new','--hide-scrollbars',`--window-size=1600,${260*svgs.length}`,`--screenshot=${path.resolve(out)}`,'file://'+tmp],{stdio:'ignore'});
console.log('QA sheet:',out,'(columns: on paper | on accent | on dark | SVG zoom | source zoom)');
