#target illustrator
#targetengine "com.thecreativeforge.gridderpro.engine"

function GP_Ping(){ return "PONG:GridderPro"; }
function _parse(s){try{return (typeof s==='string')?JSON.parse(s):s;}catch(e){try{return eval('('+s+')');}catch(_){return null;}}}

var PHI=(1+Math.sqrt(5))/2;
var LAYER_NAME="Gridder Pro";
var TAG_PREVIEW="GridderPro_Preview";
var TAG_FINAL="GridderPro_Final";

function _layer(doc,name,printable){
  var i,lay=null; for(i=0;i<doc.layers.length;i++) if(doc.layers[i].name===name){ lay=doc.layers[i]; break; }
  if(!lay){ lay=doc.layers.add(); lay.name=name; }
  lay.locked=false; lay.visible=true;
  if(typeof printable==='boolean') lay.printable=printable; else lay.printable=true;
  return lay;
}
function _clearByName(layer, nm){ var i,g=layer.groupItems; for(i=g.length-1;i>=0;i--) if(g[i].name===nm) g[i].remove(); }
function _margins(rc,m){ var L=rc[0],T=rc[1],R=rc[2],B=rc[3]; function toPt(v,u){u=(u||'pt').toLowerCase(); if(u==='pt'||u==='px')return v; if(u==='mm')return v*2.8346456693; if(u==='cm')return v*28.346456693; if(u==='in')return v*72; return v;} return [L+toPt(m.left,m.units), T-toPt(m.top,m.units), R-toPt(m.right,m.units), B+toPt(m.bottom,m.units)]; }
function _line(g,p1,p2,stroke){ var p=g.pathItems.add(); p.setEntirePath([p1,p2]); p.stroked=true; p.strokeWidth=(stroke&&stroke.width)||0.25; p.filled=false; var c=new GrayColor(); c.gray=70; p.strokeColor=c; p.opacity=(stroke&&stroke.opacity)||100; return p; }
function _rect(g,x,yt,w,h,stroke,fill){ var r=g.pathItems.rectangle(yt,x,w,h); if(fill){ r.stroked=false; r.filled=true; var c=new GrayColor(); c.gray=30; r.fillColor=c; r.opacity=8; } else { r.stroked=true; r.strokeWidth=(stroke&&stroke.width)||0.25; r.filled=false; var cs=new GrayColor(); cs.gray=70; r.strokeColor=cs; r.opacity=(stroke&&stroke.opacity)||100; } return r; }

function _selectChildren(item){ var doc=app.activeDocument; doc.selection=null; function walk(it){ if(it.typename==='GroupItem'){ for(var i=0;i<it.pageItems.length;i++) walk(it.pageItems[i]); } else { try{ it.selected=true; }catch(_){ } } } walk(item); }
function _toGuides(group){ try{ var doc=app.activeDocument, prev=app.coordinateSystem; app.coordinateSystem=CoordinateSystem.DOCUMENTCOORDINATESYSTEM; _selectChildren(group); app.executeMenuCommand('makeGuide'); doc.selection=null; app.coordinateSystem=prev; }catch(e){} }

function _guideCount(doc){ var c=0; try{ var i; for(i=0;i<doc.pathItems.length;i++){ try{ if(doc.pathItems[i].guides) c++; }catch(_){ } } }catch(e){} return c; }

function _fibs(n){ var a=[1,1]; while(a.length<n) a.push(a[a.length-1]+a[a.length-2]); return a.slice(0,n); }
function _weights(n,mode,ratios,a,r){ var i,w=[]; if(mode==='Golden'){ for(i=0;i<n;i++)w.push(Math.pow(PHI,i)); } else if(mode==='Fibonacci'){ w=_fibs(n); } else if(mode==='Geometric'){ a=a>0?a:1; r=r>0?r:1; for(i=0;i<n;i++)w.push(a*Math.pow(r,i)); } else if(mode==='Custom'){ for(i=0;i<n;i++)w.push((ratios&&i<ratios.length&&ratios[i]>0)?ratios[i]:1); } else { for(i=0;i<n;i++)w.push(1); } return w; }

