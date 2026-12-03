/* Ligue Ninja de Konoha : logique du site */
(() => {
/* ================= CONFIGURATION FIREBASE =================
   1. Colle ici l'objet firebaseConfig donné par Firebase (voir GUIDE-FIREBASE.txt)
   2. Mets ton adresse Gmail d'admin (la même que dans les règles Firestore)       */
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyDzYFtcgixXadpU78GuF9vmX8uNJZC8T1M",
  authDomain: "ligue-konoha.firebaseapp.com",
  projectId: "ligue-konoha",
  storageBucket: "ligue-konoha.firebasestorage.app",
  messagingSenderId: "998313694045",
  appId: "1:998313694045:web:6938c75085cd4928490eb4"
};
const ADMIN_EMAIL = 'walidsbihi117@gmail.com';
/* ========================================================== */
const FB_VERSION = '10.12.2';
const API = 'api.php';
const LOCAL_KEY = 'konoha-ligue-data';
const REFRESH_MS = 15000;
// Empreinte SHA-256 du mot de passe admin (utilisée quand il n'y a pas de serveur PHP, ex. GitHub Pages)
const ADMIN_HASH = '23528df1a0a2372a912a04e0e11c5443356eafda3ce39f92133c791acd0db126';
async function sha256(t){ const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2,'0')).join(''); }
async function checkLocal(pw){ if(await sha256(pw) !== ADMIN_HASH){ await new Promise(r => setTimeout(r, 800)); throw 'Mot de passe incorrect.'; } }

const ARTS = {juken:{n:'Jūken',jp:'柔拳',c:'var(--a-juken)'},taijutsu:{n:'Taijutsu',jp:'体術',c:'var(--a-taijutsu)'},kenjutsu:{n:'Kenjutsu',jp:'剣術',c:'var(--a-kenjutsu)'},ninjutsu:{n:'Ninjutsu',jp:'忍術',c:'var(--a-ninjutsu)'}};
const NAT = {katon:{n:'Katon',jp:'火',d:'Feu',c:'#e2452b'},futon:{n:'Fūton',jp:'風',d:'Vent',c:'#5cc49a'},raiton:{n:'Raiton',jp:'雷',d:'Foudre',c:'#f2c230'},doton:{n:'Doton',jp:'土',d:'Terre',c:'#9a6b3f'},suiton:{n:'Suiton',jp:'水',d:'Eau',c:'#3b8fd9'}};
const START = 1000, K = 32, KANJI = ['一','二','三'];

const S = {players:{},ratings:{},matches:{},prev:{},owner:false,mode:'server'};
let pass = '';
try { pass = sessionStorage.getItem('konoha-admin') || ''; } catch {}
let me = null;
try { me = localStorage.getItem('konoha-me'); } catch {}

