(function(){if(window.CSInterface)return;
function CSInterface(){};CSInterface.prototype.getSystemPath=function(which){return window.__adobe_cep__?window.__adobe_cep__.getSystemPath(which):""};
CSInterface.prototype.evalScript=function(code,cb){if(window.__adobe_cep__)window.__adobe_cep__.evalScript(code,cb||function(){});};
window.CSInterface=CSInterface;window.SystemPath={EXTENSION:"extension"};})();