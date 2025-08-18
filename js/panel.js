(function(){
  function q(s){return document.querySelector(s)} function qa(s){return [].slice.call(document.querySelectorAll(s))}
  function num(v){v=parseFloat(v);return isNaN(v)?0:v} function J(o){return JSON.stringify(o).replace(/<\/script/gi,'<\\/script')}
  function debounce(fn,ms){var t;return function(){var a=arguments;clearTimeout(t);t=setTimeout(function(){fn.apply(null,a)},ms||120)}}
  var cs=new CSInterface(); function evalJSX(code,cb){cs.evalScript(code,cb)}
  var HOST=false; function ensureHost(cb){ if(HOST) return cb&&cb(); var root=cs.getSystemPath(SystemPath.EXTENSION).replace(/\\/g,'/'); evalJSX('$.evalFile(\"'+root+'/host/host.jsx\")',function(){ evalJSX('typeof GP_Ping==\"function\"?GP_Ping():\"NOFUNC\"',function(r){HOST=!!(r&&r.indexOf('PONG')===0); if(!HOST) alert('Host failed to load: '+r); if(cb) cb();});});}

  // Presets
  var LIB=[
    {id:'swiss_12x8',name:'Swiss 12×8 (20)',type:'modular',cols:12,rows:8,gutterX:20,gutterY:20},
    {id:'swiss_8x8',name:'Swiss 8×8 (16)',type:'modular',cols:8,rows:8,gutterX:16,gutterY:16},
    {id:'basel_3x3',name:'Basel 3×3',type:'modular',cols:3,rows:3,gutterX:10,gutterY:10},
    {id:'brockmann_5x5',name:'Brockmann 5×5',type:'modular',cols:5,rows:5,gutterX:12,gutterY:12},
    {id:'bootstrap_12',name:'Bootstrap 12 (24)',type:'columns',cols:12,gutterX:24},
    {id:'golden_3',name:'Golden 3‑col',type:'columns',cols:3,gutterX:12,ratios:[1,1.618,1],ratioMode:'Custom'},
    {id:'thirds',name:'Rule of Thirds',type:'thirds'},
    {id:'baseline_8',name:'Baseline 8',type:'baseline',step:8}
  ];
  var CUSTOM=[];
  function findPreset(id){for(var i=0;i<LIB.length;i++)if(LIB[i].id===id)return LIB[i];for(i=0;i<CUSTOM.length;i++)if(CUSTOM[i].id===id)return CUSTOM[i];return LIB[0];}
  function rebuildPresets(){var sel=q('#applyAll'); sel.innerHTML=''; LIB.concat(CUSTOM).forEach(function(p){var o=document.createElement('option');o.value=p.id;o.textContent=p.name; sel.appendChild(o);});}

  var ui={
    app:q('.app'), splash:q('#splash'),
    preview:q('#togglePreview'), previewAs:q('#previewAs'), replace:q('#replaceOnCommit'), reset:q('#btnReset'), commit:q('#btnCommit'),
    mode:q('#mode'), target:q('#target'), angle:q('#angle'), units:q('#units'),
    mTop:q('#mTop'), mRight:q('#mRight'), mBottom:q('#mBottom'), mLeft:q('#mLeft'),
    minMod:q('#minModulePx'), strict:q('#strictCull'),
    applyAll:q('#applyAll'), btnExport:q('#btnExport'), btnImport:q('#btnImport'),
    cols:q('#cols'), rows:q('#rows'), colG:q('#colGutter'), rowG:q('#rowGutter'),
    distC:q('#distCols'), distR:q('#distRows'), autoFit:q('#autoFit'), geoA:q('#geoStart'), geoR:q('#geoRatio'),
    ratC:q('#ratiosCols'), ratR:q('#ratiosRows'),
    showFrame:q('#showFrame'), showG:q('#showGutters'), drawEdges:q('#drawEdges'),
    baseOn:q('#baselineOn'), baseStep:q('#baselineStep'), baseOff:q('#baselineOffset'),
    cPage:q('#cPage'), cFrame:q('#cFrame'), cCenter:q('#cCenter'), cVDG:q('#cVDG'), cFibo:q('#cFibo'), fiboDepth:q('#fiboDepth'),
    clearGuides:q('#btnClearGuides'), clearShapes:q('#btnClearShapes'), status:q('#status'), docInfo:q('#docInfo')
  };

  var state={preset:'swiss_8x8'};

  function ratiosOf(str){if(!str)return[];return str.split(',').map(function(x){var v=parseFloat(x);return isNaN(v)?null:v;}).filter(Boolean);}

  function payload(previewForced){
    var p=findPreset(state.preset)||LIB[0];
    var mode = (previewForced && ui.previewAs.value!=='final') ? 'lines' : ui.mode.value;

    var cell={type:p.type};
    if(p.cols!=null)cell.cols=p.cols;
    if(p.rows!=null)cell.rows=p.rows;
    if(p.gutterX!=null)cell.gutterX=p.gutterX;
    if(p.gutterY!=null)cell.gutterY=p.gutterY;
    if(p.step!=null)cell.step=p.step;
    if(p.ratios)cell.ratios=p.ratios;
    if(p.ratioMode)cell.mode=p.ratioMode;

    var oCols=parseInt(ui.cols.value||"",10), oRows=parseInt(ui.rows.value||"",10);
    var oGX=parseFloat(ui.colG.value||""), oGY=parseFloat(ui.rowG.value||"");
    if(!isNaN(oCols)&&oCols>0){cell.cols=oCols; cell.type=(cell.type==='columns')?'columns':'modular';}
    if(!isNaN(oRows)&&oRows>0){cell.rows=oRows; cell.type='modular';}
    if(!isNaN(oGX)&&oGX>=0) cell.gutterX=oGX;
    if(!isNaN(oGY)&&oGY>=0) cell.gutterY=oGY;

    return {
      preview: !!previewForced,
      previewMode: ui.previewAs.value,
      mode: mode,
      target: ui.target.value,
      angle: parseFloat(ui.angle.value)||0,
      margins:{top:parseFloat(ui.mTop.value)||0,right:parseFloat(ui.mRight.value)||0,bottom:parseFloat(ui.mBottom.value)||0,left:parseFloat(ui.mLeft.value)||0,units:ui.units.value},
      minModulePx: parseFloat(ui.minMod.value||'8'),
      strictCull: ui.strict.value,
      stroke:{width:0.25,style:'solid',opacity:100},
      distribution:{cols:ui.distC.value,rows:ui.distR.value,autoFit:(ui.autoFit?ui.autoFit.value==='on':true),geoStart:parseFloat(ui.geoA?ui.geoA.value:1)||1,geoRatio:parseFloat(ui.geoR?ui.geoR.value:1.25)||1.25,
        ratiosCols:ratiosOf(ui.ratC?ui.ratC.value:''), ratiosRows:ratiosOf(ui.ratR?ui.ratR.value:'')},
      options:{showFrame:(ui.showFrame?ui.showFrame.value==='on':true),showGutters:(ui.showGutters?ui.showGutters.value==='on':true),drawEdges:(ui.drawEdges?ui.drawEdges.value:'both'),
        baseline:{on:(ui.baseOn?ui.baseOn.value==='on':false),step:parseFloat(ui.baseStep?ui.baseStep.value:8)||8,offset:parseFloat(ui.baseOff?ui.baseOff.value:0)||0},
        construct:{page:(ui.cPage?ui.cPage.value==='on':false),frame:(ui.cFrame?ui.cFrame.value==='on':false),center:(ui.cCenter?ui.cCenter.value==='on':false),
          vdg:(ui.cVDG?ui.cVDG.value==='on':false),fibo:(ui.cFibo?ui.cFibo.value==='on':false),fiboDepth:parseInt(ui.fiboDepth?ui.fiboDepth.value:6,10)||6}},
      divisions:{rows:[100],cols:[100],cells:[[cell]]}
    };
  }

  function send(pay){
    ensureHost(function(){
      evalJSX('GP_DrawGrid('+J(pay)+')', function(res){
        ui.status.textContent = res || 'OK';
        refreshDocInfo();
      });
    });
  }

  function preview(){ if(!ui.preview.checked) return; send(payload(true)); }
  var debounced=debounce(preview,120);

  qa('input,select').forEach(function(el){
    if(el===ui.preview || el===ui.replace) return;
    el.addEventListener('change',debounced);
    if(el.tagName==='INPUT') el.addEventListener('input',debounced);
  });

  ui.commit.addEventListener('click',function(){
    ensureHost(function(){
      if(ui.replace.checked) evalJSX('GP_ClearFinal()', function(){ send(payload(false)); });
      else send(payload(false));
    });
  });

  ui.clearGuides.addEventListener('click',function(){ ensureHost(function(){ evalJSX('GP_ClearGuides()', function(r){ui.status.textContent=r||'Guides cleared'; refreshDocInfo();});});});
  ui.clearShapes.addEventListener('click',function(){ ensureHost(function(){ evalJSX('GP_ClearShapes()', function(r){ui.status.textContent=r||'Shapes cleared';});});});

  function applyPreset(id){ state.preset=id; debounced(); }
  q('#applyAll').addEventListener('change', function(){ applyPreset(this.value); });

  ui.reset.addEventListener('click',function(){
    ensureHost(function(){ evalJSX('GP_ResetAll()', function(){ /* ignore */ }); });
    ['cols','rows','colGutter','rowGutter','ratiosCols','ratiosRows'].forEach(function(id){var el=q('#'+id); if(el) el.value='';});
    q('#distCols').value='Equal'; q('#distRows').value='Equal'; q('#autoFit').value='on';
    q('#baselineOn').value='off'; q('#cPage').value='off'; q('#cFrame').value='off'; q('#cCenter').value='off'; q('#cVDG').value='off'; q('#cFibo').value='off';
    q('#angle').value='0'; q('#mTop').value='36'; q('#mRight').value='36'; q('#mBottom').value='48'; q('#mLeft').value='36'; q('#minModulePx').value='8'; q('#strictCull').value='auto';
    debounced();
  });

  // Accordion
  qa('.acc-btn').forEach(function(b){ b.addEventListener('click',function(){ qa('.acc-btn').forEach(x=>x.classList.remove('active')); qa('.acc-panel').forEach(x=>x.classList.remove('open')); b.classList.add('active'); q('#acc-'+b.getAttribute('data-acc')).classList.add('open'); }); });

  // Doc info
  function refreshDocInfo(){ ensureHost(function(){ evalJSX('GP_DocInfo()', function(r){ try{ var o=JSON.parse(r); ui.docInfo.textContent = (o.name||'Untitled')+' — '+(o.guides||0)+' guides'; }catch(_){ ui.docInfo.textContent=''; } }); }); }

  // Boot
  (function boot(){
    rebuildPresets(); q('#applyAll').value=state.preset; applyPreset(state.preset);
    ensureHost(function(){
      refreshDocInfo();
      // Fade-in app & dismiss splash
      setTimeout(function(){ var s=ui.splash; if(s){ s.style.opacity='0'; s.style.transition='opacity .28s ease'; setTimeout(function(){ s.remove(); ui.app.style.opacity='1'; ui.app.style.transition='opacity .28s ease'; }, 280);} }, 350);
      preview();
    });
  })();
})();