// Bilingual layer: translates rendered text nodes (EN → AR) and flips layout to RTL.
(() => {
const AR = window.I18N_AR || {}, RULES = window.I18N_RULES || [];
const SKIP = 'script,style,pre,code,textarea,.mono,.logs,.sql,.chip,.tour,[data-noi18n]';
const orig = new WeakMap(), setv = new WeakMap(), oattr = new WeakMap();
let lang = 'en';
try { lang = localStorage.getItem('tadfuq.lang') || (navigator.language || '').startsWith('ar') && 'ar' || 'en'; } catch(e) {}
const tr = s => {
 const m = s.match(/^(\s*)([\s\S]*?)(\s*)$/), core = m[2];
 if(!core || !/[A-Za-z]/.test(core)) return s;
 if(AR[core] != null) return m[1] + AR[core] + m[3];
 for(const [re, f] of RULES){ const x = core.match(re); if(x) return m[1] + (typeof f === 'function' ? f(...x) : core.replace(re, f)) + m[3]; }
 return s;
};
const skip = el => el && el.closest && el.closest(SKIP);
function node(n){
 if(lang !== 'ar') return;
 if(setv.get(n) === n.nodeValue) return;
 if(skip(n.parentElement)) return;
 const v = n.nodeValue, t = tr(v);
 if(t !== v){ orig.set(n, v); setv.set(n, t); n.nodeValue = t; }
}
function attrs(el){
 if(lang !== 'ar' || !el.getAttribute) return;
 for(const a of ['placeholder', 'aria-label', 'title']){ const v = el.getAttribute(a); if(v && /[A-Za-z]/.test(v)){ const t = tr(v); if(t !== v){ const o = oattr.get(el) || {}; o[a] = v; oattr.set(el, o); el.setAttribute(a, t); } } }
}
function walk(root){
 if(root.nodeType === 3) return node(root);
 if(root.nodeType !== 1 || skip(root)) return;
 attrs(root);
 const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
 let n; while((n = w.nextNode())){ if(n.nodeType === 3) node(n); else attrs(n); }
}
function restore(){
 const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT); let n;
 while((n = w.nextNode())){ if(n.nodeType === 3){ if(orig.has(n) && setv.get(n) === n.nodeValue){ n.nodeValue = orig.get(n); } orig.delete(n); setv.delete(n); }
  else if(oattr.has(n)){ const o = oattr.get(n); for(const a in o) n.setAttribute(a, o[a]); oattr.delete(n); } }
}
function apply(){
 const h = document.documentElement;
 h.lang = lang; h.dir = lang === 'ar' ? 'rtl' : 'ltr';
 document.title = lang === 'ar' ? 'تدفّق · منصة بيانات لحظية على GCP' : 'Tadfuq · Real-Time Data Platform on GCP';
 const b = document.getElementById('langBtn'); if(b){ b.textContent = lang === 'ar' ? 'English' : 'العربية'; b.setAttribute('lang', lang === 'ar' ? 'en' : 'ar'); b.setAttribute('aria-label', lang === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'); }
 if(lang === 'ar') walk(document.body); else restore();
}
new MutationObserver(ms => { if(lang !== 'ar') return; for(const m of ms){ if(m.type === 'characterData') node(m.target); else m.addedNodes.forEach(walk); } })
 .observe(document.documentElement, {subtree: true, childList: true, characterData: true});
window.I18N = {get lang(){ return lang; }, tr: s => lang === 'ar' ? tr(s) : s,
 set(l){ lang = l; try { localStorage.setItem('tadfuq.lang', l); } catch(e) {} if(l !== 'ar') restore(); apply(); window.AppRoute && window.AppRoute(); }};
document.addEventListener('DOMContentLoaded', () => { const b = document.getElementById('langBtn'); b && b.addEventListener('click', () => I18N.set(lang === 'ar' ? 'en' : 'ar')); apply(); });
})();