const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nm = p => p ? `${p.prenom||''} ${p.nom||''}`.trim() : 'Ninja retiré';
const ini = p => (((p.prenom||'?')[0]||'') + ((p.nom||'')[0]||'')).toUpperCase();
const rating = id => { const r = S.ratings[id] || {}; return {elo: Number.isFinite(+r.elo) ? Math.round(+r.elo) : START, w:r.w|0, l:r.l|0, d:r.d|0}; };
const games = r => r.w + r.l + r.d;
const ranked = () => Object.entries(S.players).filter(([,p]) => ARTS[p.art]).map(([id,p]) => ({id,p,...rating(id)})).sort((a,b) => b.elo-a.elo || b.w-a.w || nm(a.p).localeCompare(nm(b.p)));
const grade = (r,i) => i===0 && games(r)>0 ? ['Hokage','火影','hokage'] : r.elo>=1150 ? ['Jōnin','上忍','jonin'] : r.elo>=1050 ? ['Chūnin','中忍','chunin'] : ['Genin','下忍','genin'];
const gTag = g => `<span class="gr g-${g[2]}"><span class="jp">${g[1]}</span>${g[0]}</span>`;
function artTag(p){ const a = ARTS[p?.art]; if(!a) return ''; const n = p.art==='ninjutsu' ? NAT[p.nature] : null; return `<span class="art" style="--c:${a.c}"><i>${a.jp}</i>${a.n}${n?`<span class="nat" style="--n:${n.c}">${n.n}</span>`:''}</span>`; }
const played = () => Object.entries(S.matches).filter(([,m]) => m.status==='joue').sort((a,b) => (b[1].playedAt||0)-(a[1].playedAt||0));
const upcoming = () => Object.entries(S.matches).filter(([,m]) => m.status==='prevu').sort((a,b) => String((a[1].date||'')+(a[1].time||'')).localeCompare(String((b[1].date||'')+(b[1].time||''))));
function form(id){ return played().filter(([,m]) => m.a===id || m.b===id).slice(0,5).map(([,m]) => { const s = m.winner==='nul' ? 'N' : (m.winner==='a')===(m.a===id) ? 'V' : 'D'; return `<b class="f${s}">${s}</b>`; }).join(''); }
function fmtDate(m){ if(!/^\d{4}-\d{2}-\d{2}$/.test(m.date||'')) return 'Date à fixer'; const [y,mo,d] = m.date.split('-').map(Number); const s = new Date(y,mo-1,d).toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'}); return s + (/^\d{2}:\d{2}$/.test(m.time||'') ? ' · '+m.time.replace(':','h') : ''); }

/* ---------- Stockage : serveur (api.php) ou local (navigateur) ---------- */
const norm = d => ({players:d?.players||{}, ratings:d?.ratings||{}, matches:d?.matches||{}});
function localGet(){ try { const raw = localStorage.getItem(LOCAL_KEY); if(raw) return norm(JSON.parse(raw)); } catch {} return S.mode==='static' ? JSON.parse(JSON.stringify(S.json)) : norm({}); }
function hasDraft(){ try { return !!localStorage.getItem(LOCAL_KEY); } catch { return false; } }
const canon = v => v && typeof v==='object' ? '{' + Object.keys(v).sort().map(k => JSON.stringify(k)+':'+canon(v[k])).join(',') + '}' : JSON.stringify(v ?? null);
function localSet(d){ try { localStorage.setItem(LOCAL_KEY, JSON.stringify(d)); } catch {} }
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,8);
function applyOps(d, ops){ for(const o of ops){ const col = d[o.col]; if(o.op==='delete'){ delete col[o.id]; continue; } const id = o.op==='add' ? uid() : o.id; col[id] = o.op==='update' && col[id] ? {...col[id], ...o.data} : {...o.data}; } }