function _sizes(total,n,g,mode,ratios,a,r,autoFit,minPx,strict){
  n=Math.max(1,n|0); g=Math.max(0,g|0);
  function calc(nn){ var avail=total-(nn>1?g*(nn-1):0); if(avail<=0||nn<=0)return []; var w=_weights(nn,mode,ratios,a,r),s=0,i; for(i=0;i<w.length;i++)s+=w[i]; if(s<=0)s=1; var out=[]; for(i=0;i<nn;i++) out.push(avail*(w[i]/s)); return out; }
  var sizes=calc(n);
  function tooSmall(arr){ for(var i=0;i<arr.length;i++) if(arr[i]<minPx) return true; return false; }
  if(autoFit && minPx>0){ while(sizes.length>1 && tooSmall(sizes)){ n--; sizes=calc(n); } }
  if(strict && minPx>0 && tooSmall(sizes)) return {sizes:sizes,error:'TOO_SMALL'};
  return {sizes:sizes};
}

function _cols(parent,rc,cols,gX,minPx,strict,stroke,d,opts){
  var L=rc[0],T=rc[1],R=rc[2],B=rc[3],W=R-L,H=T-B;
  var out=_sizes(W,cols,gX,(d&&d.cols)||'Equal',(d&&d.ratiosCols)||[],(d&&d.geoStart)||1,(d&&d.geoRatio)||1.25,(d&&d.autoFit),minPx,strict);
  if(out.error) throw new Error('Some columns narrower than Min module'); var sizes=out.sizes; if(!sizes.length) return null;
  var gItem=parent.groupItems.add(); if(opts&&opts.showFrame) _rect(gItem,L,T,W,H,stroke,false);
  var x=L; for(var i=0;i<sizes.length;i++){ var w=sizes[i];
    if(!strict || w>=minPx){ if(!opts || opts.drawEdges==='both' || opts.drawEdges==='cols'){ _line(gItem,[x,T],[x,B],stroke); _line(gItem,[x+w,T],[x+w,B],stroke);} }
    if(i<sizes.length-1 && gX>0 && opts && opts.showGutters) _rect(gItem,x+w,T,gX,H,stroke,true);
    x += w + (i<sizes.length-1?gX:0);
  } return gItem;
}

function _mod(parent,rc,cols,rows,gX,gY,minPx,strict,stroke,d,opts){
  var L=rc[0],T=rc[1],R=rc[2],B=rc[3],W=R-L,H=T-B;
  var sx=_sizes(W,cols,gX,(d&&d.cols)||'Equal',(d&&d.ratiosCols)||[],(d&&d.geoStart)||1,(d&&d.geoRatio)||1.25,(d&&d.autoFit),minPx,strict);
  if(sx.error) throw new Error('Some columns narrower than Min module');
  var sy=_sizes(H,rows,gY,(d&&d.rows)||'Equal',(d&&d.ratiosRows)||[],(d&&d.geoStart)||1,(d&&d.geoRatio)||1.25,(d&&d.autoFit),minPx,strict);
  if(sy.error) throw new Error('Some rows shorter than Min module');
  if(!sx.sizes.length || !sy.sizes.length) return null;
  var gItem=parent.groupItems.add(); if(opts&&opts.showFrame) _rect(gItem,L,T,W,H,stroke,false);
  var x=L; for(var i=0;i<sx.sizes.length;i++){ var w=sx.sizes[i];
    if(!strict || w>=minPx){ if(!opts || opts.drawEdges==='both' || opts.drawEdges==='cols'){ _line(gItem,[x,T],[x,B],stroke); _line(gItem,[x+w,T],[x+w,B],stroke);} }
    if(i<sx.sizes.length-1 && gX>0 && opts && opts.showGutters) _rect(gItem,x+w,T,gX,H,stroke,true);
    x += w + (i<sx.sizes.length-1?gX:0);
  }
  var y=T; for(var r=0;r<sy.sizes.length;r++){ var h=sy.sizes[r];
    if(!strict || h>=minPx){ if(!opts || opts.drawEdges==='both' || opts.drawEdges==='rows'){ _line(gItem,[L,y],[R,y],stroke); _line(gItem,[L,y-h],[R,y-h],stroke);} }
    if(r<sy.sizes.length-1 && gY>0 && opts && opts.showGutters) _rect(gItem,L,y-h,W,gY,stroke,true);
    y -= h + (r<sy.sizes.length-1?gY:0);
  } return gItem;
}

