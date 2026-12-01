// Illustrator: trace the three plates of ONE illustration and export a layered SVG.
// The runner (trace.sh) prepends:  var DIR="/abs/plates/"; var KEY="name"; var OUT="/abs/svg/"; var PAPER=[253,248,243];
// Keep it one illustration per call: a long multi-item run hits AppleEvent timeout (-1712).
// Do NOT declare a global `var name` — it collides with Illustrator's app state.
new Folder(OUT).create();
function rgb(c){ var k=new RGBColor(); k.red=c[0]; k.green=c[1]; k.blue=c[2]; return k; }
function place(doc,f){ var p=doc.placedItems.add(); p.file=new File(f); p.position=[0,0]; p.embed(); return doc.rasterItems[doc.rasterItems.length-1]; }
function recolor(it,col){ if(it.typename=="PathItem"){ it.filled=true; it.fillColor=col; it.stroked=false; }
  else if(it.typename=="CompoundPathItem"){ for(var i=0;i<it.pathItems.length;i++){ it.pathItems[i].filled=true; it.pathItems[i].fillColor=col; it.pathItems[i].stroked=false; } }
  else if(it.pageItems){ for(var j=0;j<it.pageItems.length;j++) recolor(it.pageItems[j],col); } }
function tr(doc,file,mode,colourFid,pathFid,cornerFid,noiseFid){
  var r=place(doc,file); var t=r.trace(); var o=t.tracing.tracingOptions;
  if(mode=="bw"){ o.tracingMode=TracingModeType.TRACINGMODEBLACKANDWHITE; o.threshold=128; }
  else { o.tracingMode=TracingModeType.TRACINGMODECOLOR; o.tracingColorTypeValue=TracingColorType.TRACINGLIMITEDCOLOR; o.colorFidelity=colourFid; }
  o.pathFidelity=pathFid; o.cornerFidelity=cornerFid; o.noiseFidelity=noiseFid; o.ignoreWhite=true; o.fills=true; o.strokes=false;
  app.redraw(); return t.tracing.expandTracing(); }
var doc=app.documents.add(DocumentColorSpace.RGB,4000,4000);
var gPaper=tr(doc,DIR+KEY+"_paper.png","bw",0,55,25,40); recolor(gPaper,rgb(PAPER)); gPaper.name="paper";
var gInk=tr(doc,DIR+KEY+"_ink.png","c",30,82,60,5); gInk.name="ink";
var gAcc=tr(doc,DIR+KEY+"_accent.png","c",20,80,60,6); gAcc.name="accent";
var all=doc.groupItems.add(); gAcc.move(all,ElementPlacement.PLACEATEND); gInk.move(all,ElementPlacement.PLACEATEND); gPaper.move(all,ElementPlacement.PLACEATEND); all.name=KEY;
all.resize(50,50); doc.artboards[0].artboardRect=all.visibleBounds;
var eo=new ExportOptionsSVG(); eo.coordinatePrecision=2; eo.cssProperties=SVGCSSPropertyLocation.PRESENTATIONATTRIBUTES; eo.documentEncoding=SVGDocumentEncoding.UTF8; eo.embedRasterImages=false;
doc.exportFile(new File(OUT+KEY+".svg"),ExportType.SVG,eo); doc.close(SaveOptions.DONOTSAVECHANGES); KEY+" ok";