async function api(body){
  const r = await fetch(API, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)});
  let j = {}; try { j = await r.json(); } catch {}
  if(!r.ok || j.error) throw (j.error || 'Erreur serveur ('+r.status+')');
  return j;
}
function setData(d){ d = norm(d); S.players = d.players; S.ratings = d.ratings; S.matches = d.matches; render(); }
let fb = null;
async function startFirebase(){
  const [app, fs, au] = await Promise.all(['app','firestore','auth'].map(m => import(`https://www.gstatic.com/firebasejs/${FB_VERSION}/firebase-${m}.js`)));
  const a = app.initializeApp(FIREBASE_CONFIG);
  fb = {fs, au, db: fs.getFirestore(a), auth: au.getAuth(a)};
  S.mode = 'firebase';
  const ready = new Set(); const slow = setTimeout(() => status('off'), 10000);
  for(const c of ['players','ratings','matches']){
    fs.onSnapshot(fs.collection(fb.db, c), snap => {
      const o = {}; snap.forEach(d => { o[d.id] = d.data(); }); S[c] = o;
      ready.add(c); if(ready.size===3){ clearTimeout(slow); status('live'); }
      render();
    }, err => { console.error(err); clearTimeout(slow); status('off'); });
  }
  au.onAuthStateChanged(fb.auth, u => {
    const ok = !!u && !!u.email && u.email.toLowerCase() === ADMIN_EMAIL.trim().toLowerCase();
    if(u && !ok){ au.signOut(fb.auth); alert(`Le compte ${u.email} n'est pas l'admin de la ligue.`); }
    S.owner = ok; render();
    if(ok && location.hash !== '#admin') location.hash = '#admin';
  });
}
async function load(){
  if(S.mode==='firebase') return;
  if(S.mode==='local'){ setData(localGet()); return; }
  if(S.mode==='static'){
    const r = await fetch('data.json?t=' + Date.now(), {cache:'no-store'});
    if(!r.ok) throw new Error('http');
    S.json = norm(await r.json());
    setData(S.owner ? localGet() : S.json); return;
  }
  const r = await fetch(API + '?t=' + Date.now(), {cache:'no-store'});
  if(!r.ok) throw new Error('http');
  setData(await r.json());
}
async function commit(ops){
  if(S.mode==='firebase'){
    const {fs, db} = fb;
    for(let i = 0; i < ops.length; i += 450){
      const batch = fs.writeBatch(db);
      for(const o of ops.slice(i, i+450)){
        const ref = o.op==='add' ? fs.doc(fs.collection(db, o.col)) : fs.doc(db, o.col, o.id);
        if(o.op==='delete') batch.delete(ref); else if(o.op==='update') batch.update(ref, o.data); else batch.set(ref, o.data);
      }
      await batch.commit();
    }
    return;
  }
  if(S.mode!=='server'){ const d = localGet(); applyOps(d, ops); localSet(d); setData(d); return; }
  await api({action:'ops', password:pass, ops});
  await load();
}