function _thirds(parent,rc,stroke){ var L=rc[0],T=rc[1],R=rc[2],B=rc[3],W=R-L,H=T-B; var g=parent.groupItems.add(); var x1=L+W/3,x2=L+2*W/3,y1=T-H/3,y2=T-2*H/3; _line(g,[x1,T],[x1,B],stroke); _line(g,[x2,T],[x2,B],stroke); _line(g,[L,y1],[R,y1],stroke); _line(g,[L,y2],[R,y2],stroke); return g; }
function _baseline(parent,rc,step,off,stroke){ var L=rc[0],T=rc[1],R=rc[2],B=rc[3]; var g=parent.groupItems.add(); var y=T-(off||0); step=Math.max(1,step|0); var guard=0; while(y>=B && guard++<8000){ _line(g,[L,y],[R,y],stroke); y-=step; } return g; }

function _vanDeGraaf(parent, page, stroke){
  var L=page[0],T=page[1],R=page[2],B=page[3], W=R-L,H=T-B;
  var g=parent.groupItems.add();
  _line(g,[L,T],[R,B],stroke); _line(g,[R,T],[L,B],stroke);
  var mt=[L+W/2,T], mb=[L+W/2,B], ml=[L,T-H/2], mr=[R,T-H/2];
  _line(g,[L,T],mb,stroke); _line(g,[R,T],mb,stroke);
  _line(g,[L,B],mt,stroke); _line(g,[R,B],mt,stroke);
  _line(g,ml,[R,T],stroke); _line(g,ml,[R,B],stroke);
  _line(g,mr,[L,T],stroke); _line(g,mr,[L,B],stroke);
  // Text block rect (1/9 top/inner, 2/9 bottom/outer)
  var TL=[L+W/9, T-H/9], BR=[R-2*W/9, B+2*H/9];
  _rect(g, TL[0], TL[1], BR[0]-TL[0], TL[1]-BR[1], stroke, false);
  return g;
}

function _fiboSquares(parent, rc, depth, stroke){
  var L=rc[0],T=rc[1],R=rc[2],B=rc[3], W=R-L,H=T-B;
  var g=parent.groupItems.add();
  var seq=[]; var a=1,b=1; seq.push(a); seq.push(b); while(seq.length<Math.max(2,Math.min(10,depth||6))) { var c=a+b; seq.push(c); a=b; b=c; }
  var total=0; for(var i=0;i<seq.length;i++) total+=seq[i];
  var unit=Math.min(W/total, H/total);
  var x=L, y=T;
  for(i=seq.length-1;i>=0;i--){
    var s=seq[i]*unit;
    _rect(g,x,y,s,s,stroke,false);
    var k=(seq.length-1-i)%4;
    if(k===0){ x+=s; } else if(k===1){ y-=s; } else if(k===2){ x-=s; } else { y+=s; }
  }
  return g;
}

