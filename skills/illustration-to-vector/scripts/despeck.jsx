// Illustrator: delete tiny stray shapes (trace noise, leftover neighbour fragments) and refit the artboard.
// The runner prepends: var SVG="/abs/file.svg"; var OUTSVG="/abs/out.svg"; var MAXFRAC=0.05; var EDGEFRAC=0.16;
// A shape is removed when it is smaller than MAXFRAC of the art width AND sits entirely within EDGEFRAC of an edge.
var doc=app.open(new File(SVG)); var ab=doc.artboards[0].artboardRect; var W=ab[2]-ab[0], H=ab[1]-ab[3], removed=0, items=[];
for(var i=0;i<doc.pathItems.length;i++) items.push(doc.pathItems[i]);
for(var j=0;j<doc.compoundPathItems.length;j++) items.push(doc.compoundPathItems[j]);
for(var k=0;k<items.length;k++){ var it=items[k]; try{ var b=it.geometricBounds, w=b[2]-b[0], h=b[1]-b[3];
  var nearEdge = b[2]<ab[0]+W*EDGEFRAC || b[0]>ab[2]-W*EDGEFRAC || b[3]>ab[1]-H*EDGEFRAC || b[1]<ab[3]+H*EDGEFRAC;
  if(nearEdge && w<W*MAXFRAC && h<H*MAXFRAC){ it.remove(); removed++; } }catch(e){} }
doc.artboards[0].artboardRect=doc.visibleBounds;
var eo=new ExportOptionsSVG(); eo.coordinatePrecision=2; eo.cssProperties=SVGCSSPropertyLocation.PRESENTATIONATTRIBUTES; eo.documentEncoding=SVGDocumentEncoding.UTF8; eo.embedRasterImages=false;
doc.exportFile(new File(OUTSVG),ExportType.SVG,eo); doc.close(SaveOptions.DONOTSAVECHANGES); "removed "+removed;