/* ---------- Affichage ---------- */
function renderPod(list){
  $('#pod').innerHTML = [1,0,2].map(i => { const r = list[i]; const c = r ? ARTS[r.p.art].c : '';
    return `<div class="st p${i+1}"><div class="who">${r ? `<div class="av" style="--c:${c}">${esc(ini(r.p))}</div><b>${esc(nm(r.p))}</b>${artTag(r.p)}<div class="elo">${r.elo}</div>${gTag(grade(r,i))}` : `<div class="av">?</div><b>Place libre</b>`}</div><div class="blk">${KANJI[i]}</div></div>`; }).join('');
}
function renderTable(list){
  const tb = $('#rows');
  if(!list.length){ tb.innerHTML = `<tr><td colspan="7" class="empty">Aucun ninja inscrit pour l'instant. Sois le premier à rejoindre la ligue !</td></tr>`; return; }
  tb.innerHTML = list.map((r,i) => { const pv = S.prev[r.id]; const ch = pv!==undefined && pv!==r.elo; const d = r.elo - (pv ?? r.elo);
    return `<tr class="${i<3?'top3 ':''}${ch?'flash':''}"><td class="num rk">${i+1}</td><td><b>${esc(nm(r.p))}</b></td><td>${artTag(r.p)}</td><td>${gTag(grade(r,i))}</td><td class="num elo">${r.elo}${ch?`<small class="${d>0?'up':'dn'}">${d>0?'+':''}${d}</small>`:''}</td><td class="num">${r.w} / ${r.l} / ${r.d}</td><td><span class="form">${form(r.id)||'—'}</span></td></tr>`; }).join('');
  S.prev = Object.fromEntries(list.map(r => [r.id, r.elo]));
}
function side(id, cls){ const p = S.players[id]; return `<div class="${cls}"><b>${esc(nm(p))}</b>${artTag(p)}</div>`; }
function renderMatches(){
  const up = upcoming();
  $('#next').innerHTML = up.length ? up.map(([id,m]) => `<div class="mc"><div class="when">${esc(fmtDate(m))}</div><div class="vs">${side(m.a,'')}<span class="x">対</span>${side(m.b,'')}</div>${S.owner ? `<div class="acts"><button class="btn" data-act="res" data-id="${esc(id)}" data-w="a">Victoire de ${esc(S.players[m.a]?.prenom||'A')}</button><button class="btn ghost" data-act="res" data-id="${esc(id)}" data-w="nul">Nul</button><button class="btn" data-act="res" data-id="${esc(id)}" data-w="b">Victoire de ${esc(S.players[m.b]?.prenom||'B')}</button><button class="btn ghost" data-act="cancel" data-id="${esc(id)}">Annuler</button></div>` : ''}</div>`).join('') : `<p class="note">Aucun combat programmé pour le moment.</p>`;
  const pl = played(); const last = {}; for(const [id,m] of pl){ last[m.a] ??= id; last[m.b] ??= id; }
  $('#done').innerHTML = pl.length ? pl.slice(0,12).map(([id,m]) => { const da = m.da|0, db = m.db|0; const undo = S.owner && last[m.a]===id && last[m.b]===id;
    return `<div class="mc done"><div class="when">${esc(fmtDate(m))}</div><div class="vs">${side(m.a, m.winner==='a'?'win':'')}<span class="x">${m.winner==='nul'?'引':'対'}</span>${side(m.b, m.winner==='b'?'win':'')}</div><div class="vs" style="margin-top:6px;font-weight:900"><span class="${da>=0?'up':'dn'}">${da>=0?'+':''}${da} Elo</span><span></span><span class="${db>=0?'up':'dn'}" style="text-align:right">${db>=0?'+':''}${db} Elo</span></div>${undo ? `<div class="acts"><button class="btn ghost" data-act="undo" data-id="${esc(id)}">Annuler ce résultat</button></div>` : ''}</div>`; }).join('') : `<p class="note">Les résultats apparaîtront ici dès le premier combat.</p>`;
}
function picker(){ return `<div class="row2"><label class="f">Prénom<input type="text" name="prenom" maxlength="30" required autocomplete="given-name"></label><label class="f">Nom<input type="text" name="nom" maxlength="30" required autocomplete="family-name"></label></div>
<fieldset><legend>Art de combat (un seul)</legend><div class="picks">${Object.entries(ARTS).map(([k,a]) => `<label class="pick" style="--c:${a.c}"><input type="radio" name="art" value="${k}" required><span><span class="jp">${a.jp}</span><b>${a.n}</b></span></label>`).join('')}</div><p class="note">Si tu prends Ninjutsu, choisis ensuite ta nature de chakra (une seule).</p></fieldset>
<fieldset class="natf" hidden><legend>Nature de chakra (une seule)</legend><div class="picks">${Object.entries(NAT).map(([k,n]) => `<label class="pick" style="--c:${n.c}"><input type="radio" name="nature" value="${k}"><span><span class="jp">${n.jp}</span><b>${n.n}</b><small>${n.d}</small></span></label>`).join('')}</div><p class="note">Pas de kekkei genkai : une seule nature de base, sans combinaison.</p></fieldset>`; }
function readForm(f){ const fd = new FormData(f); const prenom = String(fd.get('prenom')||'').trim().slice(0,30), nom = String(fd.get('nom')||'').trim().slice(0,30), art = String(fd.get('art')||''), nature = String(fd.get('nature')||'');
  if(!prenom || !nom) throw 'Indique le prénom et le nom.'; if(!ARTS[art]) throw 'Choisis un art de combat.'; if(art==='ninjutsu' && !NAT[nature]) throw 'Choisis une nature de chakra.';
  return {prenom, nom, art, nature: art==='ninjutsu' ? nature : null, createdAt: Date.now()}; }
function say(f, t, ok){ const m = f.querySelector('.msg'); m.textContent = t; m.className = 'msg ' + (ok ? 'ok' : 'err'); }