function _bands(region,div){ var L=region[0],T=region[1],R=region[2],B=region[3],W=R-L,H=T-B; var rows=[],cols=[],i,rs=0,cs=0;
  for(i=0;i<div.rows.length;i++) rs+=Math.max(0,Number(div.rows[i])||0);
  for(i=0;i<div.cols.length;i++) cs+=Math.max(0,Number(div.cols[i])||0);
  if(rs<=0||cs<=0) return null;
  var acc=T; for(i=0;i<div.rows.length;i++){ var pct=div.rows[i]/rs; var h=H*pct; rows.push([acc,acc-h]); acc-=h; }
  acc=L; for(i=0;i<div.cols.length;i++){ var pct2=div.cols[i]/cs; var w=W*pct2; cols.push([acc,acc+w]); acc+=w; }
  return {region:region,rows:rows,cols:cols};
}
function _cellRect(b,r,c){ return [b.cols[c][0], b.rows[r][0], b.cols[c][1], b.rows[r][1]]; }

function GP_DrawGrid(arg){
  try{
    var p=_parse(arg); if(!p) throw new Error('Invalid payload');
    if(!app.documents.length) throw new Error('Open a document first.');
    var doc=app.activeDocument, prev=app.coordinateSystem; app.coordinateSystem=CoordinateSystem.DOCUMENTCOORDINATESYSTEM;

    var printable=(p.mode!=='overlay');
    var layer=_layer(doc, LAYER_NAME, printable);

    _clearByName(layer, TAG_PREVIEW);
    var isPreview=!!p.preview;
    var groupName=isPreview?TAG_PREVIEW:TAG_FINAL;

    var targets=(p.target==='document')?(function(){var i,a=[];for(i=0;i<doc.artboards.length;i++)a.push(i);return a;})():[doc.artboards.getActiveArtboardIndex()];
    var master=layer.groupItems.add(); master.name=groupName;

    var d=p.distribution||{}, opts=p.options||{}, stroke=p.stroke||{width:0.25,style:'solid',opacity:100};
    var strict=(p.strictCull==='strict'), minPx=Number(p.minModulePx)||0;

    for(var ai=0; ai<targets.length; ai++){
      var ab=doc.artboards[targets[ai]], page=ab.artboardRect;
      var frame=_margins(page, p.margins||{top:0,right:0,bottom:0,left:0,units:'pt'});
      var bands=_bands(frame, p.divisions||{rows:[100],cols:[100]}); if(!bands) continue;

      for(var r=0;r<bands.rows.length;r++){
        for(var c=0;c<bands.cols.length;c++){
          var rc=_cellRect(bands,r,c);
          var cell=(p.divisions&&p.divisions.cells&&p.divisions.cells[r]&&p.divisions.cells[r][c])?p.divisions.cells[r][c]:null;
          if(!cell) continue;
          var g=null, type=(''+cell.type);
          if(type==='columns'){
            var gx = (cell.gutterX!=null?cell.gutterX:(cell.gutter!=null?cell.gutter:0));
            g=_cols(master,rc, cell.cols||1, gx, minPx, strict, stroke, d, opts);
          }else if(type==='modular'){
            var gx2=(cell.gutterX!=null?cell.gutterX:(cell.gutter!=null?cell.gutter:0));
            var gy2=(cell.gutterY!=null?cell.gutterY:(cell.gutter!=null?cell.gutter:0));
            g=_mod(master,rc, cell.cols||3, cell.rows||3, gx2, gy2, minPx, strict, stroke, d, opts);
          }else if(type==='baseline'){
            g=_baseline(master,rc, cell.step||8, 0, stroke);
          }else if(type==='thirds'){
            g=_thirds(master,rc,stroke);
          }
          if(g) try{ g.move(master, ElementPlacement.PLACEATBEGINNING); }catch(_){}
        }
      }

      if(opts && opts.baseline && opts.baseline.on){ _baseline(master,frame, Math.max(1,Number(opts.baseline.step)||8), Number(opts.baseline.offset)||0, stroke); }
      if(opts && opts.construct){
        if(opts.construct.page){ _line(master,[page[0],page[1]],[page[2],page[3]],stroke); _line(master,[page[2],page[1]],[page[0],page[3]],stroke); }
        if(opts.construct.frame){ _line(master,[frame[0],frame[1]],[frame[2],frame[3]],stroke); _line(master,[frame[2],frame[1]],[frame[0],frame[3]],stroke); }
        if(opts.construct.center){ var cx=frame[0]+(frame[2]-frame[0])/2, cy=frame[3]+(frame[1]-frame[3])/2; _line(master,[cx,frame[1]],[cx,frame[3]],stroke); _line(master,[frame[0],cy],[frame[2],cy],stroke); }
        if(opts.construct.vdg){ _vanDeGraaf(master,page,stroke); }
        if(opts.construct.fibo){ _fiboSquares(master,frame, Math.max(2,Math.min(10,opts.construct.fiboDepth||6)), stroke); }
      }

      var angle=Number(p.angle)||0;
      if(angle!==0){
        try{
          master.rotate(angle, true, true, true, true, Transformation.CENTER);
        }catch(_){ try{ master.rotate(angle); }catch(__){} }
      }
    }

    if(isPreview && p.previewMode==='final' && p.mode==='guides'){ _toGuides(master); }
    if(!isPreview && p.mode==='guides'){ _toGuides(master); }

    app.coordinateSystem=CoordinateSystem.DOCUMENTCOORDINATESYSTEM;
    return isPreview?'Preview OK':'OK';
  }catch(e){ return 'ERR: '+e.message; }
}

