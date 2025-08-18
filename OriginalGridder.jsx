#target illustrator
/*
AstuteGridder_LivePreview_v8.jsx
— Import/Export presets (JSON), persistent custom presets, tooltips/hints, quick help —
— ES3-safe (indexOf polyfill), sticky render mode & options, baseline skip (<=), faster preview —

Files it creates (per user):
  ~/…/AstuteGridder/prefs.json
  ~/…/AstuteGridder/custom_presets.json
*/

(function(){'use strict';

/* ========= Guards / Polyfills ========= */
if(!app||!app.documents.length){alert("Open a document first.");return;}
if(typeof app.beginUndoGroup!=='function'){app.beginUndoGroup=function(){};app.endUndoGroup=function(){};}
if(typeof JSON==='undefined'){JSON={};}
if(typeof JSON.parse!=='function'){JSON.parse=function(s){return eval('('+s+')');};}
if(typeof JSON.stringify!=='function'){JSON.stringify=(function(){function e(s){return s.replace(/\\/g,'\\\\').replace(/"/g,'\\"').replace(/\n/g,'\\n').replace(/\r/g,'\\r');}
function s(v){var t=typeof v;if(v===null)return"null";if(t==="number"||t==="boolean")return String(v);if(t==="string")return'"'+e(v)+'"';
if(v instanceof Array){var a=[],i;for(i=0;i<v.length;i++)a.push(s(v[i]));return'['+a.join(',')+']';}
var k=[],p;for(p in v)if(v.hasOwnProperty(p))k.push('"'+e(p)+'":'+(v[p]===undefined?'null':s(v[p])));return'{'+k.join(',')+'}';}
return s;})();}
// ES3 Array.indexOf polyfill
if(typeof Array.prototype.indexOf!=='function'){Array.prototype.indexOf=function(search,fromIndex){var len=this.length>>>0;if(len===0)return -1;var k=fromIndex|0;if(k<0)k=Math.max(len+k,0);for(var i=k;i<len;i++)if(this[i]===search)return i;return -1;};}

/* ========= Globals ========= */
var DOC=app.activeDocument, LAYER_NAME="Gridder_Autogen", TAG_PREVIEW="GRIDDER_PREVIEW_V1", TAG_FINAL="GRIDDER_ITEM_V1";
var PHI=(1+Math.sqrt(5))/2;
var GUIDE_COLOR=(function(){var c=new RGBColor();c.red=0;c.green=140;c.blue=255;return c;})();

/* ========= Prefs & Custom Presets ========= */
function dataFolder(){var f=Folder(Folder.userData+"/AstuteGridder"); if(!f.exists) f.create(); return f;}
function prefFile(){return File(dataFolder().fsName+"/prefs.json");}
function customFile(){return File(dataFolder().fsName+"/custom_presets.json");}
function loadJSON(f){try{if(f.exists){f.open('r');var t=f.read();f.close();return JSON.parse(t);}}catch(e){} return null;}
function saveJSON(f,obj){try{f.open('w');f.write(JSON.stringify(obj));f.close();}catch(e){}}

var PREFS=loadJSON(prefFile())||{
  mode:"Guides", live:true, keepMode:true, keepOptions:true,
  lastCat:"All", lastPreset:null,
  sticky:{showFrame:true,showGutters:true,drawCols:true,drawRows:true,
    subdivOn:false,subdivX:3,subdivY:2,baselineOn:true,baseStep:12,baseOff:0,
    vis:{cull:true,autoFit:true,min:8,cullBase:true}}
};

var CUSTOM=loadJSON(customFile())||{version:"1.0", presets:[]}; // each: {cat,name,cfg,user:true}

/* ========= Helpers ========= */
function getAB(){var i=DOC.artboards.getActiveArtboardIndex();return DOC.artboards[i].artboardRect;} // [L,T,R,B]
function getOrCreateLayer(n){var i,lay=null;for(i=0;i<DOC.layers.length;i++)if(DOC.layers[i].name===n){lay=DOC.layers[i];break;}
if(!lay){lay=DOC.layers.add();lay.name=n;} lay.locked=false;lay.visible=true;lay.printable=false;return lay;}
function clearByTag(layer,tag){var it=layer.pageItems,i;for(i=it.length-1;i>=0;i--){try{if(it[i].note===tag)it[i].remove();}catch(e){}}}
function aiUnitToPt(v,u){var s=(u||"pt").toLowerCase();if(s==="pt"||s==="px")return v;if(s==="mm")return v*2.8346456693;if(s==="cm")return v*28.346456693;if(s==="in")return v*72;return v;}
function drawGuideRect(l,x,y,w,h,tag){var r=l.pathItems.rectangle(y,x,w,h);r.stroked=false;r.filled=false;r.guides=true;r.note=tag;return r;}
function drawOverlayRect(l,x,y,w,h,tag){var r=l.pathItems.rectangle(y,x,w,h);r.stroked=false;r.filled=true;r.fillColor=GUIDE_COLOR;r.opacity=8;r.note=tag;return r;}
function drawGuideLine(l,x1,y1,x2,y2,tag){var p=l.pathItems.add();p.setEntirePath([[x1,y1],[x2,y2]]);p.stroked=false;p.filled=false;p.guides=true;p.note=tag;return p;}
function drawOverlayLine(l,x1,y1,x2,y2,dashed,tag){var p=l.pathItems.add();p.setEntirePath([[x1,y1],[x2,y2]]);p.stroked=true;p.strokeWidth=0.5;p.filled=false;if(dashed)p.strokeDashes=[4,4];p.strokeColor=GUIDE_COLOR;p.note=tag;return p;}
function drawLine(layer,x1,y1,x2,y2,asGuides,dashed,tag){return asGuides?drawGuideLine(layer,x1,y1,x2,y2,tag):drawOverlayLine(layer,x1,y1,x2,y2,dashed,tag);}
function fibSeq(n){var a=[1,1];while(a.length<n)a.push(a[a.length-1]+a[a.length-2]);return a.slice(0,n);}
function computeWeighted(total,n,gutter,mode,ratios,geoA,geoR){var gt=(n>1?gutter*(n-1):0),avail=total-gt;if(n<=0||avail<=0)return[];var w=[],i;
if(mode==="Equal"){for(i=0;i<n;i++)w.push(1);}else if(mode==="Golden"){for(i=0;i<n;i++)w.push(Math.pow(PHI,i));}
else if(mode==="Fibonacci"){w=fibSeq(n);}else if(mode==="Geometric"){var a=(isFinite(geoA)&&geoA>0)?geoA:1,r=(isFinite(geoR)&&geoR>0)?geoR:1;for(i=0;i<n;i++)w.push(a*Math.pow(r,i));}
else if(mode==="Custom"){for(i=0;i<n;i++){var v=1;if(ratios&&i<ratios.length){var t=parseFloat(ratios[i]);if(isFinite(t)&&t>0)v=t;}w.push(v);}}
else{for(i=0;i<n;i++)w.push(1);} var s=0;for(i=0;i<w.length;i++)s+=w[i];if(s<=0)s=1;var sizes=[],j;for(j=0;j<n;j++)sizes.push(avail*(w[j]/s));return sizes;}
function clamp(n,min,max){if(n<min)return min;if(n>max)return max;return n;}

/* ==== Van de Graaf (approx) + Fibo overlay ==== */
function canonMarginsFromPage(W,H){var textH=W;if(textH>H)textH=H*0.9;var textW=textH*(W/H);var sumLR=W-textW,sumTB=H-textH;return{t:(2/5)*sumTB,r:(3/5)*sumLR,b:(3/5)*sumTB,l:(2/5)*sumLR};}
function drawVDG(layer,ab,asGuides,tag){var L=ab[0],T=ab[1],R=ab[2],B=ab[3],W=R-L,H=T-B;var cx=L+W/2,cy=B+H/2,midB=(L+R)/2;
drawLine(layer,L,T,R,B,asGuides,false,tag);drawLine(layer,R,T,L,B,asGuides,false,tag);
drawLine(layer,L,T,midB,B,asGuides,true,tag);drawLine(layer,R,T,midB,B,asGuides,true,tag);
drawLine(layer,L,T,cx,cy,asGuides,true,tag);drawLine(layer,R,T,cx,cy,asGuides,true,tag);
drawLine(layer,L,B,cx,cy,asGuides,true,tag);drawLine(layer,R,B,cx,cy,asGuides,true,tag);
var m=canonMarginsFromPage(W,H),iL=L+m.l,iR=R-m.r,iT=T-m.t,iB=B+m.b;
drawLine(layer,iL,iT,iR,iT,asGuides,false,tag);drawLine(layer,iR,iT,iR,iB,asGuides,false,tag);
drawLine(layer,iR,iB,iL,iB,asGuides,false,tag);drawLine(layer,iL,iB,iL,iT,asGuides,false,tag);}
function drawFiboSquares(layer,l,t,r,b,depth,asGuides,tag){var W=r-l,H=t-b,n=Math.max(2,Math.min(10,depth|0)),seq=fibSeq(n).reverse(),s0=Math.min(W,H);
var dirs=[[1,0],[0,1],[-1,0],[0,-1]],dir=0,x=l,y=t,i;for(i=0;i<seq.length;i++){var side=s0*(seq[i]/seq[0]);if(side<=0.5)break;
(asGuides?drawGuideRect:drawOverlayRect)(layer,x,y,side,side,tag);var d=dirs[dir%4];x+=d[0]*side;y+=d[1]*side;dir++;}}

/* ========= Core renderer ========= */
function renderGrid(cfg,tag){
  var layer=getOrCreateLayer(LAYER_NAME); if(tag===TAG_PREVIEW) clearByTag(layer,TAG_PREVIEW);
  var ab=getAB(),L=ab[0],T=ab[1],R=ab[2],B=ab[3],W=R-L,H=T-B;

  var margins=cfg.margins; if(cfg.autoCanon){margins=canonMarginsFromPage(W,H);}
  var mL=aiUnitToPt(margins.l,cfg.unit), mR=aiUnitToPt(margins.r,cfg.unit),
      mT=aiUnitToPt(margins.t,cfg.unit), mB=aiUnitToPt(margins.b,cfg.unit);
  var iL=L+mL,iR=R-mR,iT=T-mT,iB=B+mB,iW=iR-iL,iH=iT-iB; if(iW<=0||iH<=0) return {cols:0,rows:0};

  var nC=Math.max(0,Math.min(100,cfg.cols|0)), nR=Math.max(0,Math.min(100,cfg.rows|0));
  var gX=aiUnitToPt(cfg.colGutter,cfg.unit), gY=aiUnitToPt(cfg.rowGutter,cfg.unit); if(gX<0)gX=0;if(gY<0)gY=0;

  var asGuides=(cfg.mode==="Guides");
  var drawRect=asGuides?drawGuideRect:drawOverlayRect;
  var drawL=function(x1,y1,x2,y2,d){return drawLine(layer,x1,y1,x2,y2,asGuides,d,tag);};

  var minMod=Math.max(0.1,aiUnitToPt(cfg.visibility.minModule,cfg.unit));
  var cull=!!cfg.visibility.cullTiny, cullBase=!!cfg.visibility.cullBaseline, autoFit=!!cfg.visibility.autoFit;

  function fitCount(axisLen,nInit,gutter,mode,ratios,geoA,geoR){
    var n=Math.max(0,nInit|0), guard=0; if(n<=0)return 0;
    while(n>0 && guard++<120){var sizes=computeWeighted(axisLen,n,gutter,mode,ratios,geoA,geoR);
      var ok=true; for(var i=0;i<sizes.length;i++){if(sizes[i]<minMod){ok=false;break;}} if(ok) return n; n--;}
    return Math.max(0,n);
  }
  var drawCols=nC, drawRows=nR;
  if(autoFit){ if(nC>0) drawCols=fitCount(iW,nC,gX,cfg.colMode,cfg.colRatios,cfg.geoColsStart,cfg.geoColsRatio);
               if(nR>0) drawRows=fitCount(iH,nR,gY,cfg.rowMode,cfg.rowRatios,cfg.geoRowsStart,cfg.geoRowsRatio); }

  if(cfg.showFrame){ drawL(iL,iT,iR,iT,false); drawL(iR,iT,iR,iB,false); drawL(iR,iB,iL,iB,false); drawL(iL,iB,iL,iT,false); }

  if(drawCols>0){
    var colSizes=computeWeighted(iW,drawCols,gX,cfg.colMode,cfg.colRatios,cfg.geoColsStart,cfg.geoColsRatio), x=iL;
    for(var c=0;c<drawCols;c++){
      var w=colSizes[c], drawThis=(!cull||w>=minMod);
      if(drawThis&&cfg.drawColumns){drawL(x,iT,x,iB,false);drawL(x+w,iT,x+w,iB,false);}
      if(c<drawCols-1&&gX>0&&cfg.showGutters&&(!cull||gX>=minMod)) drawRect(layer,x+w,iT,gX,iH,tag);
      if(drawThis&&cfg.subdiv.on){var subX=Math.max(1,cfg.subdiv.x|0), subW=w/subX; if(!cull||subW>=minMod){for(var sx=1;sx<subX;sx++)drawL(x+(w*sx/subX),iT,x+(w*sx/subX),iB,true);}}
      x+=w+(c<drawCols-1?gX:0);
    }
  }

  if(drawRows>0){
    var rowSizes=computeWeighted(iH,drawRows,gY,cfg.rowMode,cfg.rowRatios,cfg.geoRowsStart,cfg.geoRowsRatio), y=iT;
    for(var r=0;r<drawRows;r++){
      var h=rowSizes[r], drawThis=(!cull||h>=minMod);
      if(drawThis&&cfg.drawRows){drawL(iL,y,iR,y,false);drawL(iL,y-h,iR,y-h,false);}
      if(r<drawRows-1&&gY>0&&cfg.showGutters&&(!cull||gY>=minMod)) drawRect(layer,iL,y-h,iW,gY,tag);
      if(drawThis&&cfg.subdiv.on){var subY=Math.max(1,cfg.subdiv.y|0), subH=h/subY; if(!cull||subH>=minMod){for(var sy=1;sy<subY;sy++)drawL(iL,y-(h*sy/subY),iR,y-(h*sy/subY),true);}}
      y-=h+(r<drawRows-1?gY:0);
    }
  }

  // Baseline: skip when step <= min
  if(cfg.baseline.on && cfg.baseline.step>0){
    var step=aiUnitToPt(cfg.baseline.step,cfg.unit);
    var shouldSkip=(cull && cullBase && step<=minMod);
    if(!shouldSkip){
      var off=aiUnitToPt(cfg.baseline.offset,cfg.unit), yb=iT-off, limiter=0,max=4000;
      while(yb>iB-0.1 && limiter++<max){drawL(iL,yb,iR,yb,true); yb-=step;}
    }
  }

  if(cfg.construct){
    if(cfg.construct.pageDiagonals){drawLine(layer,L,T,R,B,asGuides,false,tag);drawLine(layer,R,T,L,B,asGuides,false,tag);}
    if(cfg.construct.frameDiagonals){drawLine(layer,iL,iT,iR,iB,asGuides,false,tag);drawLine(layer,iR,iT,iL,iB,asGuides,false,tag);}
    if(cfg.construct.centerCross){var cx=L+W/2,cy=B+H/2;drawLine(layer,cx,T,cx,B,asGuides,true,tag);drawLine(layer,L,cy,R,cy,asGuides,true,tag);}
    if(cfg.construct.vanDeGraaf){drawVDG(layer,ab,asGuides,tag);}
    if(cfg.construct.fiboSquares){drawFiboSquares(layer,iL,iT,iR,iB,cfg.construct.fiboDepth||6,asGuides,tag);}
  }

  return {cols:drawCols,rows:drawRows};
}

/* ========= Presets (core set) ========= */
var PRESETS_CORE=[
  {cat:"Print",name:"Müller-Brockmann Poster 3-col",cfg:{unit:"pt",cols:3,rows:8,colGutter:12,rowGutter:12,margins:{t:36,r:30,b:36,l:30},colMode:"Equal",rowMode:"Equal",showFrame:true,showGutters:true,drawColumns:true,drawRows:true,subdiv:{on:true,x:3,y:2},baseline:{on:false,step:12,offset:0},mode:"Guides",construct:{},visibility:{cullTiny:true,minModule:8,cullBaseline:true,autoFit:true}}},
  {cat:"Print",name:"Basel 3×3 Modular (Ruder)",cfg:{unit:"pt",cols:3,rows:3,colGutter:10,rowGutter:10,margins:{t:36,r:36,b:36,l:36},colMode:"Equal",rowMode:"Equal",showFrame:true,showGutters:true,drawColumns:true,drawRows:true,subdiv:{on:false,x:3,y:3},baseline:{on:false,step:12,offset:0},mode:"Guides",construct:{},visibility:{cullTiny:true,minModule:8,cullBaseline:true,autoFit:false}}},
  {cat:"Print",name:"Hofmann/Ruder 4×9 Modular",cfg:{unit:"pt",cols:4,rows:9,colGutter:10,rowGutter:10,margins:{t:36,r:36,b:36,l:36},colMode:"Equal",rowMode:"Equal",showFrame:true,showGutters:true,drawColumns:true,drawRows:true,subdiv:{on:false,x:2,y:3},baseline:{on:true,step:12,offset:0},mode:"Guides",construct:{},visibility:{cullTiny:true,minModule:8,cullBaseline:true,autoFit:false}}},
  {cat:"Print",name:"Van de Graaf Canon (single page + overlay)",cfg:{unit:"pt",cols:2,rows:0,colGutter:14,rowGutter:0,margins:{t:0,r:0,b:0,l:0},autoCanon:true,colMode:"Equal",rowMode:"Equal",showFrame:true,showGutters:false,drawColumns:true,drawRows:false,subdiv:{on:false,x:2,y:2},baseline:{on:true,step:12,offset:0},mode:"Guides",construct:{pageDiagonals:true,centerCross:true,vanDeGraaf:true},visibility:{cullTiny:true,minModule:8,cullBaseline:true,autoFit:true}}},
  {cat:"Print",name:"Magazine Editorial 6-col + 12pt base",cfg:{unit:"pt",cols:6,rows:12,colGutter:12,rowGutter:12,margins:{t:36,r:36,b:42,l:36},colMode:"Equal",rowMode:"Equal",showFrame:true,showGutters:true,drawColumns:true,drawRows:false,subdiv:{on:true,x:3,y:2},baseline:{on:true,step:12,offset:0},mode:"Guides",construct:{},visibility:{cullTiny:true,minModule:8,cullBaseline:true,autoFit:true}}},
  {cat:"Print",name:"NYT Broadsheet 6-col (refined)",cfg:{unit:"pt",cols:6,rows:0,colGutter:11,rowGutter:0,margins:{t:32,r:22,b:38,l:22},colMode:"Equal",rowMode:"Equal",showFrame:true,showGutters:true,drawColumns:true,drawRows:false,subdiv:{on:false,x:2,y:2},baseline:{on:true,step:12,offset:0},mode:"Guides",construct:{},visibility:{cullTiny:true,minModule:8,cullBaseline:true,autoFit:true}}},
  {cat:"Print",name:"NYT Broadsheet 8-col (refined)",cfg:{unit:"pt",cols:8,rows:0,colGutter:9,rowGutter:0,margins:{t:30,r:20,b:36,l:20},colMode:"Equal",rowMode:"Equal",showFrame:true,showGutters:true,drawColumns:true,drawRows:false,subdiv:{on:false,x:2,y:2},baseline:{on:true,step:12,offset:0},mode:"Guides",construct:{},visibility:{cullTiny:true,minModule:8,cullBaseline:true,autoFit:true}}},
  {cat:"Print",name:"Golden 3-col (1:φ:1)",cfg:{unit:"pt",cols:3,rows:12,colGutter:12,rowGutter:12,margins:{t:36,r:36,b:42,l:36},colMode:"Custom",rowMode:"Equal",colRatios:[1,PHI,1],showFrame:true,showGutters:true,drawColumns:true,drawRows:false,subdiv:{on:true,x:3,y:2},baseline:{on:true,step:12,offset:0},mode:"Guides",construct:{},visibility:{cullTiny:true,minModule:8,cullBaseline:true,autoFit:true}}},
  {cat:"Web/Screen",name:"Bootstrap 1320 / 12-col / 24 gutter",cfg:{unit:"pt",cols:12,rows:0,colGutter:24,rowGutter:0,margins:{t:0,r:180,b:0,l:180},colMode:"Equal",rowMode:"Equal",showFrame:false,showGutters:true,drawColumns:true,drawRows:false,subdiv:{on:false,x:2,y:2},baseline:{on:true,step:8,offset:0},mode:"Guides",construct:{},visibility:{cullTiny:true,minModule:8,cullBaseline:true,autoFit:false}}},
  {cat:"Web/Screen",name:"960.gs 12-col / 10 gutter",cfg:{unit:"pt",cols:12,rows:0,colGutter:10,rowGutter:0,margins:{t:0,r:0,b:0,l:0},colMode:"Equal",rowMode:"Equal",showFrame:false,showGutters:true,drawColumns:true,drawRows:false,subdiv:{on:false,x:2,y:2},baseline:{on:false,step:8,offset:0},mode:"Guides",construct:{},visibility:{cullTiny:true,minModule:8,cullBaseline:true,autoFit:false}}}
];
// Merge with custom presets
function allPresetsArray(){ return PRESETS_CORE.concat(CUSTOM.presets||[]); }

/* ========= UI ========= */
var dlg=new Window("dialog","Astute Gridder (Live Preview)"); dlg.orientation='column'; dlg.alignChildren=['fill','top']; dlg.margins=10;
var scr=($.screens&&$.screens.length)?$.screens[0]:{right:1200,bottom:800}; dlg.preferredSize=[Math.min(660,(scr.right||1200)-80),Math.min(800,(scr.bottom||800)-120)];

// Top bar
var top=dlg.add('group'); top.alignChildren=['left','center'];
top.add('statictext',undefined,'Mode:');
var modeDrop=top.add("dropdownlist",undefined,["Guides","Overlay (non-printing layer)"]); modeDrop.selection=(PREFS.mode==="Guides"?0:1); modeDrop.helpTip="Guides = true Illustrator guides.\nOverlay = light blue non-printing shapes/lines on a layer.";
var liveChk=top.add("checkbox",undefined,"Live Preview"); liveChk.value=!!PREFS.live; liveChk.helpTip="When on, changes update instantly.";
var keepModeChk=top.add("checkbox",undefined,"Keep mode on preset"); keepModeChk.value=!!PREFS.keepMode; keepModeChk.helpTip="Preserve Guides/Overlay when switching presets.";
var keepOptsChk=top.add("checkbox",undefined,"Keep options on preset"); keepOptsChk.value=!!PREFS.keepOptions; keepOptsChk.helpTip="Preserve frame/gutters/edges/baseline/adaptive/subdivisions.";
var helpBtn=top.add('button',undefined,'?'); helpBtn.helpTip="Quick help";

var status=dlg.add('statictext',undefined,''); status.characters=70;

// Tabs
var tabs=dlg.add('tabbedpanel'); tabs.alignment='fill'; tabs.margins=8; tabs.preferredSize.height=dlg.preferredSize[1]-160;
function fillTab(t){t.orientation='column';t.alignChildren=['fill','top'];t.margins=10;}
var tPreset=tabs.add('tab',undefined,'Preset'); fillTab(tPreset);
var tLayout=tabs.add('tab',undefined,'Layout'); fillTab(tLayout);
var tDistrib=tabs.add('tab',undefined,'Distribution'); fillTab(tDistrib);
var tOptions=tabs.add('tab',undefined,'Options'); fillTab(tOptions);
var tConstruct=tabs.add('tab',undefined,'Construction'); fillTab(tConstruct);

/* ===== Quick help dialog ===== */
helpBtn.onClick=function(){
  var d=new Window('dialog','Gridder: Quick Help'); d.orientation='column'; d.alignChildren=['fill','top']; d.margins=12; d.preferredSize=[520,420];
  var t=d.add('statictext',undefined,
    "• Preset: pick a starting system; you can import/export JSON or save your own.\n"+
    "• Layout: set counts, gutters, margins.\n"+
    "• Distribution: choose how widths/heights are divided: Equal, Golden, Fibonacci, Geometric, or Custom ratios.\n"+
    "• Options: show frame/gutters, edges, subdivisions, baseline grid. ‘Adaptive’ avoids drawing tiny modules.\n"+
    "• Construction: diagonals, Van de Graaf, Fibonacci squares (visual overlays).\n\n"+
    "Tips\n"+
    "— Turn on ‘Auto-fit’ and set a minimum module to stop unreadable micro-columns.\n"+
    "— Use Overlay mode for lighter previews; Apply when you want to commit.\n"+
    "— Save your system as a preset for reuse, then Export JSON to share with your team."
    ,{multiline:true}); t.maximumSize.height=360;
  var b=d.add('group'); b.alignment='right'; b.add('button',undefined,'Close');
  d.show();
};

/* ===== Preset tab ===== */
var fRow=tPreset.add('group'); fRow.add('statictext',undefined,'Category:');
var CATS=["All","Print","Web/Screen","Social","Identity","Packaging","Custom"];
var catDrop=fRow.add('dropdownlist',undefined,CATS); catDrop.helpTip="Filter presets by category.";
var _sel=0; for(var _i=0;_i<CATS.length;_i++){ if(CATS[_i]===PREFS.lastCat){ _sel=_i; break; } } catDrop.selection=_sel;

var pRow=tPreset.add('group'); pRow.add('statictext',undefined,'Preset:');
var presetDrop=pRow.add('dropdownlist',undefined,[]); presetDrop.minimumSize.width=380; presetDrop.helpTip="Choose a preset to load.";
var buttonsRow=tPreset.add('group'); buttonsRow.alignment='fill';
var importBtn=buttonsRow.add('button',undefined,'Import JSON…'); importBtn.helpTip="Import presets from a JSON file and add them to Custom.";
var exportCurBtn=buttonsRow.add('button',undefined,'Export current…'); exportCurBtn.helpTip="Export the currently selected preset as JSON.";
var exportAllBtn=buttonsRow.add('button',undefined,'Export all…'); exportAllBtn.helpTip="Export ALL presets (core + custom) as a single JSON file.";
var saveAsBtn=buttonsRow.add('button',undefined,'Save current as preset'); saveAsBtn.helpTip="Save what you see (including your counts/margins/distribution) as a Custom preset.";
var renameBtn=buttonsRow.add('button',undefined,'Rename'); renameBtn.helpTip="Rename the selected Custom preset.";
var deleteBtn=buttonsRow.add('button',undefined,'Delete'); deleteBtn.helpTip="Delete the selected Custom preset.";
var presetDefaultsBtn=tPreset.add('button',undefined,'Reset options to preset defaults'); presetDefaultsBtn.helpTip="Ignore sticky options and restore the preset’s recipe exactly.";

/* ===== Layout tab ===== */
var unitRow=tLayout.add('group'); unitRow.add('statictext',undefined,'Units:'); var unitDrop=unitRow.add('dropdownlist',undefined,["pt","px","mm","cm","in"]); unitDrop.selection=0; unitDrop.helpTip="Controls how numeric fields are interpreted.";
var crRow=tLayout.add('group'); crRow.add('statictext',undefined,'Columns:'); var colsEdit=crRow.add('edittext',undefined,'3'); colsEdit.characters=4; colsEdit.helpTip="Number of columns (before auto-fit).";
crRow.add('statictext',undefined,'Rows:'); var rowsEdit=crRow.add('edittext',undefined,'12'); rowsEdit.characters=4; rowsEdit.helpTip="Number of rows (before auto-fit).";
var gutRow=tLayout.add('group'); gutRow.add('statictext',undefined,'Col gutter:'); var colGut=gutRow.add('edittext',undefined,'12'); colGut.characters=5; colGut.helpTip="Space between columns.";
gutRow.add('statictext',undefined,'Row gutter:'); var rowGut=gutRow.add('edittext',undefined,'12'); rowGut.characters=5; rowGut.helpTip="Space between rows.";
var marRow=tLayout.add('group'); marRow.add('statictext',undefined,'Margins (t/r/b/l):');
var mT=marRow.add('edittext',undefined,'36'); mT.characters=4; mT.helpTip="Top margin";
var mR=marRow.add('edittext',undefined,'36'); mR.characters=4; mR.helpTip="Right margin";
var mB=marRow.add('edittext',undefined,'48'); mB.characters=4; mB.helpTip="Bottom margin";
var mL=marRow.add('edittext',undefined,'36'); mL.characters=4; mL.helpTip="Left margin";

/* ===== Distribution tab ===== */
var colPanel=tDistrib.add('panel',undefined,'Columns'); colPanel.alignChildren=['fill','top']; colPanel.margins=10;
var dColsRow=colPanel.add('group'); var dCols=dColsRow.add('dropdownlist',undefined,["Equal","Golden","Fibonacci","Geometric","Custom"]); dCols.selection=0; dCols.helpTip="How to distribute column widths.";
var colWrap=colPanel.add('group'); colWrap.orientation='column'; colWrap.alignChildren=['left','top'];
var colGeo=colWrap.add('group'); colGeo.add('statictext',undefined,'Start:'); var geoCS=colGeo.add('edittext',undefined,'1'); geoCS.characters=4; geoCS.helpTip="Geometric first term (a)";
colGeo.add('statictext',undefined,'× Ratio:'); var geoCR=colGeo.add('edittext',undefined,'1.25'); geoCR.characters=5; geoCR.helpTip="Geometric ratio (r)";
var colRatio=colWrap.add('group'); colRatio.orientation='row'; colRatio.alignChildren='left'; colRatio.helpTip="Custom ratios, one field per column.";

var rowPanel=tDistrib.add('panel',undefined,'Rows'); rowPanel.alignChildren=['fill','top']; rowPanel.margins=10;
var dRowsRow=rowPanel.add('group'); var dRows=dRowsRow.add('dropdownlist',undefined,["Equal","Golden","Fibonacci","Geometric","Custom"]); dRows.selection=0; dRows.helpTip="How to distribute row heights.";
var rowWrap=rowPanel.add('group'); rowWrap.orientation='column'; rowWrap.alignChildren=['left','top'];
var rowGeo=rowWrap.add('group'); rowGeo.add('statictext',undefined,'Start:'); var geoRS=rowGeo.add('edittext',undefined,'1'); geoRS.characters=4; geoRS.helpTip="Geometric first term (a)";
rowGeo.add('statictext',undefined,'× Ratio:'); var geoRR=rowGeo.add('edittext',undefined,'1.25'); geoRR.characters=5; geoRR.helpTip="Geometric ratio (r)";
var rowRatio=rowWrap.add('group'); rowRatio.orientation='row'; rowRatio.alignChildren='left'; rowRatio.helpTip="Custom ratios, one field per row.";

/* ===== Options tab ===== */
var showFrame=tOptions.add('checkbox',undefined,'Show content frame'); showFrame.value=PREFS.sticky.showFrame; showFrame.helpTip="Draw the frame defined by margins.";
var showGutters=tOptions.add('checkbox',undefined,'Show gutters (as blocks)'); showGutters.value=PREFS.sticky.showGutters; showGutters.helpTip="Draw gutters as light blocks.";
var drawCols=tOptions.add('checkbox',undefined,'Draw column edges'); drawCols.value=PREFS.sticky.drawCols; drawCols.helpTip="Draw left/right edges of each column.";
var drawRows=tOptions.add('checkbox',undefined,'Draw row edges'); drawRows.value=PREFS.sticky.drawRows; drawRows.helpTip="Draw top/bottom edges of each row.";
var subdiv=tOptions.add('checkbox',undefined,'Subdivisions'); subdiv.value=PREFS.sticky.subdivOn; subdiv.helpTip="Split each column/row internally.";
var subRow=tOptions.add('group'); subRow.add('statictext',undefined,'X:'); var subX=subRow.add('edittext',undefined,''+PREFS.sticky.subdivX); subX.characters=3; subX.helpTip="Vertical subdivisions per column";
subRow.add('statictext',undefined,'Y:'); var subY=subRow.add('edittext',undefined,''+PREFS.sticky.subdivY); subY.characters=3; subY.helpTip="Horizontal subdivisions per row";
var baseChk=tOptions.add('checkbox',undefined,'Baseline grid'); baseChk.value=PREFS.sticky.baselineOn; baseChk.helpTip="Horizontal baseline across the frame.";
var baseRow=tOptions.add('group'); baseRow.add('statictext',undefined,'Step:'); var baseStep=baseRow.add('edittext',undefined,''+PREFS.sticky.baseStep); baseStep.characters=4; baseStep.helpTip="Baseline spacing";
baseRow.add('statictext',undefined,'Offset:'); var baseOff=baseRow.add('edittext',undefined,''+PREFS.sticky.baseOff); baseOff.characters=4; baseOff.helpTip="Shift baseline by this amount";
var vis=tOptions.add('panel',undefined,'Adaptive'); vis.alignChildren=['left','top']; vis.margins=10;
var cullChk=vis.add('checkbox',undefined,'Cull tiny modules/lines'); cullChk.value=PREFS.sticky.vis.cull; cullChk.helpTip="Skip drawing modules thinner than the minimum.";
var autoFit=vis.add('checkbox',undefined,'Auto-fit counts to min size'); autoFit.value=PREFS.sticky.vis.autoFit; autoFit.helpTip="Reduce # of cols/rows until each module meets the minimum.";
var minRow=vis.add('group'); minRow.add('statictext',undefined,'Min module (pt):'); var minEdit=minRow.add('edittext',undefined,''+PREFS.sticky.vis.min); minEdit.characters=4; minEdit.helpTip="Smallest module/line width to draw.";
var cullBase=vis.add('checkbox',undefined,'Skip baseline if step ≤ min'); cullBase.value=PREFS.sticky.vis.cullBase; cullBase.helpTip="If baseline step is too fine, don’t draw it.";

/* ===== Construction tab ===== */
var cPage=tConstruct.add('checkbox',undefined,'Page diagonals (artboard X)'); cPage.helpTip="Diagonals across the whole artboard.";
var cFrame=tConstruct.add('checkbox',undefined,'Frame diagonals (content X)'); cFrame.helpTip="Diagonals across the margin frame.";
var cCenter=tConstruct.add('checkbox',undefined,'Center cross (H/V medians)'); cCenter.helpTip="Horizontal & vertical medians.";
var cVDG=tConstruct.add('checkbox',undefined,'Van de Graaf canon overlay'); cVDG.helpTip="Classic book-page canon overlay.";
var fibGroup=tConstruct.add('group'); var cFibo=fibGroup.add('checkbox',undefined,'Fibonacci squares overlay'); cFibo.helpTip="Squares spiral overlay for composition.";
var fibDepth=fibGroup.add('edittext',undefined,'6'); fibDepth.characters=3; fibDepth.helpTip="How many Fibonacci squares to draw (2–10).";

/* ===== Footer ===== */
var foot=dlg.add('group'); foot.alignment=['fill','bottom'];
var applyBtn=foot.add('button',undefined,'Apply');
var clearBtn=foot.add('button',undefined,'Clear');
var closeBtn=foot.add('button',undefined,'Close');

/* ========= Preset plumbing ========= */
function namesFor(cat){
  var all=allPresetsArray(), out=[];
  for(var i=0;i<all.length;i++){
    if(cat==="All" || (cat==="Custom" ? !!all[i].user : (all[i].cat===cat && !all[i].user)) || (cat!=="Custom" && all[i].cat===cat))
      out.push(all[i].name+(all[i].user?" (Custom)":""));
  }
  return out;
}
function findPresetByDisplayName(name){
  var custom = /\(Custom\)$/.test(name);
  var plain = custom ? name.replace(/\s*\(Custom\)$/,'') : name;
  var all=allPresetsArray(), i;
  for(i=0;i<all.length;i++){ if(all[i].name===plain && (!!all[i].user)===custom) return all[i]; }
  return null;
}
function rebuildPresetList(){
  var names=namesFor(catDrop.selection?catDrop.selection.text:"All");
  presetDrop.removeAll();
  for(var i=0;i<names.length;i++) presetDrop.add('item',names[i]);
  if(presetDrop.items.length){
    var idx=0;
    if(PREFS.lastPreset){
      for(var j=0;j<presetDrop.items.length;j++) if(presetDrop.items[j].text===PREFS.lastPreset) { idx=j; break; }
    }
    presetDrop.selection=idx;
  }
}

/* ========= Ratio editors ========= */
function rebuildRatios(){
  while(colRatio.children.length) colRatio.remove(colRatio.children[0]);
  var nC=parseInt(colsEdit.text,10)||0; nC=clamp(nC,0,100);
  for(var i=0;i<nC;i++){ var e=colRatio.add('edittext',undefined,'1'); e.characters=3; e.onChanging=preview; }
  colRatio.layout.layout(true);
  while(rowRatio.children.length) rowRatio.remove(rowRatio.children[0]);
  var nR=parseInt(rowsEdit.text,10)||0; nR=clamp(nR,0,100);
  for(var j=0;j<nR;j++){ var r=rowRatio.add('edittext',undefined,'1'); r.characters=3; r.onChanging=preview; }
  rowRatio.layout.layout(true);
}
function colRatios(){var a=[],ch=colRatio.children;for(var i=0;i<ch.length;i++){var v=parseFloat(ch[i].text);a.push((isFinite(v)&&v>0)?v:1);}return a;}
function rowRatios(){var a=[],ch=rowRatio.children;for(var i=0;i<ch.length;i++){var v=parseFloat(ch[i].text);a.push((isFinite(v)&&v>0)?v:1);}return a;}
function toggleDistrib(){var c=dCols.selection?dCols.selection.text:"Equal", r=dRows.selection?dRows.selection.text:"Equal";
  colGeo.visible=(c==="Geometric"); colRatio.visible=(c==="Custom");
  rowGeo.visible=(r==="Geometric"); rowRatio.visible=(r==="Custom");
  tDistrib.layout.layout(true);}

/* ========= Build cfg from UI ========= */
function readUI(){
  return {
    unit: unitDrop.selection.text,
    cols: parseInt(colsEdit.text,10)||0,
    rows: parseInt(rowsEdit.text,10)||0,
    colGutter: parseFloat(colGut.text)||0,
    rowGutter: parseFloat(rowGut.text)||0,
    margins: {t:parseFloat(mT.text)||0,r:parseFloat(mR.text)||0,b:parseFloat(mB.text)||0,l:parseFloat(mL.text)||0},
    autoCanon: !!dlg.__autoCanon,
    colMode: dCols.selection.text,
    rowMode: dRows.selection.text,
    colRatios: colRatios(),
    rowRatios: rowRatios(),
    geoColsStart: parseFloat(geoCS.text)||1, geoColsRatio: parseFloat(geoCR.text)||1,
    geoRowsStart: parseFloat(geoRS.text)||1, geoRowsRatio: parseFloat(geoRR.text)||1,
    showFrame: showFrame.value, showGutters: showGutters.value, drawColumns: drawCols.value, drawRows: drawRows.value,
    subdiv: {on:subdiv.value, x:Math.max(1,parseInt(subX.text,10)||1), y:Math.max(1,parseInt(subY.text,10)||1)},
    baseline: {on:baseChk.value, step:parseFloat(baseStep.text)||0, offset:parseFloat(baseOff.text)||0},
    mode: (modeDrop.selection.text==="Guides"?"Guides":"Overlay"),
    construct: {pageDiagonals:cPage.value, frameDiagonals:cFrame.value, centerCross:cCenter.value, vanDeGraaf:cVDG.value, fiboSquares:cFibo.value, fiboDepth:parseInt(fibDepth.text,10)||6},
    visibility: {cullTiny:cullChk.value, minModule:parseFloat(minEdit.text)||8, cullBaseline:cullBase.value, autoFit:autoFit.value}
  };
}

/* ========= Apply cfg -> UI (respect sticky) ========= */
function applyCfg(cfg){
  if(keepModeChk.value){ cfg.mode=(modeDrop.selection.text==="Guides"?"Guides":"Overlay"); }
  if(keepOptsChk.value){
    cfg.showFrame=showFrame.value; cfg.showGutters=showGutters.value; cfg.drawColumns=drawCols.value; cfg.drawRows=drawRows.value;
    cfg.subdiv={on:subdiv.value,x:Math.max(1,parseInt(subX.text,10)||1),y:Math.max(1,parseInt(subY.text,10)||1)};
    cfg.baseline={on:baseChk.value,step:parseFloat(baseStep.text)||0,offset:parseFloat(baseOff.text)||0};
    cfg.visibility={cullTiny:cullChk.value,minModule:parseFloat(minEdit.text)||8,cullBaseline:cullBase.value,autoFit:autoFit.value};
  }

  unitDrop.selection=(function(u){var opts=["pt","px","mm","cm","in"];for(var i=0;i<opts.length;i++)if(opts[i]===u)return i;return 0;})(cfg.unit);
  colsEdit.text=cfg.cols; rowsEdit.text=cfg.rows; colGut.text=cfg.colGutter; rowGut.text=cfg.rowGutter;
  mT.text=cfg.margins.t; mR.text=cfg.margins.r; mB.text=cfg.margins.b; mL.text=cfg.margins.l;

  var modes=["Equal","Golden","Fibonacci","Geometric","Custom"], ci=0,ri=0,i;
  for(i=0;i<modes.length;i++){ if(modes[i]===(cfg.colMode||"Equal"))ci=i; if(modes[i]===(cfg.rowMode||"Equal"))ri=i; }
  dCols.selection=ci; dRows.selection=ri;
  geoCS.text=cfg.geoColsStart||1; geoCR.text=cfg.geoColsRatio||1.25;
  geoRS.text=cfg.geoRowsStart||1; geoRR.text=cfg.geoRowsRatio||1.25;

  rebuildRatios();
  if(ci===4 && cfg.colRatios){var ch=colRatio.children;for(i=0;i<Math.min(ch.length,cfg.colRatios.length);i++)ch[i].text=cfg.colRatios[i];}
  if(ri===4 && cfg.rowRatios){var rh=rowRatio.children;for(i=0;i<Math.min(rh.length,cfg.rowRatios.length);i++)rh[i].text=cfg.rowRatios[i];}

  showFrame.value=cfg.showFrame; showGutters.value=cfg.showGutters; drawCols.value=cfg.drawColumns; drawRows.value=cfg.drawRows;
  subdiv.value=cfg.subdiv.on; subX.text=cfg.subdiv.x; subY.text=cfg.subdiv.y;
  baseChk.value=cfg.baseline.on; baseStep.text=cfg.baseline.step; baseOff.text=cfg.baseline.offset;
  modeDrop.selection=(cfg.mode==="Guides"?0:1);

  cPage.value=cfg.construct&&cfg.construct.pageDiagonals||false;
  cFrame.value=cfg.construct&&cfg.construct.frameDiagonals||false;
  cCenter.value=cfg.construct&&cfg.construct.centerCross||false;
  cVDG.value=cfg.construct&&cfg.construct.vanDeGraaf||false;
  cFibo.value=cfg.construct&&cfg.construct.fiboSquares||false;
  fibDepth.text=cfg.construct&&cfg.construct.fiboDepth||6;

  cullChk.value=cfg.visibility?!!cfg.visibility.cullTiny:true;
  minEdit.text=(cfg.visibility&&cfg.visibility.minModule)||8;
  cullBase.value=cfg.visibility?!!cfg.visibility.cullBaseline:true;
  autoFit.value=cfg.visibility?!!cfg.visibility.autoFit:true;

  dlg.__autoCanon=!!cfg.autoCanon; toggleDistrib(); if(liveChk.value) preview();
}

/* ========= Preview / Apply / Clear ========= */
function doRender(tag){var cfg=readUI();var s=renderGrid(cfg,tag);
  status.text="Preview: "+(s.cols||0)+" cols x "+(s.rows||0)+" rows"+(cfg.visibility.autoFit?" (auto-fit)":(cfg.visibility.cullTiny?" (culled)":""));
  app.redraw();}
function preview(){if(!liveChk.value) return; doRender(TAG_PREVIEW);}
function apply(){clearByTag(getOrCreateLayer(LAYER_NAME),TAG_PREVIEW);doRender(TAG_FINAL);}
function clearAll(){var lay=getOrCreateLayer(LAYER_NAME);clearByTag(lay,TAG_PREVIEW);clearByTag(lay,TAG_FINAL);app.redraw();status.text="";}

/* ========= Import/Export/Custom ========= */
function exportToJSON(presetsArr){
  var f=File.saveDialog("Export presets JSON","JSON:*.json");
  if(!f) return;
  var payload={version:"1.0", presets: presetsArr};
  saveJSON(f,payload);
  alert("Exported "+presetsArr.length+" preset(s).");
}
function exportCurrent(){
  var p=findPresetByDisplayName(presetDrop.selection.text); if(!p){alert("No preset selected.");return;}
  exportToJSON([p]);
}
function exportAll(){ exportToJSON(allPresetsArray()); }
function importJSON(){
  var f=File.openDialog("Import presets JSON","JSON:*.json"); if(!f) return;
  var data=loadJSON(f);
  if(!data||!data.presets||!(data.presets instanceof Array)){ alert("Invalid JSON file."); return; }
  var count=0;
  for(var i=0;i<data.presets.length;i++){
    var p=data.presets[i]; if(!p||!p.name||!p.cfg) continue;
    // ensure uniqueness
    var base=p.name, nm=base, n=1;
    while(findPresetByDisplayName(nm+(p.user?" (Custom)":""))){ nm=base+" ("+(++n)+")"; }
    p.name=nm; p.user=true;
    CUSTOM.presets.push(p); count++;
  }
  saveJSON(customFile(),CUSTOM);
  rebuildPresetList();
  alert("Imported "+count+" preset(s).");
}
function cfgFromUIAsPreset(name,cat){
  var cfg=readUI();
  // minimal cleanup for storage (avoid derived fields)
  delete cfg.visibility.minModule; // not needed? we store min as number below anyway (already in cfg.visibility)
  return {cat:(cat||"Custom"), name:name, cfg:cfg, user:true};
}
function saveCurrentAsPreset(){
  var n=prompt("Preset name:","My Grid");
  if(!n) return;
  // guarantee uniqueness
  var base=n, nm=base, k=1;
  while(findPresetByDisplayName(nm+" (Custom)")){ nm=base+" ("+(k++)+")"; }
  var p=cfgFromUIAsPreset(nm,"Custom");
  CUSTOM.presets.push(p);
  saveJSON(customFile(),CUSTOM);
  catDrop.selection=CATS.indexOf("Custom"); rebuildPresetList();
  // select the new one
  for(var i=0;i<presetDrop.items.length;i++){ if(presetDrop.items[i].text===nm+" (Custom)"){ presetDrop.selection=i; break; } }
  alert("Saved as Custom preset.");
}
function renamePreset(){
  var disp=presetDrop.selection?presetDrop.selection.text:null; if(!disp){alert("No preset selected.");return;}
  var p=findPresetByDisplayName(disp);
  if(!p||!p.user){ alert("Only Custom presets can be renamed."); return; }
  var n=prompt("New name:",p.name); if(!n) return;
  p.name=n;
  saveJSON(customFile(),CUSTOM);
  rebuildPresetList();
}
function deletePreset(){
  var disp=presetDrop.selection?presetDrop.selection.text:null; if(!disp){alert("No preset selected.");return;}
  var p=findPresetByDisplayName(disp);
  if(!p||!p.user){ alert("Only Custom presets can be deleted."); return; }
  if(!confirm("Delete '"+p.name+"'?")) return;
  // remove
  var arr=CUSTOM.presets, i; for(i=0;i<arr.length;i++){ if(arr[i]===p){ arr.splice(i,1); break; } }
  saveJSON(customFile(),CUSTOM); rebuildPresetList();
}

/* ========= Wiring ========= */
function onChange(c){c.onChange=preview;} function onChanging(c){c.onChanging=preview;} function onClick(c){c.onClick=preview;}

onChange(modeDrop); onClick(liveChk); onClick(keepModeChk); onClick(keepOptsChk);

function applyPreset(name){var p=findPresetByDisplayName(name); if(!p) return; applyCfg(p.cfg);}

function rebuildAndApply(){
  rebuildPresetList();
  var sel = presetDrop.selection ? presetDrop.selection.text : (presetDrop.items.length ? presetDrop.items[0].text : null);
  if(sel) applyPreset(sel);
}

catDrop.onChange=function(){PREFS.lastCat=catDrop.selection.text; rebuildAndApply(); saveJSON(prefFile(),PREFS);};
presetDrop.onChange=function(){var sel=presetDrop.selection?presetDrop.selection.text:""; applyPreset(sel); PREFS.lastPreset=sel; saveJSON(prefFile(),PREFS);};
presetDefaultsBtn.onClick=function(){var p=findPresetByDisplayName(presetDrop.selection.text); if(!p) return; applyCfg(p.cfg); preview();};

importBtn.onClick=importJSON;
exportCurBtn.onClick=exportCurrent;
exportAllBtn.onClick=exportAll;
saveAsBtn.onClick=saveCurrentAsPreset;
renameBtn.onClick=renamePreset;
deleteBtn.onClick=deletePreset;

onChange(unitDrop); onChanging(colsEdit); onChanging(rowsEdit); onChanging(colGut); onChanging(rowGut);
onChanging(mT); onChanging(mR); onChanging(mB); onChanging(mL);

dCols.onChange=function(){toggleDistrib();preview();}; dRows.onChange=function(){toggleDistrib();preview();};

onClick(showFrame); onClick(showGutters); onClick(drawCols); onClick(drawRows);
onClick(subdiv); onChanging(subX); onChanging(subY);
onClick(baseChk); onChanging(baseStep); onChanging(baseOff);

onClick(cullChk); onClick(autoFit); onChanging(minEdit); onClick(cullBase);

onClick(cPage); onClick(cFrame); onClick(cCenter); onClick(cVDG); onClick(cFibo); onChanging(fibDepth);

applyBtn.onClick=function(){
  apply();
  // persist prefs + sticky
  PREFS.mode=(modeDrop.selection.text==="Guides"?"Guides":"Overlay"); PREFS.live=!!liveChk.value; PREFS.keepMode=!!keepModeChk.value; PREFS.keepOptions=!!keepOptsChk.value;
  if(PREFS.keepOptions){PREFS.sticky={showFrame:showFrame.value,showGutters:showGutters.value,drawCols:drawCols.value,drawRows:drawRows.value,
    subdivOn:subdiv.value,subdivX:parseInt(subX.text,10)||3,subdivY:parseInt(subY.text,10)||2,
    baselineOn:baseChk.value,baseStep:parseFloat(baseStep.text)||12,baseOff:parseFloat(baseOff.text)||0,
    vis:{cull:cullChk.value,autoFit:autoFit.value,min:parseFloat(minEdit.text)||8,cullBase:cullBase.value}};}
  saveJSON(prefFile(),PREFS); dlg.close();
};
clearBtn.onClick=function(){clearAll();};
closeBtn.onClick=function(){clearAll(); PREFS.mode=(modeDrop.selection.text==="Guides"?"Guides":"Overlay"); PREFS.live=!!liveChk.value; PREFS.keepMode=!!keepModeChk.value; PREFS.keepOptions=!!keepOptsChk.value; saveJSON(prefFile(),PREFS); dlg.close();};

/* ========= Boot ========= */
function boot(){
  rebuildPresetList();
  if(PREFS.lastPreset){ for(var i=0;i<presetDrop.items.length;i++){ if(presetDrop.items[i].text===PREFS.lastPreset){ presetDrop.selection=i; break; } } }
  if(presetDrop.selection) applyPreset(presetDrop.selection.text); else if(presetDrop.items.length){ presetDrop.selection=0; applyPreset(presetDrop.items[0].text); }
  if(liveChk.value) preview();
  saveJSON(prefFile(),PREFS);
}
dlg.onShow=boot;
dlg.center(); dlg.show();

})();