function renderReg(){
  const box = $('#reg');
  if(S.mode==='static'){ if(box.dataset.mode!=='static'){ box.dataset.mode = 'static'; box.innerHTML = `<div class="frm"><b style="font-size:18px">Envie de rejoindre la ligue ?</b><p class="note">Les inscriptions se font auprès de l'admin de la ligue. Donne-lui ton prénom, ton nom, ton art de combat (et ta nature de chakra si tu choisis Ninjutsu).</p></div>`; } return; } const mine = me && S.players[me];
  if(mine){ const list = ranked(); const i = list.findIndex(r => r.id===me); const r = list[i];
    box.dataset.mode = 'me';
    box.innerHTML = `<div class="frm"><div class="me"><div class="av" style="--c:${ARTS[mine.art]?.c||''};margin:0">${esc(ini(mine))}</div><div><b style="font-size:20px">${esc(nm(mine))}</b><br>${artTag(mine)}<p class="note" style="margin-top:6px">Tu es inscrit·e. Rang ${i+1} · ${r?r.elo:START} Elo · ${r?gTag(grade(r,i)):''}</p></div></div><p class="note">Pour changer d'art, demande à l'admin.</p></div>`; return; }
  if(box.dataset.mode==='form') return;
  box.dataset.mode = 'form';
  box.innerHTML = `<form class="frm" id="fReg">${picker()}<button class="btn">Rejoindre la ligue</button><p class="msg" aria-live="polite"></p></form>`;
}
function renderAdmin(){
  $('#admin').hidden = !S.owner; $('#navAdmin').hidden = !S.owner;
  $('#openLogin').textContent = S.owner ? 'Panel admin' : 'Accès admin';
  if(!S.owner) return;
  const pub = $('#pubBox'); pub.hidden = S.mode!=='static';
  if(S.mode==='static'){ const pending = hasDraft() && canon(localGet()) !== canon(S.json);
    $('#pubState').innerHTML = pending ? '⚠️ <b>Tu as des modifications non publiées.</b> Les visiteurs ne les voient pas encore.' : '✅ Ce que tu vois est identique au classement en ligne.'; }
  const opts = Object.entries(S.players).sort((a,b) => nm(a[1]).localeCompare(nm(b[1])));
  document.querySelectorAll('.psel').forEach(s => { const v = s.value; s.innerHTML = `<option value="">— Choisir —</option>` + opts.map(([id,p]) => `<option value="${esc(id)}">${esc(nm(p))}</option>`).join(''); if(S.players[v]) s.value = v; });
  const rs = $('#resSel'), rv = rs.value, up = upcoming();
  rs.innerHTML = up.length ? up.map(([id,m]) => `<option value="${esc(id)}">${esc(nm(S.players[m.a]))} (A) contre ${esc(nm(S.players[m.b]))} (B) · ${esc(fmtDate(m))}</option>`).join('') : `<option value="">Aucun combat à venir</option>`;
  if(S.matches[rv]?.status==='prevu') rs.value = rv;
  // Tableau d'édition groupée : on ne l'écrase pas si l'admin est en train de le modifier
  const bulk = $('#fBulk');
  if(!bulk.dataset.dirty){
    $('#bulkRows').innerHTML = ranked().map(r => `<tr data-id="${esc(r.id)}"><td>${esc(nm(r.p))}</td><td><input type="number" name="elo" step="1" value="${r.elo}"></td><td><input type="number" name="w" min="0" value="${r.w}"></td><td><input type="number" name="l" min="0" value="${r.l}"></td><td><input type="number" name="d" min="0" value="${r.d}"></td></tr>`).join('') || `<tr><td colspan="5" class="note">Aucun ninja.</td></tr>`;
  }
}
function labelCells(){ for(const c of document.querySelectorAll('.stack td:not([data-l])')){ let i = 0, p = c; while((p = p.previousElementSibling)) i += p.colSpan; c.dataset.l = c.closest('table').rows[0].cells[i]?.textContent || ''; } }
function render(){ const l = ranked(); renderPod(l); renderTable(l); renderMatches(); renderReg(); renderAdmin(); labelCells(); }
function status(s){ const el = $('#live'); el.dataset.s = s; el.querySelector('span').textContent = {wait:'Connexion…', live:'En direct', local:'Mode local (données dans ce navigateur)', static: S.owner ? 'Admin : brouillon (pense à publier)' : 'Classement officiel', off:'Hors ligne, nouvelle tentative…'}[s]; }