function GP_ClearFinal(){ try{ if(!app.documents.length) return 'No document.'; var lay=_layer(app.activeDocument,LAYER_NAME); _clearByName(lay,TAG_FINAL); return 'Final cleared.'; }catch(e){ return 'ERR: '+e.message; } }
function GP_ClearPreview(){ try{ if(!app.documents.length) return 'No document.'; var lay=_layer(app.activeDocument,LAYER_NAME); _clearByName(lay,TAG_PREVIEW); return 'Preview cleared.'; }catch(e){ return 'ERR: '+e.message; } }
function GP_ClearGuides(){ try{ if(!app.documents.length) return 'No document.'; app.executeMenuCommand('clearGuides'); return 'Guides cleared.'; }catch(e){ return 'ERR: '+e.message; } }
function GP_ClearShapes(){ try{ if(!app.documents.length) return 'No document.'; var lay=_layer(app.activeDocument,LAYER_NAME); var g=lay.groupItems, n=0; for(var i=g.length-1;i>=0;i--) if(g[i].name===TAG_FINAL||g[i].name===TAG_PREVIEW){ g[i].remove(); n++; } return n?('Removed '+n+' group(s).'):'No Gridder shapes found.'; }catch(e){ return 'ERR: '+e.message; } }
function GP_ResetAll(){ try{
  if(!app.documents.length) return 'No document.';
  var d=app.activeDocument; var lay=_layer(d,LAYER_NAME);
  _clearByName(lay,TAG_FINAL); _clearByName(lay,TAG_PREVIEW);
  app.executeMenuCommand('clearGuides');
  return 'Reset OK';
}catch(e){ return 'ERR: '+e.message; } }
function GP_DocInfo(){ try{ if(!app.documents.length) return JSON.stringify({name:'No document', guides:0}); var d=app.activeDocument; return JSON.stringify({name:d.name, guides:_guideCount(d)}); }catch(e){ return JSON.stringify({name:'?', guides:0}); } }

function GP_ExportCustoms(payloadStr){ try{ var obj=_parse(payloadStr); var customs=(obj&&obj.customs)||[]; var f=File.saveDialog('Export Gridder Pro customs','JSON:*.json'); if(!f) return 'Cancelled'; f.open('w'); f.write(JSON.stringify({version:'1.0',customs:customs})); f.close(); return 'Exported '+customs.length+' custom(s).'; }catch(e){ return 'ERR: '+e.message; } }
function GP_ImportCustoms(){ try{ var f=File.openDialog('Import Gridder Pro customs','JSON:*.json'); if(!f) return ''; f.open('r'); var t=f.read(); f.close(); return t||''; }catch(e){ return 'ERR: '+e.message; } }