/* ---------- Événements ---------- */
document.addEventListener('change', e => {
  if(e.target.name==='art'){ const f = e.target.form; f.querySelector('.natf').hidden = e.target.value!=='ninjutsu'; }
  if(e.target.form?.id==='fEdit' && e.target.name==='pid'){ const f = e.target.form, r = rating(e.target.value); for(const k of ['elo','w','l','d']) f[k].value = e.target.value ? r[k] : ''; }
});
document.addEventListener('input', e => { if(e.target.closest('#fBulk')) $('#fBulk').dataset.dirty = '1'; });

const busy = new Set();
async function run(key, fn){ if(busy.has(key)) return; busy.add(key); try { await fn(); } finally { busy.delete(key); } }
const errMsg = x => typeof x==='string' ? x : x?.code==='permission-denied' ? 'Accès refusé par Firebase (vérifie les règles et ton email admin).' : 'Échec, réessaie dans un instant.';

document.addEventListener('submit', e => {
  e.preventDefault(); const f = e.target;
  if(f.id==='fLogin') run('login', async () => {
    const pw = f.pw.value;
    try {
      if(S.mode==='server') await api({action:'login', password:pw}); else await checkLocal(pw);
      pass = pw; try { sessionStorage.setItem('konoha-admin', pw); } catch {}
      S.owner = true; f.reset(); say(f,''); $('#dlg').close(); if(S.mode!=='server') setData(localGet()); if(S.mode==='static') status('static'); render(); location.hash = '#admin';
    } catch(x){ say(f, errMsg(x)); }
  });
  if(f.id==='fReg') run('reg', async () => {
    let d; try { d = readForm(f); } catch(m){ say(f,m); return; }
    try {
      let id;
      if(S.mode==='firebase'){ id = (await fb.fs.addDoc(fb.fs.collection(fb.db, 'players'), {...d, by:'self'})).id; }
      else if(S.mode==='local'){ const data = localGet(); id = uid(); data.players[id] = {...d, by:'self'}; localSet(data); setData(data); }
      else { id = (await api({action:'register', player:d})).id; }
      me = id; try { localStorage.setItem('konoha-me', id); } catch {}
      await load(); say(f, 'Bienvenue dans la ligue !', 1);
    } catch(x){ say(f, errMsg(x)); }
  });
  if(!S.owner) return;
  if(f.id==='fAdd') run('add', async () => {
    let d; try { d = readForm(f); } catch(m){ say(f,m); return; }
    try { await commit([{op:'add', col:'players', data:{...d, by:'admin'}}]); f.reset(); f.querySelector('.natf').hidden = true; say(f, `${d.prenom} a rejoint la ligue.`, 1); } catch(x){ say(f, errMsg(x)); }
  });
  if(f.id==='fMatch') run('match', async () => {
    const a = f.a.value, b = f.b.value;
    if(!a || !b || a===b){ say(f,'Choisis deux ninjas différents.'); return; }
    if(!f.date.value){ say(f,'Choisis une date.'); return; }
    try { await commit([{op:'add', col:'matches', data:{a, b, date:f.date.value, time:f.time.value||'', status:'prevu', createdAt:Date.now()}}]); say(f,'Combat programmé.',1); } catch(x){ say(f, errMsg(x)); }
  });
  if(f.id==='fRes') run('res', async () => {
    const id = f.mid.value; if(!id){ say(f,'Aucun combat sélectionné.'); return; }
    try { await setResult(id, f.w.value); say(f,'Résultat enregistré, classement mis à jour.',1); } catch(x){ say(f, errMsg(x)); }
  });
  if(f.id==='fEdit') run('edit', async () => {
    const id = f.pid.value; if(!id) return say(f,'Choisis un ninja.');
    const v = k => Math.max(0, Math.round(Number(f[k].value)||0)); const elo = Math.round(Number(f.elo.value));
    if(!Number.isFinite(elo)) return say(f,'Elo invalide.');
    try { await commit([{op:'set', col:'ratings', id, data:{elo, w:v('w'), l:v('l'), d:v('d')}}]); say(f,'Ninja mis à jour.',1); } catch(x){ say(f, errMsg(x)); }
  });
  if(f.id==='fBulk') run('bulk', async () => {
    const ops = [];
    for(const tr of f.querySelectorAll('tr[data-id]')){
      const g = n => Number(tr.querySelector(`[name=${n}]`).value);
      const elo = Math.round(g('elo')); if(!Number.isFinite(elo)) return say(f, 'Elo invalide pour ' + tr.cells[0].textContent);
      ops.push({op:'set', col:'ratings', id:tr.dataset.id, data:{elo, w:Math.max(0,g('w')|0), l:Math.max(0,g('l')|0), d:Math.max(0,g('d')|0)}});
    }
    try { delete f.dataset.dirty; await commit(ops); say(f,'Classement général enregistré.',1); } catch(x){ f.dataset.dirty='1'; say(f, errMsg(x)); }
  });
});

async function setResult(id, w){
  const m = S.matches[id]; if(!m || m.status!=='prevu') return;
  const A = rating(m.a), B = rating(m.b);
  const ea = 1/(1+10**((B.elo-A.elo)/400));
  const sa = w==='a' ? 1 : w==='b' ? 0 : .5;
  const da = Math.round(K*(sa-ea));
  await commit([
    {op:'set', col:'ratings', id:m.a, data:{elo:A.elo+da, w:A.w+(sa===1?1:0), l:A.l+(sa===0?1:0), d:A.d+(sa===.5?1:0)}},
    {op:'set', col:'ratings', id:m.b, data:{elo:B.elo-da, w:B.w+(sa===0?1:0), l:B.l+(sa===1?1:0), d:B.d+(sa===.5?1:0)}},
    {op:'update', col:'matches', id, data:{status:'joue', winner:w, da, db:-da, eloA:A.elo, eloB:B.elo, playedAt:Date.now()}}
  ]);
}

const armed = new Map();
function arm(btn, key, label){ if(armed.get(key)){ armed.delete(key); return true; } armed.set(key,1); const t = btn.textContent; btn.textContent = label; setTimeout(() => { armed.delete(key); if(btn.isConnected) btn.textContent = t; }, 3500); return false; }

document.addEventListener('click', e => {
  if(e.target.id==='openLogin'){ e.preventDefault(); if(S.owner){ location.hash = '#admin'; return; }
    if(S.mode==='firebase'){ fb.au.signInWithPopup(fb.auth, new fb.au.GoogleAuthProvider()).catch(x => { if(x?.code!=='auth/popup-closed-by-user') alert('Connexion impossible : ' + (x?.code || x)); }); return; }
    $('#dlg').showModal(); return; }
  if(e.target.id==='closeLogin'){ $('#dlg').close(); return; }
  if(e.target.id==='logout' && S.mode==='firebase'){ fb.au.signOut(fb.auth); location.hash = '#podium'; return; }
  if(e.target.id==='logout'){ pass = ''; try { sessionStorage.removeItem('konoha-admin'); } catch {} S.owner = false; if(S.mode==='static'){ setData(S.json); status('static'); } else render(); location.hash = '#podium'; return; }
  const b = e.target.closest('[data-act]'); if(!b || !S.owner) return;
  const id = b.dataset.id, act = b.dataset.act;
  if(act==='export'){ const blob = new Blob([JSON.stringify(localGet(), null, 2)], {type:'application/json'}); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'data.json'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); return; }
  if(act==='discard' && arm(b, 'discard', 'Sûr ? Tes modifs non publiées seront perdues')){ try { localStorage.removeItem(LOCAL_KEY); } catch {} delete $('#fBulk').dataset.dirty; setData(S.json); return; }
  if(act==='res') run('m'+id, () => setResult(id, b.dataset.w).catch(x => alertMsg(x)));
  if(act==='cancel' && arm(b, 'c'+id, 'Confirmer ?')) run('m'+id, () => commit([{op:'delete', col:'matches', id}]).catch(alertMsg));
  if(act==='undo' && arm(b, 'u'+id, "Confirmer l'annulation ?")) run('m'+id, async () => {
    const m = S.matches[id]; if(!m || m.status!=='joue') return;
    const A = rating(m.a), B = rating(m.b), w = m.winner;
    await commit([
      {op:'set', col:'ratings', id:m.a, data:{elo:m.eloA ?? A.elo-(m.da|0), w:Math.max(0,A.w-(w==='a'?1:0)), l:Math.max(0,A.l-(w==='b'?1:0)), d:Math.max(0,A.d-(w==='nul'?1:0))}},
      {op:'set', col:'ratings', id:m.b, data:{elo:m.eloB ?? B.elo-(m.db|0), w:Math.max(0,B.w-(w==='b'?1:0)), l:Math.max(0,B.l-(w==='a'?1:0)), d:Math.max(0,B.d-(w==='nul'?1:0))}},
      {op:'update', col:'matches', id, data:{status:'prevu', winner:null, da:null, db:null, playedAt:null}}
    ]).catch(alertMsg);
  });
  if(act==='del'){ const f = b.form, pid = f.pid.value; if(!pid) return say(f,'Choisis un ninja.');
    if(arm(b, 'd'+pid, 'Confirmer le retrait ?')) run('d'+pid, async () => { try { await commit([{op:'delete', col:'players', id:pid}, {op:'delete', col:'ratings', id:pid}]); say(f,'Ninja retiré.',1); } catch(x){ say(f, errMsg(x)); } }); }
  if(act==='reset'){ const f = b.form;
    if(arm(b, 'reset', 'Sûr ? Tous les Elo à 1000 et combats effacés')) run('reset', async () => {
      const ops = [...Object.keys(S.ratings).map(id => ({op:'delete', col:'ratings', id})), ...Object.keys(S.matches).map(id => ({op:'delete', col:'matches', id}))];
      try { delete f.dataset.dirty; await commit(ops); S.prev = {}; say(f,'Nouvelle saison lancée !',1); } catch(x){ say(f, errMsg(x)); }
    }); }
});
function alertMsg(x){ status('off'); console.error(x); setTimeout(() => status(S.mode==='server'?'live':S.mode), 3000); }

/* ---------- Démarrage ---------- */
$('#fAdd .slot').innerHTML = picker();
render(); status('wait');
(async () => {
  if(FIREBASE_CONFIG){
    try { await startFirebase(); } catch(e){ console.error(e); status('off'); }
    return;
  }
  try { await load(); status('live'); }
  catch {
    try { S.mode = 'static'; await load(); status('static'); }
    catch { S.mode = 'local'; await load(); status('local'); }
  }
  // Vérifie le mot de passe mémorisé pour cette session
  if(pass){ try { if(S.mode==='server') await api({action:'login', password:pass}); else await checkLocal(pass); S.owner = true; if(S.mode!=='server') setData(localGet()); if(S.mode==='static') status('static'); } catch { pass = ''; try { sessionStorage.removeItem('konoha-admin'); } catch {} } render(); }
  if(location.hash==='#admin' && !S.owner) $('#dlg').showModal();
  if(S.mode!=='local') setInterval(() => { if(document.hidden) return; load().then(() => status(S.mode==='static'?'static':'live')).catch(() => status('off')); }, REFRESH_MS);
})();
})();
