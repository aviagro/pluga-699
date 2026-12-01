
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, onAuthStateChanged, signOut, signInWithEmailAndPassword, createUserWithEmailAndPassword, sendEmailVerification, sendPasswordResetEmail } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc, onSnapshot, writeBatch, getDoc, getDocFromServer, getDocs, query, where, orderBy, limit, setDoc, deleteDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

/* phone search results sit under the whole header */
["focusin","input"].forEach(ev=>document.addEventListener(ev,e=>{ if(e.target&&e.target.id==="q"){ const hd=document.querySelector("header.top"); if(hd) document.documentElement.style.setProperty("--hdrb",Math.round(hd.getBoundingClientRect().bottom)+"px"); } }));
/* ============ utilities ============ */
const $ = s => document.querySelector(s);
const h = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uid = p => (p||"x") + Math.random().toString(36).slice(2,9) + Date.now().toString(36).slice(-3);
const pad2 = n => String(n).padStart(2,"0");
const dayKey = (d=new Date()) => `${d.getFullYear()}-${pad2(d.getMonth()+1)}-${pad2(d.getDate())}`;
function bdayInfo(x){ if(!x.bday) return null; const [y,m,d]=x.bday.split("-").map(Number); if(!m||!d) return null;
  const t=new Date(); t.setHours(0,0,0,0); let n=new Date(t.getFullYear(),m-1,d); if(n<t) n=new Date(t.getFullYear()+1,m-1,d);
  return {days:Math.round((n-t)/864e5), age:y?n.getFullYear()-y:null, date:n}; }
const fmtDay = k => { if(!k) return "—"; const [y,m,d]=k.split("-"); return `${d}.${m}.${y.slice(2)}`; };
const dayDiff = (a,b) => { const [y1,m1,d1]=a.split("-").map(Number), [y2,m2,d2]=b.split("-").map(Number); return Math.round((Date.UTC(y2,m2-1,d2)-Date.UTC(y1,m1-1,d1))/864e5); };
const callupN = day => S.company.callup ? dayDiff(S.company.callup, day)+1 : null;
const callupTxt = day => { const n=callupN(day); return n===null ? "" : n>=1 ? `יום ${n} לצו` : "לפני פתיחת הצו"; };
const fullDay = k => { const [y,m,d]=k.split("-").map(Number); return new Date(y,m-1,d).toLocaleDateString("he-IL",{weekday:"long"})+" "+fmtDay(k); };
const fmtTime = iso => { const d=new Date(iso); return `${pad2(d.getDate())}.${pad2(d.getMonth()+1)}.${String(d.getFullYear()).slice(2)} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };
const addDays = (k,n) => { const [y,m,d]=k.split("-").map(Number); return dayKey(new Date(y,m-1,d+n)); };
const fnv = s => { let x=0x811c9dc5; for(let i=0;i<s.length;i++){x^=s.charCodeAt(i); x=Math.imul(x,16777619);} return (x>>>0).toString(16).toUpperCase().padStart(8,"0"); };
const norm = v => String(v).toLowerCase().replace(/[-\s]/g,"");
const ICON = {
  check:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5 10 17.5 19 7"/></svg>',
  back:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m9 6 6 6-6 6"/></svg>',
  home:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',
  pen:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/></svg>',
  box:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 7l9-4 9 4-9 4z"/><path d="M3 7v10l9 4 9-4V7"/><path d="M12 11v10"/></svg>',
  list:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>',
  dep:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9"/><path d="M10 13h4"/></svg>',
  credit:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/></svg>',
  chart:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
};

/* ============ shared storage: Firebase (Firestore + Google sign-in), offline-first ============ */
const FB_CFG = {
  apiKey: "AIzaSyDtuVy2cnZUBzuUzM4xlhI7E-fZ-l0zzHg",
  authDomain: "pluga-2c049.firebaseapp.com",
  projectId: "pluga-2c049",
  storageBucket: "pluga-2c049.firebasestorage.app",
  messagingSenderId: "790552413549",
  appId: "1:790552413549:web:5101d843ef72fab86f8664"
};
const fbApp = initializeApp(FB_CFG);
/* App Check: only this site can talk to the database. Paste the reCAPTCHA v3 site key from the Firebase console here to turn it on. */
const APP_CHECK_KEY = "";
if(APP_CHECK_KEY){ try{ const ac=await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-app-check.js"); ac.initializeAppCheck(fbApp,{provider:new ac.ReCaptchaV3Provider(APP_CHECK_KEY), isTokenAutoRefreshEnabled:true}); }catch(e){ console.error("app check",e); } }
const auth = getAuth(fbApp);
const fdb = initializeFirestore(fbApp, { ignoreUndefinedProperties: true, localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
const Store = { ok:true, db:true };
let AUD = null; let S = null; let saveT = 0; let ME = null; let USERS = []; let CID = null; let COMPANIES = [];
const B = p => "companies/"+CID+"/"+p;
const synced = new Map();            // path -> JSON last written/received
const COLS = { soldiers:()=>S.soldiers, assets:()=>S.assets, docs:()=>S.docs, vehicles:()=>S.vehicles, r1:()=>S.r1.log };
const ROLE_COLS = { admin:["soldiers","assets","docs","vehicles","r1"], clerk:["soldiers","r1"], sgt:["soldiers","assets","docs"], viewer:["soldiers","assets","vehicles","r1"] };
const metaObj = () => ({ company:S.company, phase:S.phase, teams:S.teams, template:S.template, r1statuses:S.r1.statuses, sample:!!S.sample, shares:S.shares||[], drive:S.drive||{} });
function entities(){
  const out=[]; if(ME.role==="admin") out.push(["meta/config", metaObj()]);
  ROLE_COLS[ME.role].forEach(c=>COLS[c]().forEach(o=>out.push([c+"/"+o.id,o])));
  return out;
}
const FLUSH_N=10; // the rules look up each write's log entry, and Firestore allows 20 lookups per batch
function save(){ clearTimeout(saveT); saveT = setTimeout(flush, 250); }
/* every database write carries a unique operation id (_aud) and is logged in companies/{cid}/audit in the same batch */
const audId=()=>{ const d=new Date(); const p=n=>String(n).padStart(2,"0"); return `OP-${d.getFullYear()}${p(d.getMonth()+1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}-${[...crypto.getRandomValues(new Uint8Array(6))].map(x=>"ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[x%32]).join("")}`; };
const strip=o=>{ if(!o||typeof o!=="object") return o; const c={...o}; delete c._aud; delete c._by; delete c._at; return c; };
function audDiff(oldJ,newO){
  const a=strip(oldJ?JSON.parse(oldJ):{}), b=strip(newO||{}); const keys=[...new Set([...Object.keys(a),...Object.keys(b)])].filter(k=>JSON.stringify(a[k])!==JSON.stringify(b[k]));
  return keys.map(k=>{ const x=JSON.stringify(a[k]??null), y=JSON.stringify(b[k]??null); return (x.length<=60&&y.length<=60)?`${k}: ${x} → ${y}`:k; }).join(" · ").slice(0,900);
}
const audLabel=(p,o)=>{ o=o||{}; return String(o.name||o.serial||o.plate||(o.soldier&&o.date?(S.soldiers.find(x=>x.id===o.soldier)?.name||"")+" "+o.date:"")||(o.kind&&o.soldier?.name?o.kind+" "+o.soldier.name:"")||p.split("/").pop()).slice(0,120); };
function audEntry(op,path,oldJ,newO){ return {id:audId(),at:new Date().toISOString(),ts:serverTimestamp(),by:ME.email,name:ME.uname||ME.name||"",role:ME.role||"",op,path,col:path.split("/")[0],label:audLabel(path,newO||(oldJ?JSON.parse(oldJ):null)),diff:op==="del"?"נמחק":audDiff(oldJ,newO),cid:CID}; }
function flush(){
  if(!S||!ME||ME.role==="viewer") return;
  const ops=[]; const seen=new Set();
  for(const [p,o] of entities()){ seen.add(p); const j=JSON.stringify(o); const old=synced.get(p); if(old!==j){
      const e=audEntry(old===undefined?"create":"update",p,old,o); const stampF={_aud:e.id,_by:ME.email,_at:e.at};
      let v; if(p==="meta/config"){ v={...JSON.parse(j),...stampF}; synced.set(p,j); } else { Object.assign(o,stampF); const j2=JSON.stringify(o); synced.set(p,j2); v=JSON.parse(j2); }
      ops.push(["set",p,v,e]); } }
  // signed documents and דוח 1 entries are never deleted (the rules refuse it), so a restore doesn't try
  for(const p of [...synced.keys()]) if(!seen.has(p) && p!=="meta/config" && !p.startsWith("share:") && (ME.owner || !/^(docs|r1)\//.test(p))){ const old=synced.get(p); synced.delete(p); ops.push(["del",p,null,audEntry("del",p,old,null)]); }
  for(let i=0;i<ops.length;i+=FLUSH_N){
    const b=writeBatch(fdb);
    ops.slice(i,i+FLUSH_N).forEach(([k,p,v,e])=>{ const r=doc(fdb,B(p)); k==="set"?b.set(r,v):b.delete(r); b.set(doc(fdb,B("audit/"+e.id)),e); });
    b.commit().catch(e=>{ console.error(e); toast(e.code==="permission-denied"?"השינוי לא נשמר: אין לך הרשאה לפעולה הזו":"השינוי לא נשמר. בדקו חיבור ונסו שוב",0); });
  }
  updNet(); pushShares(); driveSync(false);
}
/* ----- view-only report links: a snapshot doc per link, refreshed whenever the data changes ----- */
const canShare = k => ME && (ME.role==="admin" || (ME.role==="clerk" && k==="r1"));

/* ---- Google Drive: signed PDFs into the company folder ---- */
const GCID="790552413549-o1ht2ephfdc43lt8on3h5dcsp697v5g8.apps.googleusercontent.com";
let gTok=null, gExp=0, gisP=null, driveBusy=false;
function loadGis(){ return gisP || (gisP=new Promise((res,rej)=>{ const sc=document.createElement("script"); sc.src="https://accounts.google.com/gsi/client"; sc.async=true; sc.onload=res; sc.onerror=()=>{ gisP=null; rej(new Error("gis")); }; document.head.appendChild(sc); })); }
function driveFolderId(u){ u=String(u||"").trim(); const m=u.match(/\/folders\/([\w-]{10,})/)||u.match(/[?&]id=([\w-]{10,})/)||u.match(/^([\w-]{20,})$/); return m?m[1]:null; }
const drivePending = () => (S.drive?.id && ME?.role==="admin") ? S.docs.filter(d=>!(S.drive.done||{})[d.id]) : [];
function driveToken(interactive){
  if(gTok && Date.now()<gExp-60000) return Promise.resolve(gTok);
  if(!interactive || !window.google?.accounts?.oauth2) return Promise.resolve(null);
  return new Promise((res,rej)=>{ const c=google.accounts.oauth2.initTokenClient({client_id:GCID, scope:"https://www.googleapis.com/auth/drive", login_hint:ME?.email||"",
    callback:r=>{ if(r.error){ rej(r); return; } gTok=r.access_token; gExp=Date.now()+(+r.expires_in||3600)*1000; res(gTok); }, error_callback:e=>rej(e) }); c.requestAccessToken({prompt:""}); });
}
async function gapi(url,opt={}){ const r=await fetch(url,{...opt,headers:{...(opt.headers||{}),Authorization:"Bearer "+gTok}}); if(!r.ok){ const e=new Error("drive "+r.status); e.status=r.status; throw e; } return r.json(); }
async function driveCheck(id){ return gapi(`https://www.googleapis.com/drive/v3/files/${id}?fields=id,name,mimeType,capabilities(canAddChildren)&supportsAllDrives=true`); }
async function driveUpload(d){
  const blob=await pdfFor([d]); const fd=new FormData();
  fd.append("metadata",new Blob([JSON.stringify({name:docFileName(d),parents:[S.drive.id],mimeType:"application/pdf",description:`${S.company.name} · מזהה ${d.hash}`})],{type:"application/json"}));
  fd.append("file",blob,docFileName(d));
  const j=await gapi("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id",{method:"POST",body:fd}); return j.id;
}
async function driveSync(interactive){
  if(driveBusy || !S?.drive?.id || ME?.role!=="admin" || S.sample) return;
  const list=drivePending(); if(!list.length) return;
  let tok=null; try{ tok=await driveToken(interactive); }catch(e){ if(interactive) toast("החיבור לדרייב בוטל"); return; }
  if(!tok) return;
  driveBusy=true; let ok=0;
  try{ for(const d of list.slice().reverse()){ try{ const fid=await driveUpload(d); S.drive.done={...(S.drive.done||{}),[d.id]:fid}; ok++; save(); }
      catch(e){ console.error(e); if(e.status===401){ gTok=null; } if(interactive) toast(e.status===404||e.status===403?"אין גישה לתיקייה. בדקו שהקישור נכון ושיש לחשבון שלכם הרשאת עריכה":"חלק מהמסמכים לא עלו. ננסה שוב בהמשך",5000); break; } } }
  finally{ driveBusy=false; }
  if(ok){ toast(`${ok} מסמכים נשמרו בדרייב`); if(started) render(); }
}
function shareUrl(t){ return location.origin+location.pathname+"?share="+t; }
const SHARE_DAYS=30;
const shareExp = sh => new Date(sh.exp || 0);
const shareAlive = sh => shareExp(sh).getTime() > Date.now();
const newExp = () => new Date(Date.now()+SHARE_DAYS*864e5).toISOString();
async function pushShares(force){
  if(!S||!ME||!started) return;
  // links made before expiry existed get the full period from now
  if(ME.role==="admin" && (S.shares||[]).some(sh=>!sh.exp)){ S.shares=S.shares.map(sh=>sh.exp?sh:{...sh,exp:newExp()}); save(); }
  for(const sh of (S.shares||[])){
    if(!canShare(sh.kind) || !shareAlive(sh)) continue;
    const d=reportData(sh.kind); const body={cid:CID,kind:sh.kind,title:repTitle(sh.kind),company:S.company.name,logo:S.company.logo||"",head:d.head,rowsJ:JSON.stringify(d.rows)};
    body.exp=sh.exp; const j=JSON.stringify(body), key="share:"+sh.token; if(!force && synced.get(key)===j) continue; synced.set(key,j);
    try{ await setDoc(doc(fdb,"shares",sh.token),{...body,exp:new Date(sh.exp),updated:new Date().toISOString()}); }catch(e){ console.error(e); synced.delete(key); lastShareErr=(e&&(e.code||e.message))||"error"; }
  }
}
let lastShareErr=null;
async function shareLive(t){ try{ const x=await getDocFromServer(doc(fdb,"shares",t)); return x.exists(); }catch(e){ console.error(e); return false; } }
let snapT=0, started=false; const scheduleRender=()=>{ clearTimeout(snapT); snapT=setTimeout(()=>{ if(S&&started) render(); },120); };
function blankState(){ return {v:2,company:{name:"הפלוגה",greet:"מ״פ"},phase:"draft",teams:[],template:[],soldiers:[],assets:[],docs:[],vehicles:[],r1:{statuses:[],log:[]},role:ME.role,sample:false,shares:[]}; }
function subscribe(){
  return new Promise(resolve=>{
    S = blankState(); const need=new Set(["meta",...ROLE_COLS[ME.role]]); let metaExists=false;
    const done=k=>{ if(need.delete(k) && !need.size) resolve(metaExists); };
    onSnapshot(doc(fdb,B("meta/config")), snap=>{
      if(snap.exists()){ metaExists=true; const m=snap.data(); S.company=m.company; S.phase=m.phase; S.teams=m.teams||[]; S.template=m.template||[]; S.r1.statuses=m.r1statuses||[]; S.sample=!!m.sample; S.shares=m.shares||[]; S.drive=m.drive||{}; synced.set("meta/config", JSON.stringify(metaObj())); }
      done("meta"); if(!snap.metadata.hasPendingWrites) scheduleRender();
    }, e=>{ console.error(e); done("meta"); });
    ROLE_COLS[ME.role].forEach(c=>{
      onSnapshot(collection(fdb,B(c)), snap=>{
        const arr=COLS[c]();
        snap.docChanges().forEach(ch=>{
          const p=c+"/"+ch.doc.id; const i=arr.findIndex(x=>x.id===ch.doc.id);
          if(ch.type==="removed"){ if(i>=0) arr.splice(i,1); synced.delete(p); return; }
          const o={...ch.doc.data(), id:ch.doc.id}; if(i>=0) arr[i]=o; else arr.push(o); synced.set(p, JSON.stringify(o));
        });
        if(c==="docs") arr.sort((a,b)=>b.at.localeCompare(a.at));
        done(c); if(!snap.metadata.hasPendingWrites) scheduleRender();
      }, e=>{ console.error(e); done(c); });
    });
  });
}
function watchUsers(){ onSnapshot(collection(fdb,B("members")), s=>{ USERS=s.docs.map(d=>({email:d.id,...d.data()})).sort((a,b)=>a.email.localeCompare(b.email)); if(cur().v==="settings") render(); }, ()=>{}); }
/* ----- companies: who can enter which company ----- */
async function myCompanies(user){
  const email=user.email.toLowerCase(); const out=new Map(); let owner=false;
  try{ const q=await getDocs(query(collection(fdb,"members"),where("email","==",email))); q.forEach(d=>{ const m=d.data(); out.set(m.cid,{cid:m.cid,name:m.company||"פלוגה",role:m.role,title:m.title||"",uname:m.name||"",team:m.team||""}); }); }catch(e){ console.error(e); }
  try{ const all=await getDocs(collection(fdb,"companies")); owner=true; all.forEach(d=>{ const c=out.get(d.id); if(c){ c.name=d.data().name||c.name; c.role="admin"; } else out.set(d.id,{cid:d.id,name:d.data().name||"פלוגה",role:"admin"}); }); }catch(e){}
  if(!owner) for(const c of out.values()){ try{ const d=await getDoc(doc(fdb,"companies",c.cid)); if(d.exists()) c.name=d.data().name||c.name; }catch(e){} }
  return {list:[...out.values()].sort((a,b)=>a.name.localeCompare(b.name,"he")), owner};
}
async function commitOps(ops){ for(let i=0;i<ops.length;i+=100){ const b=writeBatch(fdb); ops.slice(i,i+100).forEach(([p,v])=>b.set(doc(fdb,p),v)); await b.commit(); }
  if(CID&&ME) try{ const b=writeBatch(fdb); ops.slice(0,100).forEach(([p,v])=>{ const e=audEntry("set",p,null,v); e.path=p; e.diff=audDiff(null,v); b.set(doc(fdb,B("audit/"+e.id)),e); }); await b.commit(); }catch(e){ console.error(e); } }
function memberOps(cid,email,role,company,title="",uname,team){ const now=new Date().toISOString(); const U=USERS.find(u=>u.email===email); if(uname===undefined) uname=U?.name||""; if(team===undefined) team=U?.team||""; return [[`companies/${cid}/members/${email}`,{role,title,name:uname,team,added:now,by:ME?.email||""}],[`members/${cid}__${email}`,{cid,email,role,title,name:uname,team,company,added:now}]]; }
// data from the single-company version (before companies existed) moves into its own company once
async function migrateLegacy(user){
  const m=await getDoc(doc(fdb,"meta/config")); if(!m.exists()) return null;
  const cid="t699", meta=m.data(), name=meta.company?.name||"הפלוגה", email=user.email.toLowerCase();
  meta.company={...meta.company, logo:meta.company?.logo||"builtin"};
  const ops=[[`companies/${cid}`,{name,created:new Date().toISOString(),by:email}],[`companies/${cid}/meta/config`,meta]];
  for(const c of ["soldiers","assets","docs","vehicles","r1"]) (await getDocs(collection(fdb,c))).forEach(d=>ops.push([`companies/${cid}/${c}/${d.id}`,d.data()]));
  const seen=new Set();
  (await getDocs(collection(fdb,"users"))).forEach(d=>{ seen.add(d.id); ops.push(...memberOps(cid,d.id,d.data().role||"viewer",name)); });
  if(!seen.has(email)) ops.push(...memberOps(cid,email,"admin",name));
  await commitOps(ops); return cid;
}
async function createCompany(name,adminEmail){
  const cid="c"+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
  await commitOps([[`companies/${cid}`,{name,created:new Date().toISOString(),by:ME.email}], ...memberOps(cid,adminEmail,"admin",name)]);
  return cid;
}
function updNet(){ const el=$("#net"); if(!el) return; el.hidden=navigator.onLine; }
window.addEventListener("online",updNet); window.addEventListener("offline",updNet);
function gate(html){ $("#tabs").hidden=true; $("#searchWrap").hidden=true; $("#gear").hidden=true; $("#roleBar").innerHTML=""; $("#view").innerHTML=`<section class="card" style="max-width:460px;margin:40px auto;text-align:center;align-items:center">${html}</section>`; }
async function login(){
  const p=new GoogleAuthProvider(); p.setCustomParameters({prompt:"select_account"});
  try{ await signInWithPopup(auth,p); }
  catch(e){ if(e.code==="auth/popup-blocked"||e.code==="auth/operation-not-supported-in-this-environment") await signInWithRedirect(auth,p); else if(e.code!=="auth/popup-closed-by-user"&&e.code!=="auth/cancelled-popup-request") toast("הכניסה לא הצליחה. אם פתחתם מתוך וואטסאפ, פתחו את הקישור בכרום או בספארי"); }
}

/* ============ sample data (fake names) ============ */
function scribble(seed){
  const c=document.createElement("canvas"); c.width=360; c.height=120; const x=c.getContext("2d");
  let r=seed*9301+49297; const rnd=()=>((r=(r*9301+49297)%233280)/233280);
  x.strokeStyle="#16233a"; x.lineWidth=3; x.lineCap="round"; x.lineJoin="round"; x.beginPath();
  let px=40+rnd()*30; x.moveTo(px,70);
  for(let i=0;i<16;i++){ const nx=px+12+rnd()*16, ny=40+rnd()*50; x.quadraticCurveTo(px+(nx-px)/2, ny-30+rnd()*60, nx, ny); px=nx; }
  x.stroke(); x.beginPath(); x.moveTo(50,95); x.quadraticCurveTo(160,85+rnd()*10,px,92); x.stroke();
  return c.toDataURL("image/png");
}
function seed(){
  const first=["איתי","נועם","יואב","עומר","אורי","דניאל","אלון","רועי","עידו","תומר","גיל","אסף","ניר","שחר","אביב","יונתן","מתן","אריאל","ליאור","עמית","בן","טל","יובל","אייל","דור","אופיר","רז","אלעד","שגיא","עדי","יהונתן","אור","הראל","נדב","אלי","אסי","ברק","חן","זיו","קובי","שי","מור"];
  const last=["כהן","לוי","מזרחי","פרץ","ביטון","אברהם","פרידמן","דהן","אזולאי","שפירא","גולן","ברק","רוזן","קפלן","אלמוג","שרון","נחום","טל","בן דוד","אשכנזי","הלוי","יוסף","עמר","חדד","ששון","סלע","גבאי","ארד","זילבר","מור","וקנין","אוחיון","שלום","רגב","קורן","לנדאו","בר","דגן","עזרא","נוי","מלכה","פז"];
  const teams=[1,2,3,4,5,6].map((n,i)=>({id:"t"+n,name:"צוות "+"אבגדהו"[i]+"׳",color:n}));
  const template=[
    {id:"tp1",name:"נשק אישי",qty:1,kind:"weapon"},
    {id:"tp2",name:"כוונת",qty:1,kind:"zalam"},
    {id:"tp3",name:"מחסניות",qty:7},
    {id:"tp4",name:"קסדה",qty:1},
    {id:"tp5",name:"וסט קרמי",qty:1},
    {id:"tp6",name:"שק שינה",qty:1},
    {id:"tp7",name:"מימיות",qty:2},
    {id:"tp8",name:"פנס ראש",qty:1},
    {id:"tp9",name:"ערכת עזרה ראשונה אישית",qty:1},
  ];
  const roles=["לוחם","לוחם","לוחם","מטוליסט","קשר","חובש","לוחם","סמל"];
  const qualsAll=["חובש","נהג האמר","קלע","מטוליסט","קשר","מפעיל רחפן"];
  const soldiers=[], assets=[], docs=[];
  let k=0, wSerial=7120430, oSerial=30410;
  const mkAsset=(cat,type,serial,holder)=>{ const a={id:uid("a"),cat,type,serial:String(serial),holder,status:"ok",note:"",history:[]}; assets.push(a); return a; };
  const today=dayKey(), y1=addDays(today,-1), y2=addDays(today,-2);
  teams.forEach((t,ti)=>{
    for(let j=0;j<7;j++){
      const nm=first[k]+" "+last[(k*7)%last.length];
      const s={id:uid("s"),name:nm,pn:String(8100000+(k*7919)%899999),team:t.id,role:j===0?"מפקד צוות":roles[(k+j)%roles.length],phone:"05"+(2+k%4)+"-"+String(1000000+(k*37129)%8999999).slice(0,7),arrived:(j<6||ti<2)?y1:"",quals:[],items:[]};
      { const bt=new Date(); bt.setDate(bt.getDate()+((k*11)%40)-2); s.bday=`${1985+(k*3)%17}-${String(bt.getMonth()+1).padStart(2,"0")}-${String(bt.getDate()).padStart(2,"0")}`; }
      if(j===2) s.quals.push(qualsAll[ti%qualsAll.length]); if(j===4) s.quals.push("נגביסט"); if(j===5) s.quals.push("מאגיסט");
      template.forEach(tp=>{
        const it={id:uid("i"),name:tp.name,qty:tp.qty,tpl:tp.id,assetId:null,checked:false,signedDoc:null};
        if(tp.kind==="weapon"){ const type=j===4?"נגב":j===5?"מאג":"M4"; it.name=type==="M4"?"נשק אישי":type; it.assetId=mkAsset("weapon",type,wSerial+=17,s.id).id; }
        if(tp.kind==="zalam"){ it.assetId=mkAsset("zalam","כוונת מפרו","MP-"+(oSerial+=3),s.id).id; }
        s.items.push(it);
      });
      if(j===0) s.items.push({id:uid("i"),name:"משקפת",qty:1,assetId:mkAsset("zalam","משקפת","BN-"+(5200+k),s.id).id,checked:false,signedDoc:null});
      if(j===3) s.items.push({id:uid("i"),name:"מכשיר קשר",qty:1,assetId:mkAsset("zalam","מכשיר קשר","RC-"+(88100+k*3),s.id).id,checked:false,signedDoc:null});
      soldiers.push(s); k++;
    }
  });
  for(let i=0;i<6;i++) mkAsset("weapon","M4",wSerial+=17,null);
  mkAsset("weapon","נגב",wSerial+=17,null); mkAsset("weapon","מאג",wSerial+=17,null);
  for(let i=0;i<5;i++) mkAsset("zalam","כוונת מפרו","MP-"+(oSerial+=3),null);
  for(let i=0;i<4;i++) mkAsset("zalam","אמר״ל","NV-"+(4410+i*7),null);
  mkAsset("zalam","משקפת","BN-5290",null);
  S={v:2,company:{name:"פלוגה ב׳",greet:"מ״פ"},phase:"draft",teams,template,soldiers,assets,docs,
    r1:{statuses:[{id:"home",name:"בבית",color:"info"},{id:"army",name:"בצבא",color:"ok"},{id:"base",name:"בבסיס",color:"ok2"},{id:"abroad",name:"בחו״ל",color:"warn"},{id:"noshow",name:"לא התייצב",color:"bad"}],log:[]},
    vehicles:[{id:uid("v"),type:"האמר",plate:"812-344",status:"ok",driver:"",note:""},{id:uid("v"),type:"האמר",plate:"812-371",status:"faulty",driver:"",note:"נורית מנוע דולקת"},{id:uid("v"),type:"סופה",plate:"771-020",status:"ok",driver:"",note:""},{id:uid("v"),type:"משאית",plate:"640-118",status:"repair",driver:"",note:"במוסך החטיבתי"}],
    role:"admin",sample:true};
  const at=(hh,mm)=>{ const [y,m,d]=y1.split("-").map(Number); return new Date(y,m-1,d,hh,mm).toISOString(); };
  soldiers.forEach((s,i)=>{
    const ti=Math.floor(i/7), j=i%7;
    if((ti===0 && j<6) || (ti===1 && j<3)){ s.items.forEach(it=>it.checked=true); makeSignDoc(s, scribble(i+3), at(8+Math.floor(i/3), (i*7)%60)); }
    else if(ti===0 || (ti===1 && j<5) || (ti===2 && j<2)){ s.items.forEach((it,n)=>it.checked = n!==4 && n!==6); }
  });
  soldiers[0].items.push({id:uid("i"),name:"פנס נשק",qty:1,assetId:null,checked:true,signedDoc:null});
  const z=assets.filter(a=>a.cat==="zalam");
  setStatus(z[3],"faulty","לא נדלקת",true); setStatus(z[8],"repair","נשלחה לסדנת אופטיקה",true); setStatus(assets.find(a=>a.type==="אמר״ל"),"faulty","כתם בעדשה",true);
  setStatus(assets.find(a=>a.cat==="weapon"&&!a.holder),"faulty","מעצור חוזר",true);
  soldiers.forEach((s,i)=>{
    const a=i%9===0?"home":i%13===5?"noshow":"base";
    S.r1.log.push({id:uid("r"),date:y2,soldier:s.id,status:i%4===0?"home":"army",note:"",at:new Date(Date.now()-2*864e5).toISOString(),by:"שלישות"});
    S.r1.log.push({id:uid("r"),date:y1,soldier:s.id,status:a,note:a==="noshow"?"לא עונה לטלפון":"",at:new Date(Date.now()-864e5).toISOString(),by:"שלישות"});
    if(i<24) S.r1.log.push({id:uid("r"),date:today,soldier:s.id,status:i%11===3?"abroad":"base",note:"",at:new Date().toISOString(),by:"שלישות"});
  });
}

/* ============ domain helpers ============ */
const team = id => S.teams.find(t=>t.id===id) || {name:"ללא צוות",color:0};
const sol = id => S.soldiers.find(s=>s.id===id);
const asset = id => S.assets.find(a=>a.id===id);
const ASTAT = {ok:["תקין","p-ok"],faulty:["תקול","p-bad"],repair:["בתיקון","p-bad"]};
const CAT = {weapon:"נשק",zalam:"צל״ם"};
function sStatus(s){
  const items=s.items; if(!items.length) return {k:"none",t:"אין רשימה",c:""};
  const unchecked=items.filter(i=>!i.checked).length, unsigned=items.filter(i=>i.checked&&!i.signedDoc).length, touched=items.some(i=>i.checked||i.signedDoc);
  if(!touched) return {k:"none",t:"טרם התחיל",c:""};
  if(unchecked) return {k:"missing",t:`חסרים ${unchecked} פריטים`,c:"p-bad"};
  if(unsigned) return {k:"sig",t:"חסרה חתימה",c:"p-warn"};
  return {k:"done",t:"הושלם",c:"p-ok p-fill"};
}
function holderItem(a){ const s=sol(a.holder); return s ? s.items.find(i=>i.assetId===a.id) : null; }
function assetLine(a){ const s=sol(a.holder); const it=holderItem(a);
  return s ? `${h(s.name)} · ${h(team(s.team).name)}${it&&!it.signedDoc?' · <span style="color:var(--warn)">טרם חתם</span>':''}${it?.dep?' · <b>מופקד ברס״פיה</b>':''}` : "במחסן הפלוגה"; }
function setStatus(a,st,note,silent){ a.status=st; if(note!==undefined) a.note=note; a.history.unshift({by:actor(),at:new Date().toISOString(),kind:"status",status:st,note:note||""}); if(!silent) save(); }
function snapshotSoldier(s){ return {id:s.id,name:s.name,pn:s.pn,team:team(s.team).name,role:s.role}; }
function itemSnap(it,isNew){ const a=asset(it.assetId); return {name:it.name,qty:it.qty,type:a?a.type:"",cat:a?a.cat:"",serial:a?a.serial:"",isNew:!!isNew}; }
function makeSignDoc(s,sig,atIso){
  const at=atIso||new Date().toISOString();
  const handed=s.items.filter(i=>i.checked);
  const doc={id:uid("d"),kind:"sign",at,soldier:snapshotSoldier(s),items:handed.map(i=>itemSnap(i,!i.signedDoc)),sig,company:S.company.name};
  doc.hash=fnv(JSON.stringify([doc.soldier,doc.items,doc.at,sig.length]));
  S.docs.unshift(stamp(doc));
  handed.forEach(i=>{ if(!i.signedDoc){ const a=asset(i.assetId); if(a) a.history.unshift({by:actor(),at,kind:"sign",soldier:s.id,doc:doc.id}); } i.signedDoc=doc.id; });
  if(!s.arrived) s.arrived=dayKey(new Date(at));
  return doc;
}
function soldiersSorted(list){ return list.slice().sort((a,b)=>S.teams.findIndex(t=>t.id===a.team)-S.teams.findIndex(t=>t.id===b.team) || a.name.localeCompare(b.name,"he")); }
function applyTemplate(s){ let n=0; S.template.forEach(tp=>{ if(s.items.some(i=>i.tpl===tp.id)) return; s.items.push({id:uid("i"),name:tp.name,qty:tp.qty,tpl:tp.id,assetId:null,checked:false,signedDoc:null}); n++; }); return n; }

/* ============ navigation ============ */
let stack=[{v:"home"}]; let draftSig={};
const cur = () => stack[stack.length-1];
let navDir="";
function go(v,p){ cur().y=window.scrollY; stack.push({v,...p}); navDir="fwd"; render(true); }
function goRoot(v,p){ const same=cur().v===v&&stack.length===(v==="home"?1:2); stack=[{v:"home"}]; if(v!=="home") stack.push({v,...p}); navDir=same?"":"tab"; render(true); }
/* the phone's Back button (and the iPhone edge swipe) steps back inside the app instead of leaving it:
   while there is somewhere to go back to (an inner screen or an open sheet) one extra history entry is kept */
let histArmed=false, histSkip=false; try{ history.scrollRestoration="manual"; }catch(_){ }
/* the narrowest phones get a shorter search hint so it is never cut */
(()=>{ const q=document.getElementById("q"); if(!q) return; const mq=matchMedia("(max-width:359px)"); const f=()=>{ q.placeholder=mq.matches?"חיפוש":"שם או מספר"; }; f(); mq.addEventListener?.("change",f); })();
const sheetOpen=()=>!!document.getElementById("sheetHost")?.firstElementChild;
function syncHist(){ const need=stack.length>1||sheetOpen();
  if(need&&!histArmed){ try{ history.pushState({pluga:1},""); histArmed=true; }catch(_){ } }
  else if(!need&&histArmed){ histArmed=false; histSkip=true; history.back(); } }
window.addEventListener("popstate",()=>{ if(histSkip){ histSkip=false; return; } histArmed=false;
  if(sheetOpen()) closeSheet(); else if(S&&stack.length>1) back(); syncHist(); });
function markScrollers(){ document.querySelectorAll(".chips,.tbl").forEach(el=>{ const more=el.scrollWidth>el.clientWidth+4; el.classList.toggle("more",more); if(more) el.classList.toggle("end",Math.abs(el.scrollLeft)+el.clientWidth>=el.scrollWidth-4); }); }
document.addEventListener("scroll",e=>{ const el=e.target; if(el.classList&&(el.classList.contains("chips")||el.classList.contains("tbl"))) el.classList.toggle("end",Math.abs(el.scrollLeft)+el.clientWidth>=el.scrollWidth-4); },true);
window.addEventListener("resize",()=>markScrollers());
const LOGO_DEFAULT="";
function applyLogo(){ const el=document.querySelector(".brandwrap .logo"); if(!el) return; const l=S.company.logo===undefined?LOGO_DEFAULT:S.company.logo;
  el.hidden=!l; el.style.cssText = l && l!=="builtin" ? `background:url("${l}") center/contain no-repeat;-webkit-mask:none;mask:none;aspect-ratio:1/1;width:40px` : ""; }
function back(){ if(stack.length>1) stack.pop(); navDir="back"; const y=cur().y; render(true); if(y) window.scrollTo(0,y); }
const ROLE_TABS = {admin:["home","sign","dep","credit","gear","reports"],clerk:["r1"],sgt:["sgt"],viewer:["reports"]};
/* admins: the day's main job (signing or crediting) + דוח 1 get their own tabs */
const roleTabs = r => r==="admin" ? ["home",S?.phase==="credit"?"credit":"sign","dep","r1","gear","reports"] : ROLE_TABS[r];
const TAB = {sgt:["דוח צל״ם והעברות",ICON.box],home:["בית",ICON.home],sign:["החתמה",ICON.pen],dep:["הפקדה",ICON.dep],credit:["זיכוי",ICON.credit],gear:["ציוד",ICON.box],r1:["דוח 1",ICON.list],reports:["דוחות",ICON.chart]};
function allowed(v){ if(S.role==="admin") return true; if(S.role==="clerk") return v==="r1"; if(S.role==="sgt") return v==="sgt"; return v==="reports"; }

/* ---------- team sticker colors ---------- */
const STICK=[["red","אדום","#d62828"],["blue","כחול","#1f5fbf"],["green","ירוק","#2e8b3e"],["yellow","צהוב","#f2c500"],["orange","כתום","#f07c00"],["purple","סגול","#7b3fb0"],["pink","ורוד","#e0559a"],["cyan","תכלת","#2fb0dc"],["brown","חום","#7a4a24"],["gray","אפור","#80868e"],["black","שחור","#1a1a1a"],["white","לבן","#ffffff"]];
const STICK_DEF={1:"blue",2:"red",3:"green",4:"orange",5:"purple",6:"cyan",7:"brown",8:"yellow"};
const stick=t=>STICK.find(x=>x[0]===(t?.sticker||STICK_DEF[t?.color]))||STICK[9];
const inkOn=hex=>{ const n=parseInt(hex.slice(1),16), r=n>>16, g=n>>8&255, b=n&255; return (0.299*r+0.587*g+0.114*b)>160?"#111":"#fff"; };
function applyTeamColors(){ let st=document.getElementById("tcol"); if(!st){ st=document.createElement("style"); st.id="tcol"; document.head.appendChild(st); }
  const css=(S?.teams||[]).filter(t=>t.sticker).map(t=>{ const c=stick(t)[2]; return `.c${t.color}{--c:${c==="#ffffff"?"#c9c2b4":c}}`; }).join(""); if(st.textContent!==css) st.textContent=css; }
function render(scrollTop){ applyTeamColors();
  if(!allowed(cur().v)) stack=[{v:ROLE_TABS[S.role][0]}];
  const c=cur(); const y=window.scrollY;
  $("#coName").textContent=S.company.name; applyLogo();
  $("#coSub").textContent = PH[S.phase]||"שוטף";
  $("#roleBar").innerHTML = (S.role==="admin" ? "" : ME.role==="admin" ? `<div class="rolebar">תצוגה מקדימה כ${S.role==="clerk"?"שלישות (דוח 1 בלבד)":"צופה (צפייה בלבד)"} · <button class="link" data-act="role-admin">חזרה למ״פ</button></div>` : `<div class="rolebar">${h(ME.uname||ME.name)} · ${S.role==="clerk"?"שלישות: דוח 1":S.role==="sgt"?"סמל":"צפייה בלבד"}${COMPANIES.length>1?` · <button class="link" data-act="switch-co">החלפת פלוגה</button>`:""} · <button class="link" data-act="logout">יציאה</button></div>`) + (ME.role==="admin"&&S.drive?.id&&!S.sample&&drivePending().length&&!gTok?`<div class="rolebar" style="background:var(--info-soft);color:var(--info)">${drivePending().length} מסמכים חתומים מחכים לשמירה בדרייב · <button class="link" data-act="drive-sync">שמירה עכשיו</button></div>`:"") + `<div class="rolebar" id="net" style="background:var(--info-soft);color:var(--info)" ${navigator.onLine?"hidden":""}>אין חיבור לאינטרנט. אפשר להמשיך לעבוד, והכל יסתנכרן כשהחיבור יחזור.</div>`;
  $("#searchWrap").hidden = S.role!=="admin"; $("#gear").hidden = S.role!=="admin";
  const tabs=roleTabs(S.role); const root = stack[1]?.v || stack[0].v;
  const active = ({team:"home",soldier:"home",asset:"gear",docs:"sign",settings:""})[root] ?? root;
  $("#tabsIn").style.setProperty("--n",tabs.length);
  $("#tabs").hidden = tabs.length<2;
  $("#tabsIn").innerHTML = tabs.map(t=>`<button data-act="tab" data-v="${t}" aria-current="${active===t}">${TAB[t][1]}<span>${TAB[t][0]}</span></button>`).join("");
  const V={sgt:vSgt,home:vHome,team:vTeam,soldier:vSoldier,sign:vSign,dep:vDepTab,credit:vCredit,docs:vDocs,gear:vGear,asset:vAsset,r1:vR1,reports:vReports,settings:vSettings}[c.v]||vHome;
  $("#view").innerHTML = V(c);
  if(c.v==="soldier") mountSig("sig-"+c.id, c.id);
  if(c.v==="settings") settingsLayout(c);
  window.scrollTo(0, scrollTop?0:y);
  const vw=$("#view"); vw.classList.remove("nav-fwd","nav-back","nav-tab"); if(navDir){ void vw.offsetWidth; vw.classList.add("nav-"+navDir); } navDir="";
  markScrollers(); syncHist();
}
const backBtn = (label) => stack.length>1 ? `<button class="back" data-act="back">${ICON.back}${h(label||"חזרה")}</button>` : "";

/* ============ views ============ */
function greet(){ let hr, wd;
  try{ const pr=new Intl.DateTimeFormat("en-US",{timeZone:"Asia/Jerusalem",hour:"numeric",hourCycle:"h23",weekday:"short"}).formatToParts(new Date());
    hr=+pr.find(x=>x.type==="hour").value; wd=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].indexOf(pr.find(x=>x.type==="weekday").value); }
  catch(_){ const d=new Date(); hr=d.getHours(); wd=d.getDay(); }
  if((wd===5&&hr>=14)||(wd===6&&hr<19)) return "שבת שלום";
  if(wd===6&&hr>=19) return "שבוע טוב";
  return hr<5?"לילה טוב":hr<12?"בוקר טוב":hr<17?"צהריים טובים":hr<21?"ערב טוב":"לילה טוב"; }
/* ---------- crediting day: everything goes back to the storeroom ---------- */
const PH={draft:"יום החתמות",ongoing:"שוטף",credit:"יום זיכויים"};
const owes=s=>s.items.filter(i=>i.checked||i.signedDoc);
function cStatus(s){ const o=owes(s).length, had=S.docs.some(d=>d.kind==="return"&&(d.soldier?.id===s.id||d.from?.id===s.id));
  if(!o) return had?{k:"done",t:"זוכה",c:"p-ok p-fill"}:{k:"nogear",t:"אין ציוד",c:""};
  return had?{k:"part",t:`נשארו ${o} פריטים`,c:"p-warn"}:{k:"none",t:`${o} פריטים לזיכוי`,c:"p-bad"}; }
function creditStats(list){ const c={done:0,part:0,none:0,nogear:0}; list.forEach(s=>c[cStatus(s).k]++); c.items=list.reduce((n,s)=>n+owes(s).length,0); return c; }
function signStats(list){ const c={done:0,sig:0,missing:0,none:0}; list.forEach(s=>{ const k=sStatus(s).k; c[k]=(c[k]||0)+1; }); return c; }
function vHome(){
  const st=signStats(S.soldiers), n=Math.max(1,S.soldiers.length);
  const faulty=S.assets.filter(a=>a.status==="faulty"), repair=S.assets.filter(a=>a.status==="repair");
  r1Fix(); const r1=r1Day(dayKey()); const r1act=S.soldiers.filter(inR1); const r1done=r1act.filter(s=>r1[s.id]).length;
  const draft = S.phase==="draft";
  const signingBody = `
    <div class="prog" role="img" aria-label="${st.done} מתוך ${S.soldiers.length} הושלמו"><i style="width:${st.done/n*100}%;background:var(--ok)"></i><i style="width:${st.sig/n*100}%;background:var(--warn)"></i><i style="width:${st.missing/n*100}%;background:var(--bad)"></i></div>
    <div class="stats">
      <button class="stat ok" data-act="sign-filter" data-f="done"><b>${st.done}</b><span>הושלמו</span></button>
      <button class="stat warn" data-act="sign-filter" data-f="sig"><b>${st.sig}</b><span>חסרה חתימה</span></button>
      <button class="stat bad" data-act="sign-filter" data-f="missing"><b>${st.missing}</b><span>חסרים פריטים</span></button>
      <button class="stat" data-act="sign-filter" data-f="none"><b>${st.none}</b><span>טרם התחילו</span></button>
    </div>
    <div class="row"><button class="btn" data-act="next-unsigned">לחייל הבא שלא הושלם</button><button class="mini" data-act="docs">מסמכים חתומים (${S.docs.length})</button><button class="mini" data-act="settings" data-sec="tpl">עריכת תבנית הציוד</button></div>`;
  const signing = draft
    ? `<section class="card" aria-labelledby="hs"><div><div class="eyebrow">הכי חשוב היום</div><h2 id="hs">החתמות ציוד</h2></div>${signingBody}</section>`
    : `<details class="sect card"><summary><h2>החתמות ציוד</h2><span class="pill ${st.done===S.soldiers.length?"p-ok":"p-warn"}">${st.done}/${S.soldiers.length} הושלמו</span></summary><div class="view" style="gap:12px;margin-top:12px">${signingBody}</div></details>`;
  const moves = S.docs.filter(d=>d.kind!=="sign").slice(0,3);
  const weapons=S.assets.filter(a=>a.cat==="weapon"), zalam=S.assets.filter(a=>a.cat==="zalam");
  const mgmt = `<section class="card" aria-labelledby="hm">
    <div class="row between"><div><div class="eyebrow">${draft?"אחרי יום הגיוס":"שוטף"}</div><h2 id="hm">ניהול הפלוגה</h2></div><button class="btn ghost" data-act="tab" data-v="gear">לכל הציוד</button></div>
    <div class="stats">
      <button class="stat" data-act="gear" data-cat="weapon"><b>${weapons.filter(a=>a.holder).length}/${weapons.length}</b><span>נשקים משויכים</span></button>
      <button class="stat" data-act="gear" data-cat="zalam"><b>${zalam.filter(a=>a.holder).length}/${zalam.length}</b><span>צל״ם משויך</span></button>
      <button class="stat bad" data-act="gear" data-cat="zalam" data-f="faulty"><b>${faulty.length}</b><span>תקול</span></button>
      <button class="stat bad" data-act="gear" data-cat="zalam" data-f="repair"><b>${repair.length}</b><span>בתיקון</span></button>
    </div>
    <div><h3 class="small muted" style="margin-bottom:6px">העברות והחזרות אחרונות</h3>
    ${moves.length? `<div class="list">${moves.map(docRow).join("")}</div>` : `<p class="muted small" style="margin:0">עוד אין העברות. כדי להעביר: חפשו את מספר הפריט בחיפוש למעלה ולחצו ״העבר ל…״.</p>`}</div>
  </section>`;
  const teams = `<section class="card" aria-labelledby="ht"><div class="row between"><h2 id="ht">הצוותים</h2><span class="muted small">${S.soldiers.length} חיילים</span></div>
    <div class="teams">${S.teams.map(t=>{ const ss=S.soldiers.filter(s=>s.team===t.id); const ts=signStats(ss); const inprog=ts.sig+ts.missing;
      return `<button class="team c${t.color}" data-act="team" data-id="${t.id}"><b>${h(t.name)}</b>
      <span class="small muted">${ss.length} חיילים · ${draft?`${ts.done} הושלמו`:`${ss.filter(s=>r1[s.id]==="base"||r1[s.id]==="army").length} נוכחים היום`}</span>
      <div class="prog"><i style="width:${ss.length?ts.done/ss.length*100:0}%"></i></div>
      ${draft && inprog? `<span class="small" style="color:var(--warn);font-weight:600">${inprog} בתהליך</span>`:""}</button>`; }).join("")}</div></section>`;
  const bd=S.soldiers.map(x=>({x,b:bdayInfo(x)})).filter(o=>o.b&&o.b.days<=7).sort((a,b)=>a.b.days-b.b.days);
  const anyBd=S.soldiers.some(x=>x.bday);
  const bdays = `<section class="card" aria-labelledby="hb"><div class="row between"><h2 id="hb">ימי הולדת</h2><span class="muted small">היום ובשבוע הקרוב</span></div>
    ${bd.length?`<div class="list">${bd.slice(0,6).map(({x,b})=>`<button class="li" data-act="soldier" data-id="${x.id}"><span class="dot c${team(x.team).color}"></span><div class="grow"><div class="t">${h(x.name)}${b.age?` <span class="muted small">· בן ${b.age}</span>`:""}</div><div class="s">${h(team(x.team).name)} · ${b.date.toLocaleDateString("he-IL",{weekday:"long",day:"numeric",month:"numeric"})}</div></div><span class="pill ${b.days===0?"p-ok":""}">${b.days===0?"היום 🎂":b.days===1?"מחר":`בעוד ${b.days} ימים`}</span></button>`).join("")}</div>${bd.length>6?`<p class="muted small" style="margin:0">ועוד ${bd.length-6} השבוע</p>`:""}`
      :`<p class="muted small" style="margin:0">${anyBd?"אין ימי הולדת בשבוע הקרוב.":"עוד לא הוזנו תאריכי לידה. מוסיפים בכרטיס החייל ← עריכת פרטים."}</p>`}</section>`;
  const bdToday = bd.some(o=>o.b.days===0);
  const quick = `<section aria-label="קיצורים" class="quick">
    <button data-act="tab" data-v="sign"><b>החתמות</b><span>לפי צוות וסטטוס</span></button>
    <button data-act="gear" data-cat="weapon"><b>ניהול נשקים</b><span>${weapons.length} פריטים</span></button>
    <button data-act="gear" data-cat="zalam"><b>ניהול צל״ם</b><span>${zalam.length} פריטים</span></button>
    <button data-act="tab" data-v="r1"><b>דוח 1</b><span>${shmapOn()?`${r1done}/${r1act.length} דווחו היום`:"שמ״פ לא פעיל"}</span></button>
    <button data-act="tab" data-v="reports"><b>דוחות</b><span>צפייה והורדה</span></button>
    <button data-act="docs"><b>מסמכי החתמות</b><span>PDF והורדה מרוכזת</span></button>
  </section>`;
  const badV=S.vehicles.filter(v=>v.status!=="ok");
  const rail = `<aside id="rail"><section class="card rail" aria-labelledby="hr"><div class="row between"><h2 id="hr">צל״ם תקול ובתיקון</h2><span class="pill p-bad">${faulty.length+repair.length} לא זמינים</span></div>
    ${railGroup("תקול",faulty,"p-bad")}${railGroup("בתיקון",repair,"p-bad")}
    ${badV.length?`<div><div class="eyebrow">רכבים</div>${badV.map(v=>`<button class="li" data-act="gear" data-cat="vehicles"><div class="grow"><div class="t">${h(v.type)} <span class="serial">${h(v.plate)}</span></div><div class="s">${h(v.note)}</div></div><span class="pill ${ASTAT[v.status][1]}">${ASTAT[v.status][0]}</span></button>`).join("")}</div>`:""}
  </section></aside>`;
  const alert = (faulty.length+repair.length) ? `<button class="alert" data-act="jump-rail"><span style="flex:1">${faulty.length} פריטים תקולים · ${repair.length} בתיקון</span><span>להצגה</span></button>` : "";
  const gstat=(L,cat)=>{ const held=L.filter(a=>a.holder), dep=held.filter(a=>holderItem(a)?.dep), bad=L.filter(a=>a.status!=="ok"), uns=held.filter(a=>!holderItem(a)?.signedDoc);
    return `<section class="card home-kpi"><div class="row between"><h2>${cat==="weapon"?"נשקים בפלוגה":"צל״ם בפלוגה"}</h2><button class="btn ghost" data-act="gear" data-cat="${cat}">${cat==="weapon"?"כל הנשקים":"כל הצל״ם"}</button></div>
    <button class="kpi" data-act="gear" data-cat="${cat}"><b>${L.length}</b><span>${cat==="weapon"?"נשקים":"פריטי צל״ם"}</span></button>
    <div class="stats sflex">
      <button class="stat ok" data-act="gear" data-cat="${cat}"><b>${held.length-uns.length}</b><span>חתומים על חיילים</span></button>
      ${uns.length?`<button class="stat warn" data-act="gear" data-cat="${cat}"><b>${uns.length}</b><span>טרם חתמו</span></button>`:""}
      <button class="stat" data-act="gear" data-cat="${cat}" data-f="free"><b>${L.length-held.length}</b><span>במחסן</span></button>
      <button class="stat" data-act="gear" data-cat="deps"><b>${dep.length}</b><span>מופקדים</span></button>
      <button class="stat ${bad.length?"bad":""}" data-act="gear" data-cat="${cat}" data-f="faulty"><b>${bad.length}</b><span>תקול / בתיקון</span></button>
    </div></section>`; };
  const nDep=depNow().length, nMoves=S.docs.filter(d=>d.kind==="transfer"||d.kind==="return"||d.kind==="issue").length;
  const ongoing=`<section class="card"><div><div class="eyebrow">בין ההחתמות לזיכויים</div><h2>שוטף</h2></div><div class="quick">
    <button data-act="gear" data-cat="weapon"><b>נשקים</b><span>${weapons.length} פריטים</span></button>
    <button data-act="gear" data-cat="zalam"><b>צל״ם</b><span>${zalam.length} פריטים</span></button>
    <button data-act="gear" data-cat="deps"><b>הפקדות</b><span>${nDep} מופקדים עכשיו</span></button>
    <button data-act="gear" data-cat="moves"><b>העברות</b><span>${nMoves} תנועות</span></button>
    <button data-act="tab" data-v="r1"><b>דוח 1</b><span>${shmapOn()?`${r1done}/${r1act.length} דווחו היום`:"שמ״פ לא פעיל"}</span></button>
    <button data-act="tab" data-v="reports"><b>דוחות</b><span>צפייה, הורדה וקישורים</span></button>
    ${S.phase==="credit"?`<button data-act="tab" data-v="sign"><b>החתמות</b><span>${st.done}/${S.soldiers.length} הושלמו</span></button>`:""}</div></section>`;
  const signCard=`<section class="card"><div class="row between"><div><div class="eyebrow">תחילת התעסוקה</div><h2>יום החתמות</h2></div><span class="pill ${st.done===S.soldiers.length?"p-ok":"p-warn"}">${st.done}/${S.soldiers.length} הושלמו</span></div>
    <div class="prog" role="img" aria-label="${st.done} מתוך ${S.soldiers.length} הושלמו"><i style="width:${st.done/n*100}%;background:var(--ok)"></i><i style="width:${st.sig/n*100}%;background:var(--warn)"></i><i style="width:${st.missing/n*100}%;background:var(--bad)"></i></div>
    <div class="quick">
    <button data-act="next-unsigned"><b>לחייל הבא</b><span>שעוד לא סיים</span></button>
    <button data-act="tab" data-v="sign"><b>כל ההחתמות</b><span>לפי צוות וסטטוס</span></button></div></section>`;
  const cst=creditStats(S.soldiers), withGear=S.soldiers.length-cst.nogear, cn=Math.max(1,withGear);
  const creditCard=`<section class="card"><div class="row between"><div><div class="eyebrow">סוף התעסוקה</div><h2>יום זיכויים</h2></div><span class="pill ${cst.items?"p-warn":"p-ok"}">${cst.done}/${withGear} זוכו</span></div>
    <div class="prog" role="img" aria-label="${cst.done} זוכו"><i style="width:${cst.done/cn*100}%;background:var(--ok)"></i><i style="width:${cst.part/cn*100}%;background:var(--warn)"></i><i style="width:${cst.none/cn*100}%;background:var(--bad)"></i></div>
    <div class="stats sflex"><button class="stat ok" data-act="credit-f" data-f="done"><b>${cst.done}</b><span>זוכו</span></button><button class="stat warn" data-act="credit-f" data-f="part"><b>${cst.part}</b><span>חלקית</span></button><button class="stat bad" data-act="credit-f" data-f="none"><b>${cst.none}</b><span>לא התחילו</span></button><button class="stat" data-act="rep-credit"><b>${cst.items}</b><span>פריטים בחוץ</span></button></div>
    <div class="teams" style="grid-template-columns:repeat(auto-fit,minmax(120px,1fr))">${S.teams.map(t=>{ const ss=S.soldiers.filter(s=>s.team===t.id); const ts=creditStats(ss); const w=ss.length-ts.nogear; return `<button class="team c${t.color}" data-act="credit-team" data-t="${t.id}" style="min-height:0"><b>${h(t.name)}</b><span class="small muted">${ts.done}/${w} זוכו · ${ts.items} פריטים בחוץ</span><div class="prog"><i style="width:${w?ts.done/w*100:0}%"></i></div></button>`; }).join("")}</div>
    <div class="quick"><button data-act="next-credit"><b>לחייל הבא</b><span>שעוד לא זוכה</span></button><button data-act="rep-credit"><b>דוח חוסרים</b><span>פריטים שלא חזרו</span></button><button data-act="docs"><b>מסמכים</b><span>PDF של כל הזיכויים</span></button></div></section>`;
  const phSeg=`<div class="seg" role="group" aria-label="שלב">${["draft","ongoing","credit"].map(k=>`<button data-act="phase" data-p="${k}" aria-pressed="${S.phase===k||(!PH[S.phase]&&k==="ongoing")}">${PH[k]}</button>`).join("")}</div>`;
  const ph=PH[S.phase]?S.phase:"ongoing"; const kpis=`<div class="home-kpis">${gstat(weapons,"weapon")}${gstat(zalam,"zalam")}</div>`;
  const nDepNow=depNow().length;
  const actSub={sign:S.phase==="draft"?`${st.done}/${S.soldiers.length} הושלמו`:"",dep:nDepNow?`${nDepNow} מופקדים`:"",credit:S.phase==="credit"?`${cst.done}/${withGear} זוכו`:""};
  const acts=`<div class="actions3" role="group" aria-label="פעולות ראשיות"><button data-act="pick-sign">${ICON.pen}<b>החתמה</b>${actSub.sign?`<small>${actSub.sign}</small>`:""}</button><button data-act="pick-dep">${ICON.dep}<b>הפקדה</b>${actSub.dep?`<small>${actSub.dep}</small>`:""}</button><button data-act="pick-credit">${ICON.credit}<b>זיכוי</b>${actSub.credit?`<small>${actSub.credit}</small>`:""}</button></div>`;
  /* only what needs someone's attention, one row each; nothing when all is well */
  const allBad=S.assets.filter(a=>a.status!=="ok"), badW=allBad.filter(a=>a.cat==="weapon").length, badZ=allBad.filter(a=>a.cat==="zalam").length;
  const att=[
    S.phase==="draft"&&st.sig?[`${st.sig}`,"חיילים שסומן להם ציוד ועוד לא חתמו","sign-filter","sig","warn"]:null,
    S.phase==="draft"&&st.missing?[`${st.missing}`,"חיילים שחסרים להם פריטים","sign-filter","missing","bad"]:null,
    S.phase==="credit"&&cst.none?[`${cst.none}`,"חיילים שעוד לא התחילו זיכוי","credit-f","none","bad"]:null,
    badW?[`${badW}`,"נשקים תקולים או בתיקון","gear","weapon","bad"]:null,
    badZ?[`${badZ}`,"פריטי צל״ם תקולים או בתיקון","gear","zalam","bad"]:null,
    shmapOn()&&r1act.length-r1done?[`${r1act.length-r1done}`,"לא דווחו היום בדוח 1","tab","r1","warn"]:null,
  ].filter(Boolean);
  const attention=`<section class="card" aria-labelledby="hatt"><h2 id="hatt">${att.length?"דורש טיפול":"הכל מסודר"}</h2>${att.length?`<div class="list">${att.map(([n,t,act,arg,c])=>`<button class="li" data-act="${act}" ${act==="tab"?`data-v="${arg}"`:act==="gear"?`data-cat="${arg}" data-f="faulty"`:`data-f="${arg}"`}><span class="count c-${c}">${n}</span><div class="grow"><div class="t">${t}</div></div>${chev}</button>`).join("")}</div>`:`<p class="muted small" style="margin:0">אין חיילים באמצע תהליך, אין ציוד תקול${shmapOn()?" וכל דוח 1 של היום מולא":""}.</p>`}</section>`;
  const gline=(L,cat,lbl)=>{ const held=L.filter(a=>a.holder), uns=held.filter(a=>!holderItem(a)?.signedDoc), bad=L.filter(a=>a.status!=="ok");
    return `<button class="li" data-act="gear" data-cat="${cat}"><div class="grow"><div class="t">${lbl}</div><div class="s">${held.length-uns.length} חתומים · ${uns.length} טרם חתמו · ${L.length-held.length} במחסן${bad.length?` · <b style="color:var(--bad)">${bad.length} תקול</b>`:""}</div></div><b class="num">${L.length}</b>${chev}</button>`; };
  const equip=`<section class="card" aria-labelledby="heq"><h2 id="heq">ציוד ומסמכים</h2><div class="list">${gline(weapons,"weapon","נשקים")}${gline(zalam,"zalam","צל״ם")}
    <button class="li" data-act="gear" data-cat="moves"><div class="grow"><div class="t">העברות</div><div class="s">${nMoves} תנועות בין חיילים ומחסן</div></div>${chev}</button>
    <button class="li" data-act="docs"><div class="grow"><div class="t">מסמכים חתומים</div><div class="s">PDF לכל החתמה, העברה וזיכוי</div></div><b class="num">${S.docs.length}</b>${chev}</button></div></section>`;
  const phaseRow=`<button class="phase-btn" data-act="phase-menu" aria-label="שלב הפלוגה: ${PH[ph]}. שינוי">שלב: <b>${PH[ph]}</b><span class="muted">שינוי</span></button>`;
  return `${acts}<div class="hello"><div><div class="eyebrow">${new Date().toLocaleDateString("he-IL",{weekday:"long",day:"numeric",month:"long"})}</div><h1>${greet()}, ${h((ME.uname||"").trim().split(/\s+/)[0]||ME.title||S.company.greet)}.</h1></div>${phaseRow}</div>
    ${S.sample?`<p class="muted small" style="margin:0">נתוני דוגמה עם שמות בדויים. מנקים אותם בהגדרות ← נתונים.</p>`:""}
    ${attention}
    ${nightCard(false)}
    ${ph==="draft"?signCard:ph==="credit"?creditCard:""}
    ${equip}
    ${dietCard(dayKey())}`;
}
function railGroup(label,list,cls){
  if(!list.length) return `<div><div class="eyebrow">${label}</div><p class="muted small" style="margin:4px 0 0">אין פריטים</p></div>`;
  return `<div><div class="eyebrow">${label} (${list.length})</div>${list.map(a=>`<button class="li" data-act="asset" data-id="${a.id}"><div class="grow"><div class="t">${h(a.type)} <span class="serial">${h(a.serial)}</span></div><div class="s">${a.note?h(a.note)+" · ":""}${assetLine(a)}</div></div><span class="pill ${cls}">${label}</span></button>`).join("")}</div>`;
}
/* a long company list reads as one block per team, each with its own count */
function byTeam(list,row,sum){ return S.teams.map(t=>{ const L=list.filter(s=>s.team===t.id); if(!L.length) return ""; return `<div class="grp"><div class="grp-h"><span class="dot c${t.color}"></span>${h(t.name)}<span class="muted small">${sum(t,L)}</span></div><div class="list">${L.map(row).join("")}</div></div>`; }).join(""); }
const howto = t => `<details class="howto"><summary>איך זה עובד?</summary><p>${t}</p></details>`;
/* one compact filter bar everywhere: team as a native picker (fast with a thumb, readable by screen readers) + status chips */
const teamSel = (tf,all="כל הפלוגה") => `<label class="tsel"><span class="sr">צוות</span><select data-tsel aria-label="סינון לפי צוות"><option value="all">${all}</option>${S.teams.map(x=>`<option value="${x.id}" ${tf===x.id?"selected":""}>${h(x.name)}</option>`).join("")}</select></label>`;
const fbar = (tf,chips,all) => `<div class="fbar">${teamSel(tf,all)}${chips?`<div class="chips">${chips}</div>`:""}</div>`;
const chev = `<span class="fwd" aria-hidden="true">${ICON.back}</span>`;
function soldierRow(s){
  const t=team(s.team), st=sStatus(s);
  return `<button class="li" data-act="soldier" data-id="${s.id}"><span class="dot c${t.color}"></span><div class="grow"><div class="t">${h(s.name)}</div><div class="s">${h(s.role)} · ${h(t.name)}</div></div><span class="pill ${st.c}">${st.t}</span></button>`;
}
const statusChips = (st,total,f,act) => [["all","הכל",total],["done","הושלמו",st.done],["sig","חסרה חתימה",st.sig],["missing","חסרים פריטים",st.missing],["none","טרם התחילו",st.none]].map(([k,l,n])=>`<button class="chip" data-act="${act}" data-f="${k}" aria-pressed="${f===k}">${l} ${n}</button>`).join("");
function vTeam(c){
  const t=team(c.id); const f=c.f||"all";
  const ss=soldiersSorted(S.soldiers.filter(s=>s.team===t.id)); const st=signStats(ss); const n=Math.max(1,ss.length);
  const list=ss.filter(s=>f==="all"||sStatus(s).k===f);
  return `${backBtn("דשבורד")}<div class="card sold-head c${t.color}"><div class="row between"><h1>${h(t.name)}</h1><span class="muted">${ss.length} חיילים · ${st.done} הושלמו</span></div>
    <div class="prog"><i style="width:${st.done/n*100}%;background:var(--ok)"></i><i style="width:${st.sig/n*100}%;background:var(--warn)"></i><i style="width:${st.missing/n*100}%;background:var(--bad)"></i></div></div>
    <div class="chips">${S.teams.map(x=>`<button class="chip" data-act="team-swap" data-id="${x.id}" aria-pressed="${x.id===t.id}"><span class="dot c${x.color}"></span>${h(x.name)}</button>`).join("")}</div>
    <div class="chips">${statusChips(st,ss.length,f,"team-f")}</div>
    <div class="list">${list.map(soldierRow).join("")||'<div class="empty">אין חיילים בסינון הזה</div>'}</div>
    <button class="btn ghost" data-act="add-soldier" data-team="${t.id}">הוספת חייל לצוות</button>`;
}
function vCredit(c){
  const f=c.f||"all", tf=c.t||"all";
  const all=S.soldiers.filter(s=>tf==="all"||s.team===tf); const st=creditStats(all);
  const list=soldiersSorted(all.filter(s=>f==="all"?cStatus(s).k!=="nogear":cStatus(s).k===f));
  const chips=[["all","הכל",all.length-st.nogear],["none","לא התחילו",st.none],["part","חלקית",st.part],["done","זוכו",st.done]];
  const crow=s=>{ const t=team(s.team), cs=cStatus(s); return `<button class="li" data-act="soldier" data-id="${s.id}"><span class="dot c${t.color}"></span><div class="grow"><div class="t">${h(s.name)}</div><div class="s">${h(t.name)}${owes(s).some(i=>i.dep)?" · יש פריטים מופקדים":""}</div></div><span class="pill ${cs.c}">${cs.t}</span></button>`; };
  return `<div class="row between"><h1>זיכויים</h1><div class="row"><button class="btn" data-act="pick-credit">זיכוי חייל</button><button class="btn ghost" data-act="rep-credit">דוח חוסרים</button></div></div>
    <p class="small" style="margin:0"><b>${st.items}</b> פריטים עוד לא חזרו למחסן.</p>${howto("לוחצים על חייל, מסמנים מה הוחזר, מצלמים, החייל חותם ונוצר מסמך זיכוי.")}
    ${fbar(tf,chips.map(([k,l,n])=>`<button class="chip" data-act="sign-f" data-f="${k}" aria-pressed="${f===k}">${l} ${n}</button>`).join(""))}
    ${!list.length?'<div class="empty">אין חיילים בסינון הזה</div>':tf==="all"?byTeam(list,crow,(t,L)=>{ const n=S.soldiers.filter(s=>s.team===t.id); const cs=creditStats(n); return `${cs.done}/${n.length-cs.nogear} זוכו`; }):`<div class="list">${list.map(crow).join("")}</div>`}`;
}
/* ---------- סמל: his team's צל״ם report + transfers between soldiers, nothing else ---------- */
function vSgt(c){
  const myT=(typeof ME!=="undefined"&&ME?.team)||""; const tf=myT||c.t||"all"; const k=tf==="all"?"zalam":"zalam:"+tf; const d=reportData(k);
  const ss=soldiersSorted(S.soldiers.filter(s=>tf==="all"||s.team===tf));
  return `<div class="row between"><h1>${myT?h(team(myT).name):"דוח צל״ם"}</h1><button class="btn" data-act="sgt-move">העברת ציוד בין חיילים</button></div>
  ${myT?"":`<div class="chips"><button class="chip" data-act="sign-t" data-t="all" aria-pressed="${tf==="all"}">כל הפלוגה</button>${S.teams.map(x=>`<button class="chip" data-act="sign-t" data-t="${x.id}" aria-pressed="${tf===x.id}"><span class="dot c${x.color}"></span>${h(x.name)}</button>`).join("")}</div>`}
  <div class="row between"><span class="muted small">דוח צל״ם · ${d.rows.length} פריטים · נכון ל־${fmtTime(new Date().toISOString())}</span><button class="btn ghost" data-act="rep-csv" data-k="${k}">הורדה לאקסל</button></div>
  <div class="tbl"><table><thead><tr>${d.head.map(x=>`<th>${h(x)}</th>`).join("")}</tr></thead><tbody>${d.rows.map(r=>`<tr>${r.map((v,i)=>`<td${i===1?' class="serial"':""}>${h(v)}</td>`).join("")}</tr>`).join("")||'<tr><td colspan="7">אין צל״ם רשום</td></tr>'}</tbody></table></div>
  <h2>העברות אחרונות</h2><div class="list">${S.docs.filter(x=>x.kind==="transfer"&&(tf==="all"||[x.from?.id,x.to?.id].some(id=>sol(id)?.team===tf))).slice(0,15).map(x=>`<div class="li" style="cursor:default"><div class="grow"><div class="t">${h(x.from.name)} ← ${h(x.to.name)}</div><div class="s">${fmtTime(x.at)} · ${x.items.length===1?h(x.items[0].type||x.items[0].name)+" "+h(x.items[0].serial||""):x.items.length+" פריטים"}${x.by?" · "+h(x.by):""}</div></div></div>`).join("")||'<div class="empty">עוד אין העברות</div>'}</div>`;
}
function vDepTab(){ return `<h1>הפקדות ברס״פיה</h1><button class="searchlike" data-act="pick-dep">${'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>'}<span>הפקדה חדשה: חיפוש חייל או פריט</span></button>${vDeposits()}`; }
function vSign(c){
  const f=c.f||"all", tf=c.t||"all";
  const all=S.soldiers.filter(s=>tf==="all"||s.team===tf); const st=signStats(all);
  const list=soldiersSorted(all.filter(s=>f==="all"||sStatus(s).k===f));
  return `<div class="row between"><h1>החתמות</h1><button class="btn" data-act="pick-sign">החתמת חייל</button></div>
    ${fbar(tf,statusChips(st,all.length,f,"sign-f"))}
    ${!list.length?'<div class="empty">אין חיילים בסינון הזה</div>':tf==="all"?byTeam(list,soldierRow,(t,L)=>{ const n=S.soldiers.filter(s=>s.team===t.id); return `${signStats(n).done}/${n.length} הושלמו`; }):`<div class="list">${list.map(soldierRow).join("")}</div>`}
    <button class="btn ghost" data-act="docs">מסמכים חתומים (${S.docs.length})</button>`;
}
function vSoldier(c){
  const s=sol(c.id); if(!s) return backBtn()+'<div class="empty">החייל לא נמצא</div>';
  const t=team(s.team), st=S.phase==="credit"?cStatus(s):sStatus(s);
  const checked=s.items.filter(i=>i.checked).length, toSign=s.items.filter(i=>i.checked&&!i.signedDoc).length;
  const docs=S.docs.filter(d=>d.soldier.id===s.id || d.to?.id===s.id || d.from?.id===s.id);
  const r1s=S.r1.statuses.find(x=>x.id===r1Day(dayKey())[s.id]);
  const prev=stack[stack.length-2];
  return `${backBtn(prev?.v==="team"?team(prev.id).name:prev?.v==="home"?"דשבורד":"חזרה")}
  <section class="card sold-head c${t.color}">
    <div class="row between"><div><div class="eyebrow"><span class="dot c${t.color}"></span> ${h(t.name)} · ${h(s.role)}</div><h1>${h(s.name)}</h1></div><span class="pill ${st.c}">${st.t}</span></div>
    <details class="more"><summary>פרטים: <span class="serial">${h(s.pn)}</span>${s.phone?` · <span class="serial">${h(s.phone)}</span>`:""}</summary><div class="kv" style="margin-top:10px"><div><span>מספר אישי</span><b class="serial">${h(s.pn)}</b></div><div><span>תפקיד</span><b>${h(s.role)}</b></div><div><span>תאריך התייצבות</span><b>${fmtDay(s.arrived)}</b></div><div><span>טלפון</span><b class="serial">${h(s.phone)}</b></div><div><span>יום הולדת</span><b>${s.bday?fmtDay(s.bday):"—"}${(()=>{const b=bdayInfo(s); return b&&b.days===0?' <span class="pill p-ok">היום! 🎂</span>':b&&b.days<=7?` <span class="small muted">(בעוד ${b.days} ימים)</span>`:"";})()}</b></div><div><span>דוח 1 היום</span><b>${r1s?h(r1s.name):"לא דווח"}</b></div>${s.quals.length?`<div><span>הסמכות</span><b>${s.quals.map(h).join(", ")}</b></div>`:""}</div></details>
    ${s.note?`<p class="note" style="margin:0">${h(s.note)}</p>`:""}
    <div class="row"><button class="mini" data-act="edit-soldier" data-id="${s.id}">עריכת פרטים</button>${!s.arrived?`<button class="mini" data-act="arrived" data-id="${s.id}">סימון התייצבות היום</button>`:""}</div>
  </section>
  ${S.phase==="credit"?(()=>{ const o=owes(s), cs=cStatus(s); return `<section class="card" style="border-top-color:var(--bad)"><div class="row between"><h2>זיכוי</h2><span class="pill ${cs.c}">${cs.t}</span></div>
    ${o.length?`<p class="small" style="margin:0">${o.map(i=>{ const a=i.assetId&&asset(i.assetId); return `${h(i.name)}${a?` <span class="serial">${h(a.serial)}</span>`:""}${i.dep?" (מופקד)":""}`; }).join(" · ")}</p>
    <div class="row"><button class="btn" data-act="credit" data-s="${s.id}" data-i="*">זיכוי כל הציוד (${o.length})</button><button class="btn ghost" data-act="credit" data-s="${s.id}">זיכוי חלקי</button><button class="btn ghost" data-act="next-credit">לחייל הבא</button></div>`:`<p class="small muted" style="margin:0">כל הציוד הוחזר. המסמכים בהיסטוריה למטה.</p><div class="row"><button class="btn ghost" data-act="next-credit">לחייל הבא</button></div>`}</section>`; })():""}
  <section class="view" style="gap:10px" aria-labelledby="eq">
    <div class="row between"><h2 id="eq">ציוד להחתמה</h2><span class="muted small">נבדקו ונמסרו ${checked}/${s.items.length}</span></div>
    <p class="muted small" style="margin:0">מסמנים וי על מה שנבדק ונמסר, והחייל חותם למטה.</p>
    ${toSign?`<div class="cta-bar"><button class="btn wide" data-act="to-sig">${toSign===1?"לחתימה על פריט אחד":`לחתימה על ${toSign} פריטים`}</button></div>`:""}
    <div class="items">${s.items.map(it=>itemRow(s,it)).join("")||`<div class="empty">אין פריטים. <button class="link" data-act="apply-tpl" data-id="${s.id}">טעינת התבנית הכללית</button></div>`}</div>
    <div class="row"><button class="btn ghost" data-act="add-item" data-id="${s.id}">+ הוספת פריט</button>${s.items.some(i=>!i.checked)?`<button class="btn ghost" data-act="check-all" data-id="${s.id}">סימון הכל כנמסר</button>`:""}${s.items.some(i=>i.signedDoc&&!i.dep)?`<button class="btn ghost" data-act="deposit" data-s="${s.id}">הפקדה ברס״פיה</button>`:""}${s.items.some(i=>i.checked||i.signedDoc)?`<button class="btn ghost" data-act="move" data-s="${s.id}">העברה לחייל / סמל אחר</button><button class="btn ghost" data-act="credit" data-s="${s.id}">זיכוי (החזרה למחסן)</button>`:""}${s.items.some(i=>i.dep)?`<button class="btn ghost" data-act="withdraw" data-s="${s.id}">משיכה מהפקדה (${s.items.filter(i=>i.dep).length})</button>`:""}</div>
  </section>
  <section class="card" aria-labelledby="sg" id="sigSec">
    <div class="row between"><h2 id="sg">חתימת החייל</h2><button class="mini" data-act="sig-clear" data-id="${s.id}">ניקוי</button></div>
    ${toSign? `<p class="small" style="margin:0">החייל חותם על ${toSign===1?"<b>פריט אחד</b> שסומן":`<b>${toSign}</b> פריטים שסומנו`} ועוד לא נחתמו. התאריך והשעה נרשמים אוטומטית.</p>`
             : `<p class="small muted" style="margin:0">${checked? "כל הפריטים שנמסרו כבר חתומים. פריט שיתווסף או ישתנה יופיע כאן לחתימה." : "קודם מסמנים את הפריטים שנמסרו."}</p>`}
    ${toSign?photoBox("sg-"+s.id,"צילום הציוד שנמסר"):""}
    <div class="sigbox"><canvas id="sig-${s.id}"></canvas><div class="sigline"></div><div class="hint">חותמים ביד כאן</div></div>
    <button class="btn wide" data-act="sign-save" data-id="${s.id}" ${toSign?"":"disabled"}>שמירת החתימה והפקת מסמך</button>
  </section>
  <section class="view" style="gap:10px" aria-labelledby="dc"><div class="row between"><h2 id="dc">היסטוריה</h2><span class="muted small">${docs.length} פעולות</span></div>
    ${howto("כל החתמה, העברה, זיכוי, הפקדה ומשיכה של החייל, כולל צל״ם, נשק וציוד אישי. לכל פעולה מסמך חתום.")}
    ${docs.length?`<div class="list">${docs.map(d=>histRow(d,s)).join("")}</div>`:'<p class="muted small" style="margin:0">עוד אין פעולות לחייל הזה.</p>'}</section>`;
}
function itemRow(s,it){
  const a=asset(it.assetId); const d=it.signedDoc&&S.docs.find(x=>x.id===it.signedDoc);
  return `<div class="item ${it.checked?"on":""}">
    <button class="tick" data-act="tick" data-s="${s.id}" data-i="${it.id}" aria-pressed="${it.checked}" aria-label="${it.checked?"ביטול סימון":"סימון כנבדק ונמסר"}: ${h(it.name)}">${ICON.check}</button>
    <div style="min-width:0"><div class="nm">${h(it.name)}${it.qty>1?` <span class="muted">× ${it.qty}</span>`:""}</div>
      <div class="meta">${a?`<span class="match">${h(a.type)} · <span class="serial">${h(a.serial)}</span></span>${a.status!=="ok"?`<span class="pill ${ASTAT[a.status][1]}">${ASTAT[a.status][0]}</span>`:""}`:""}
      ${d?`<span class="pill p-ok">חתום ${fmtTime(d.at)}</span>`:it.checked?`<span class="pill p-warn">ממתין לחתימה</span>`:`<span class="pill">טרם נמסר</span>`}</div>
      ${it.note?`<div class="small" style="margin-top:4px;color:var(--warn)">${h(it.note)}</div>`:""}
      ${a&&!it.checked?`<div class="small muted" style="margin-top:4px">ודאו שהמספר על הפריט זהה. אם לא: <button class="link" data-act="swap-asset" data-s="${s.id}" data-i="${it.id}">מספר אחר</button></div>`:""}
      ${!a&&it.tpl&&S.template.find(t=>t.id===it.tpl)?.kind?`<div class="small" style="margin-top:4px;color:var(--warn)">לא שויך מספר. <button class="link" data-act="item-menu" data-s="${s.id}" data-i="${it.id}">הזנת מספר</button></div>`:""}
    </div>
    <button class="mini" data-act="item-menu" data-s="${s.id}" data-i="${it.id}" aria-label="עריכת ${h(it.name)}">עריכה</button>
  </div>`;
}
function histRow(d,s){
  const dir = d.kind==="transfer" ? (d.to.id===s.id?`קיבל מ${h(d.from.name)}`:`העביר ל${h(d.to.name)}`) : ({sign:"חתם על ציוד",issue:"קיבל מהמחסן",return:"זיכוי: החזיר למחסן",deposit:"הפקיד ברס״פיה",withdraw:"משך מההפקדה"})[d.kind]||d.kind;
  const tag=i=>i.cat==="weapon"?"נשק":i.cat==="zalam"?"צל״ם":"אישי";
  return `<div class="li" style="cursor:default;align-items:flex-start"><div class="grow"><div class="t">${dir}</div><div class="s">${fmtTime(d.at)}${d.by?` · נרשם ע״י ${h(d.by)}`:""}${d.note?` · ${h(d.note)}`:""}</div>
    <div class="s" style="white-space:normal;margin-top:4px">${d.items.map(i=>`<span class="pill" style="margin:2px 0 2px 4px">${tag(i)} · ${h(i.type||i.name)}${i.serial?` <span class="serial">${h(i.serial)}</span>`:""}${(i.qty||1)>1?` ×${i.qty}`:""}</span>`).join("")}</div>${phThumbs(d)}</div><button class="mini" data-act="pdf" data-id="${d.id}">PDF</button></div>`;
}
function docRow(d){
  const lbl={sign:"החתמה",transfer:"העברה",return:"החזרה למחסן",issue:"החתמה מהמחסן",deposit:"הפקדה ברס״פיה",withdraw:"משיכה מהפקדה"}[d.kind];
  const who = d.kind==="transfer" ? `${h(d.from.name)} ← ${h(d.to.name)}` : h((d.to||d.soldier).name);
  const what = d.items.length===1 ? `${h(d.items[0].type||d.items[0].name)} ${d.items[0].serial?`<span class="serial">${h(d.items[0].serial)}</span>`:""}` : `${d.items.length} פריטים`;
  return `<div class="li" style="cursor:default"><div class="grow"><div class="t">${lbl}: ${who}</div><div class="s">${fmtTime(d.at)} · ${what}${d.by?` · ע״י ${h(d.by)}`:""}${(d.photos||[]).length?` · 📷 ${d.photos.length}`:""}</div></div><button class="mini" data-act="pdf" data-id="${d.id}">PDF</button></div>`;
}
const docsFiltered = f => S.docs.filter(d=>f==="all"||d.kind===f||(f==="move"&&d.kind!=="sign"));
function vDocs(c){
  const f=c.f||"all"; const list=docsFiltered(f);
  return `${backBtn()}<h1>מסמכי החתמות</h1>
  ${howto("כל מסמך ננעל ברגע החתימה, עם הפריטים והמספרים כפי שהיו אז. שינוי מאוחר יותר בציוד לא משנה אותו.")}
  <div class="chips">${[["all","הכל"],["sign","החתמות"],["move","העברות והחזרות"]].map(([k,l])=>`<button class="chip" data-act="docs-f" data-f="${k}" aria-pressed="${f===k}">${l}</button>`).join("")}</div>
  <div class="row"><button class="btn" data-act="pdf-zip" ${list.length?"":"disabled"}>הורדת כל ה־PDF בקובץ ZIP (${list.length})</button><button class="btn ghost" data-act="pdf-merged" ${list.length?"":"disabled"}>קובץ PDF אחד מאוחד להדפסה</button></div>
  <div class="list">${list.map(docRow).join("")||'<div class="empty">עוד אין מסמכים</div>'}</div>`;
}
function gearTabs(cat){ return `<h1>ניהול ציוד</h1><div class="seg full" style="--n:5" role="group" aria-label="סוג ציוד">${[["weapon","נשקים"],["zalam","צל״ם"],["vehicles","רכבים"],["deps","הפקדות"],["moves","העברות"]].map(([k,l])=>`<button data-act="gear" data-cat="${k}" aria-pressed="${cat===k}">${l}</button>`).join("")}</div>`; }
function vGear(c){
  const cat=c.cat||"weapon", f=c.f||"all", tf=c.t||"all";
  if(cat==="vehicles") return gearTabs(cat)+vVehicles();
  if(cat==="deps") return gearTabs(cat)+vDeposits();
  if(cat==="moves") return gearTabs(cat)+`${howto("כדי להעביר פריט: פותחים אותו (מהחיפוש או מהרשימה) ולוחצים ״העבר ל…״.")}<div class="list">${S.docs.filter(d=>d.kind!=="sign"&&d.kind!=="deposit"&&d.kind!=="withdraw").map(docRow).join("")||'<div class="empty">עוד אין העברות</div>'}</div>`;
  let list=S.assets.filter(a=>a.cat===cat);
  const cnt={all:list.length,ok:list.filter(a=>a.status==="ok").length,faulty:list.filter(a=>a.status==="faulty").length,repair:list.filter(a=>a.status==="repair").length,free:list.filter(a=>!a.holder).length};
  list=list.filter(a=> f==="all"||(f==="free"?!a.holder:a.status===f)).filter(a=> tf==="all" || sol(a.holder)?.team===tf);
  const types=[...new Set(list.map(a=>a.type))];
  return `${gearTabs(cat)}
    ${fbar(tf,[["all","הכל"],["faulty","תקול"],["repair","בתיקון"],["free","במחסן"],["ok","תקין"]].map(([k,l])=>`<button class="chip" data-act="gear-f" data-f="${k}" aria-pressed="${f===k}">${l} ${cnt[k]}</button>`).join(""),"כל הצוותים")}
    ${types.map(ty=>{ const g=list.filter(a=>a.type===ty).sort((a,b)=>a.serial.localeCompare(b.serial)); return `<div class="view" style="gap:6px"><h3>${h(ty)} <span class="muted small">(${g.length})</span></h3><div class="list">${g.map(assetRow).join("")}</div></div>`; }).join("")||'<div class="empty">אין פריטים בסינון הזה</div>'}
    <div class="row"><button class="btn ghost" data-act="add-asset" data-cat="${cat}">+ הוספת ${CAT[cat]} למלאי</button><button class="btn ghost" data-act="stickers" data-cat="${cat}" data-t="${tf}">מדבקות שם בצבע הצוות</button></div>`;
}
function assetRow(a){ const s=sol(a.holder); return `<button class="li" data-act="asset" data-id="${a.id}"><span class="dot ${s?"c"+team(s.team).color:""}"></span><div class="grow"><div class="t"><span class="serial">${h(a.serial)}</span> <span class="muted small">${h(a.type)}</span></div><div class="s">${assetLine(a)}</div></div>${a.status!=="ok"?`<span class="pill ${ASTAT[a.status][1]}">${ASTAT[a.status][0]}</span>`:""}</button>`; }
function vAsset(c){
  const a=asset(c.id); if(!a) return backBtn()+'<div class="empty">הפריט לא נמצא</div>';
  const s=sol(a.holder), it=holderItem(a);
  const hist=a.history.map(e=>{ const so=sol(e.soldier); const d=e.doc&&S.docs.find(x=>x.id===e.doc); const nm=h(so?.name||d?.soldier?.name||"");
    const txt={deposit:`הופקד ברס״פיה ע״י ${nm}`,withdraw:`נמשך מההפקדה ע״י ${nm}`,sign:`נחתם ע״י ${nm} בהחתמה`,in:`התקבל אצל ${nm}`,out:`יצא מ${nm}`,return:`הוחזר למחסן ע״י ${nm}`,issue:`נמסר מהמחסן ל${nm}`,status:`סטטוס: ${ASTAT[e.status]?.[0]}${e.note?" · "+h(e.note):""}`}[e.kind];
    return `<div class="li" style="cursor:default"><div class="grow"><div class="t" style="white-space:normal">${txt}</div><div class="s">${fmtTime(e.at)}${e.by?` · ע״י ${h(e.by)}`:""}</div>${d&&e.kind!=="out"?phThumbs(d):""}</div>${d?`<button class="mini" data-act="pdf" data-id="${d.id}">PDF</button>`:""}</div>`; }).join("");
  return `${backBtn()}<section class="card"><div class="row between"><div><div class="eyebrow">${CAT[a.cat]} · ${h(a.type)}</div><h1 class="serial" style="font-family:var(--mono);font-size:1.6rem">${h(a.serial)}</h1></div><span class="pill ${ASTAT[a.status][1]}">${ASTAT[a.status][0]}</span></div>
    <div class="kv"><div><span>מחזיק נוכחי</span><b>${s?`<button class="link" data-act="soldier" data-id="${s.id}">${h(s.name)}</button>`:"במחסן הפלוגה"}</b></div>${s?`<div><span>צוות</span><b>${h(team(s.team).name)}</b></div><div><span>חתימה</span><b>${it?.signedDoc?"חתום":"טרם חתם"}</b></div>`:""}${a.note?`<div><span>הערה</span><b>${h(a.note)}</b></div>`:""}</div>
    <div class="row"><button class="btn ghost" data-act="asset-edit" data-id="${a.id}">עריכת סוג ומספר</button>${s?`<button class="btn" data-act="transfer" data-id="${a.id}"></button><button class="btn ghost" data-act="return" data-id="${a.id}">החזרה למחסן</button>${it?.dep?`<button class="btn ghost" data-act="withdraw" data-s="${s.id}" data-i="${it.id}">משיכה מהפקדה</button>`:it?`<button class="btn ghost" data-act="deposit" data-s="${s.id}" data-i="${it.id}">הפקדה ברס״פיה</button>`:""}`:`<button class="btn" data-act="transfer" data-id="${a.id}">החתמה על חייל…</button>`}</div></section>
    <section class="card"><h2>סטטוס תקינות</h2><div class="seg" role="group" aria-label="סטטוס">${Object.entries(ASTAT).map(([k,[l]])=>`<button data-act="astat" data-id="${a.id}" data-s="${k}" aria-pressed="${a.status===k}">${l}</button>`).join("")}</div>
    ${howto("״תקול״: התגלתה תקלה והפריט עדיין אצלנו. ״בתיקון״: הפריט נשלח לתיקון. בשני המצבים הוא לא זמין לשימוש.")}</section>
    <section class="view" style="gap:8px"><h2>היסטוריה</h2>${hist?`<div class="list">${hist}</div>`:'<p class="muted small" style="margin:0">עוד אין תנועות</p>'}</section>`;
}
function vVehicles(){
  return `<div class="list">${S.vehicles.map(v=>`<button class="li" data-act="edit-vehicle" data-id="${v.id}"><div class="grow"><div class="t">${h(v.type)} <span class="serial">${h(v.plate)}</span></div><div class="s">${v.driver?"נהג: "+h(sol(v.driver)?.name||"")+" · ":""}${h(v.note)}</div></div><span class="pill ${ASTAT[v.status][1]}">${ASTAT[v.status][0]}</span></button>`).join("")||'<div class="empty">עוד אין רכבים</div>'}</div>
  <button class="btn ghost" data-act="edit-vehicle">+ הוספת רכב</button>`;
}

/* ---------- report 1 (append-only log) ---------- */
function r1Map(day,field){ const m={}; S.r1.log.filter(e=>e.date===day).sort((a,b)=>a.at.localeCompare(b.at)).forEach(e=>m[e.soldier]=e[field]); return m; }
const r1Day = day => r1Map(day,"status");
const r1Notes = day => r1Map(day,"note");
const R1C = {info:"var(--info)",ok:"var(--ok)",ok2:"var(--ok)",warn:"var(--warn)",bad:"var(--bad)"};
const actor = () => (typeof ME!=="undefined"&&ME&&(ME.uname||ME.name||ME.email)) || (S.role==="clerk"?"שלישות":"מ״פ");
const stamp = d => { d.by=actor(); return d; };
const r1By = () => ME?.uname || ME?.name || (S.role==="clerk"?"שלישות":"מ״פ");
const R1_EXTRA=[{id:"shmap",name:"בשמ״פ",color:"ok"},{id:"sick",name:"מחלה",color:"warn"}];
const PRESENT=new Set(["base","army","shmap"]);
function r1Fix(){ if(!S.r1.statuses.length) return; R1_EXTRA.forEach(x=>{ if(!S.r1.statuses.some(y=>y.id===x.id)) S.r1.statuses.push({...x}); }); }
const shmapOn=()=>S.company.shmap!==false;
const inR1=s=>!!s&&!s.off;
const canRoster=()=>S.role==="admin"||S.role==="clerk";
const DIET={celiac:"צליאק",veg:"צמחוני",vegan:"טבעוני"};
const dietTxt=s=>(s.diet||[]).map(k=>DIET[k]).filter(Boolean).join(", ");
function dietStats(day){ const m=r1Day(day); const act=S.soldiers.filter(inR1); const rep=act.some(s=>m[s.id]); const pool=rep?act.filter(s=>PRESENT.has(m[s.id])):act; const o={}; Object.keys(DIET).forEach(k=>o[k]=pool.filter(s=>(s.diet||[]).includes(k)).length); return {o,n:pool.length,rep}; }
function dietCard(day){ if(!shmapOn()) return ""; const d=dietStats(day); return `<section class="card"><div class="row between"><div><div class="eyebrow">${d.rep?"לפי מי שנמצא היום בדוח 1":"לפי כל הרשומים (דוח 1 של היום עוד לא מולא)"}</div><h2>אוכל מיוחד היום</h2></div><span class="pill">${d.n} סועדים</span></div><div class="stats sflex">${Object.entries(DIET).map(([k,v])=>`<div class="stat" style="cursor:default"><b>${d.o[k]}</b><span>${v}</span></div>`).join("")}</div></section>`; }
function r1TeamTable(m,list){ const st=S.r1.statuses; const cell=(ss)=>[...st.map(x=>ss.filter(s=>m[s.id]===x.id).length),ss.filter(s=>!m[s.id]).length,ss.length];
  const rows=S.teams.map(t=>[t,cell(list.filter(s=>s.team===t.id))]).filter(([,c])=>c[c.length-1]);
  return `<section class="card" style="padding:0;overflow-x:auto"><table class="tbl r1t"><thead><tr><th>צוות</th>${st.map(x=>`<th>${h(x.name)}</th>`).join("")}<th>לא דווח</th><th>סה״כ</th></tr></thead><tbody>${rows.map(([t,c])=>`<tr><td><span class="dot c${t.color}"></span> ${h(t.name)}</td>${c.map(v=>`<td>${v||"–"}</td>`).join("")}</tr>`).join("")}<tr class="tot"><td>כל הפלוגה</td>${cell(list).map(v=>`<td>${v}</td>`).join("")}</tr></tbody></table></section>`; }
let r1SumOpen=false;
document.addEventListener("toggle",e=>{ if(e.target.id==="r1sum"){ r1SumOpen=e.target.open; const t=e.target.querySelector("summary>span:last-child"); if(t) t.textContent=r1SumOpen?"הסתרה":"הצגה"; } },true);
function vR1(c){
  r1Fix();
  if(!shmapOn()) return `<div class="row between"><h1>דוח 1</h1>${S.role==="admin"?`<div class="row" style="gap:6px"><span class="small muted">מצב שמ״פ</span><div class="seg" role="group" aria-label="מצב שמ״פ"><button data-act="shmap" data-on="1" aria-pressed="false">פעיל</button><button data-act="shmap" data-on="0" aria-pressed="true">לא פעיל</button></div></div>`:""}</div>
  <div class="note">השמ״פ לא פעיל כרגע. כל הפלוגה במצב ״לא בשמ״פ״ ואין צורך בדיווח יומי. ${S.role==="admin"?"כשהשמ״פ מתחיל, לוחצים ״שמ״פ פעיל״.":"הרס״פ מפעיל את הדוח כשהשמ״פ מתחיל."}</div>
  ${canRoster()?`<div class="row"><button class="btn ghost" data-act="add-soldier">הוספת חייל</button></div>`:""}`;
  const day=c.day||dayKey(), tf=c.t||"all"; const m=r1Day(day), notes=r1Notes(day);
  const ACT=S.soldiers.filter(inR1), OFF=soldiersSorted(S.soldiers.filter(s=>!inR1(s)));
  const list=soldiersSorted(ACT.filter(s=>tf==="all"||s.team===tf));
  const unset=ACT.filter(s=>!m[s.id]).length;
  const last=S.r1.log.filter(e=>e.date===day).sort((a,b)=>b.at.localeCompare(a.at))[0];
  return `<div class="row between"><div class="row" style="gap:10px"><h1>דוח 1</h1></div><div class="row"><button class="mini" data-act="r1-day" data-d="${addDays(day,-1)}" aria-label="יום קודם" ${S.company.callup&&day<=S.company.callup?"disabled":""}>${ICON.back}</button><input type="date" id="r1date" value="${day}" ${S.company.callup?`min="${S.company.callup}"`:""} style="min-height:38px;padding:6px 8px" aria-label="תאריך"><button class="mini" data-act="r1-day" data-d="${addDays(day,1)}" aria-label="יום הבא" style="transform:scaleX(-1)">${ICON.back}</button></div></div>
  <div class="eyebrow" style="margin-top:-6px">${fullDay(day)}${S.company.callup?` · <b style="font-family:var(--body);font-weight:600;color:var(--accent)">${callupTxt(day)}</b>`:""}</div>
  <p class="muted small" style="margin:0">${day===dayKey()?"תמונת המצב של היום.":"המצב ליום "+fmtDay(day)+"."}${last?` עדכון אחרון: ${fmtTime(last.at)}, ${h(last.by)}.`:""}</p>
  ${howto(`${S.company.callup?"":"כדאי להגדיר בהגדרות את תאריך פתיחת הצו, ואז כל יום יסומן כ״יום N לצו״. "}כל עדכון נשמר כרשומה חדשה, והדיווחים של ימים קודמים לא נמחקים. לוחצים על חייל כדי לבחור סטטוס, או ״כולם בבסיס״ ליד שם הצוות.`)}
  <details class="card r1sum" id="r1sum" ${r1SumOpen?"open":""}><summary><span><b>סיכום היום</b> <span class="muted small">${ACT.filter(x=>PRESENT.has(m[x.id])).length} נוכחים · ${unset} לא דווחו${OFF.length?` · ${OFF.length} לא בשמ״פ`:""}</span></span><span class="muted small">${r1SumOpen?"הסתרה":"הצגה"}</span></summary><div class="view" style="gap:12px;margin-top:12px">
  <div class="stats" style="grid-template-columns:repeat(auto-fit,minmax(96px,1fr))">${S.r1.statuses.map(x=>`<div class="stat" style="cursor:default"><b style="color:${R1C[x.color]}">${ACT.filter(s=>m[s.id]===x.id).length}</b><span>${h(x.name)}</span></div>`).join("")}<div class="stat" style="cursor:default"><b>${unset}</b><span>לא דווח</span></div><div class="stat" style="cursor:default"><b>${OFF.length}</b><span>לא בשמ״פ</span></div></div>
  ${r1TeamTable(m,ACT)}
  ${dietCard(day)}
  </div></details>
  <div class="row"><button class="btn ghost" data-act="r1-copy-ask" data-d="${day}">העתקה מאתמול למי שלא דווח</button></div>
  <details class="r1-tools"><summary class="btn ghost">שליחה, ייצוא ועוד</summary><div class="row" style="margin-top:8px"><button class="btn ghost" data-act="r1-xlsx" data-d="${day}">קובץ לשליחה (Excel)</button><button class="btn ghost" data-act="r1-copytext" data-d="${day}">העתקה כהודעה (וואטסאפ)</button><button class="btn ghost" data-act="r1-csv-day" data-d="${day}">הורדת היום (CSV)</button><button class="btn ghost" data-act="r1-csv-all">הורדת כל ההיסטוריה</button>${canRoster()?`<button class="btn ghost" data-act="add-soldier" data-team="${tf==="all"?"":tf}">הוספת חייל</button>`:""}${S.role==="admin"?`<button class="btn ghost" data-act="shmap-off-ask">כיבוי מצב שמ״פ</button>`:""}</div></details>
  ${fbar(tf,"")}
  ${(()=>{ const cl=x=>S.r1.statuses.find(y=>y.id===x);
    const row=s=>{ const st=cl(m[s.id]), open=c.open===s.id; return `<div class="r1-row"><button class="r1-line" data-act="r1-open" data-s="${s.id}" aria-expanded="${open}"><span class="dot c${team(s.team).color}"></span><span class="grow"><span class="nm">${h(s.name)}</span>${s.diet?.length?` <span class="muted small">· ${h(dietTxt(s))}</span>`:""}${notes[s.id]?`<span class="small muted" style="display:block">${h(notes[s.id])}</span>`:""}</span><span class="r1-cur ${st?"on":""}" style="${st?`background:${R1C[st.color]}`:""}">${st?h(st.name):"לא דווח"}</span></button>
    ${open?`<div class="r1" style="margin-top:8px">${S.r1.statuses.map(x=>`<button data-act="r1-set" data-s="${s.id}" data-st="${x.id}" data-d="${day}" aria-pressed="${m[s.id]===x.id}" style="${m[s.id]===x.id?`background:${R1C[x.color]}`:""}">${h(x.name)}</button>`).join("")}<button data-act="r1-note" data-s="${s.id}" data-d="${day}">הערה</button>${canRoster()?`<button data-act="edit-soldier" data-id="${s.id}">פרטים</button><button data-act="r1-off" data-s="${s.id}" title="מוציא את החייל מהרשימות">לא בשמ״פ</button>`:""}</div>`:""}</div>`; };
    const groups=S.teams.map(t=>{ const L=list.filter(s=>s.team===t.id); if(!L.length) return ""; const un=L.filter(s=>!m[s.id]).length;
      return `<div class="grp"><div class="grp-h"><span class="dot c${t.color}"></span>${h(t.name)}<span class="muted small">${L.length-un}/${L.length} דווחו</span>${canRoster()&&un?`<button class="mini" data-act="r1-team-ask" data-t="${t.id}" data-d="${day}">${un===L.length?"כולם בבסיס":`השאר בבסיס (${un})`}</button>`:""}</div><div class="list">${L.map(row).join("")}</div></div>`; }).join("");
    return groups||'<div class="empty">אין חיילים</div>'; })()}
  ${OFF.length?`<details class="card"><summary><b>לא בשמ״פ (${OFF.length})</b> <span class="muted small">לא נספרים בדוח 1 ובאוכל</span></summary><div class="list">${OFF.map(s=>`<div class="li"><div class="grow"><div class="t">${h(s.name)}</div><div class="s">${h(team(s.team).name)}${s.offAt?" · מ־"+fmtDay(s.offAt):""}</div></div>${canRoster()?`<button class="mini" data-act="r1-on" data-s="${s.id}">החזרה לשמ״פ</button>`:""}</div>`).join("")}</div></details>`:""}`;
}

/* ---------- xlsx (real Excel file, RTL, several sheets) ---------- */
function xlsxBlob(sheets){
  const esc=v=>String(v??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,"");
  const col=i=>{ let s=""; i++; while(i){ const r=(i-1)%26; s=String.fromCharCode(65+r)+s; i=Math.floor((i-1)/26); } return s; };
  const z=new JSZip();
  z.file("[Content_Types].xml",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`);
  z.file("_rels/.rels",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  z.file("xl/workbook.xml",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView/></bookViews><sheets>${sheets.map((s,i)=>`<sheet name="${esc(s.name).slice(0,31)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join("")}</sheets></workbook>`);
  z.file("xl/_rels/workbook.xml.rels",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_,i)=>`<Relationship Id="rId${i+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join("")}<Relationship Id="rId${sheets.length+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
  z.file("xl/styles.xml",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="3"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><name val="Arial"/></font><font><b/><sz val="14"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF1E9DA"/></patternFill></fill></fills><borders count="2"><border/><border><left style="thin"><color rgb="FFBBBBBB"/></left><right style="thin"><color rgb="FFBBBBBB"/></right><top style="thin"><color rgb="FFBBBBBB"/></top><bottom style="thin"><color rgb="FFBBBBBB"/></bottom></border></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="4"><xf/><xf fontId="1" fillId="2" borderId="1" applyFont="1" applyFill="1" applyBorder="1"/><xf fontId="2" applyFont="1"/><xf borderId="1" applyBorder="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`);
  sheets.forEach((sh,i)=>{ const widths=sh.widths||[];
    const rows=sh.rows.map((r,ri)=>{ const st=sh.style?.[ri]??0; return `<row r="${ri+1}">${r.map((v,ci)=>{ if(v===null||v===undefined||v==="") return st?`<c r="${col(ci)}${ri+1}" s="${st}"/>`:""; const ref=col(ci)+(ri+1); return typeof v==="number"?`<c r="${ref}" s="${st}"><v>${v}</v></c>`:`<c r="${ref}" s="${st}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`; }).join("")}</row>`; }).join("");
    z.file(`xl/worksheets/sheet${i+1}.xml`,`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView rightToLeft="1" workbookViewId="0"/></sheetViews>${widths.length?`<cols>${widths.map((w,ci)=>`<col min="${ci+1}" max="${ci+1}" width="${w}" customWidth="1"/>`).join("")}</cols>`:""}<sheetData>${rows}</sheetData></worksheet>`); });
  return z.generateAsync({type:"blob",mimeType:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
}
async function r1Xlsx(day){
  r1Fix(); const st=S.r1.statuses, sn=id=>st.find(x=>x.id===id)?.name||"לא דווח";
  const ACT=soldiersSorted(S.soldiers.filter(inR1)), m=r1Day(day), n=r1Notes(day);
  const cu=d=>S.company.callup?" · "+callupTxt(d):"";
  // daily
  const D=[], Ds=[]; const add=(r,s=0)=>{ D.push(r); Ds.push(s); };
  add([`דוח 1 יומי · ${S.company.name}`],2); add([`${fullDay(day)}${cu(day)} · הופק ${fmtTime(new Date().toISOString())} ע״י ${actor()}`]); add([]);
  add(["צוות",...st.map(x=>x.name),"לא דווח","סה״כ"],1);
  const cnt=ss=>[...st.map(x=>ss.filter(s=>m[s.id]===x.id).length),ss.filter(s=>!m[s.id]).length,ss.length];
  S.teams.forEach(t=>{ const ss=ACT.filter(s=>s.team===t.id); if(ss.length) add([t.name,...cnt(ss)],3); }); add(["כל הפלוגה",...cnt(ACT)],1);
  add([]); const ds=dietStats(day); add(["אוכל מיוחד",...Object.values(DIET)],1); add([ds.rep?"נוכחים היום":"כל הרשומים",...Object.keys(DIET).map(k=>ds.o[k])],3);
  add([]); add(["#","שם","מ״א","צוות","תפקיד","סטטוס","הערה","אוכל"],1);
  ACT.forEach((s,i)=>add([i+1,s.name,s.pn,team(s.team).name,s.role||"",sn(m[s.id]),n[s.id]||"",dietTxt(s)],3));
  const OFF=soldiersSorted(S.soldiers.filter(s=>!inR1(s))); if(OFF.length){ add([]); add([`לא בשמ״פ (${OFF.length})`],1); OFF.forEach(s=>add(["",s.name,s.pn,team(s.team).name],3)); }
  // weekly: 7 days ending on day
  const days=[...Array(7)].map((_,i)=>addDays(day,i-6)).filter(d=>!S.company.callup||d>=S.company.callup);
  const W=[], Ws=[]; const addW=(r,s=0)=>{ W.push(r); Ws.push(s); };
  addW([`דוח 1 שבועי · ${S.company.name}`],2); addW([`${fmtDay(days[0])} – ${fmtDay(day)}`]); addW([]);
  const mm=days.map(d=>r1Day(d));
  addW(["סטטוס",...days.map(d=>fmtDay(d)+(callupN(d)!==null?` (יום ${callupN(d)})`:""))],1);
  st.forEach(x=>addW([x.name,...mm.map(mp=>ACT.filter(s=>mp[s.id]===x.id).length)],3)); addW(["לא דווח",...mm.map(mp=>ACT.filter(s=>!mp[s.id]).length)],3);
  addW([]); addW(["שם","מ״א","צוות",...days.map(d=>fmtDay(d))],1);
  ACT.forEach(s=>addW([s.name,s.pn,team(s.team).name,...mm.map(mp=>mp[s.id]?sn(mp[s.id]):"")],3));
  const blob=await xlsxBlob([{name:"יומי",rows:D,style:Ds,widths:[16,22,12,12,12,12,22,14]},{name:"שבועי",rows:W,style:Ws,widths:[22,12,12,...days.map(()=>14)]}]);
  await offer(`דוח1_${day}.xlsx`, blob);
}

/* ---------- read-only reports ---------- */
const REPORTS = {r1:"דוח 1",zalam:"דוח צל״ם",credit:"מה חסר בזיכוי",deps:"הפקדות",log:"יומן פעולות",comm:"דוח קשר",weapon:"נשקים",veh:"רכבים",roles:"תפקידים והסמכות"};
const COMM_RE=/קשר|מכשיר|710|רדיו|אנטנה|מגן|PRC|סוללות/i;
function repTitle(k){ const [b,t]=String(k).split(":"); return (REPORTS[b]||b)+(t?" – "+team(t).name:""); }
function reportData(kk){
  const [k,tid]=String(kk).split(":"); const inT=s=>!tid||s?.team===tid; const SOL=S.soldiers.filter(inT);
  if(k==="r1"){ const today=dayKey(), m=r1Day(today), n=r1Notes(today); const ss=soldiersSorted(SOL.filter(inR1)); return {link:ss.map(s=>["edit-soldier",s.id]),head:["תאריך","שם","מ״א","צוות","סטטוס היום","הערה"],rows:ss.map(s=>[fmtDay(today)+(S.company.callup?" · "+callupTxt(today):""),s.name,s.pn,team(s.team).name,S.r1.statuses.find(x=>x.id===m[s.id])?.name||"לא דווח",n[s.id]||""])}; }
  if(k==="zalam"||k==="weapon"||k==="comm"){ const L=S.assets.filter(a=>(k==="comm"?COMM_RE.test(a.type):a.cat===k)&&(!tid||inT(sol(a.holder)))).sort((a,b)=>a.type.localeCompare(b.type)||a.serial.localeCompare(b.serial)); return {link:L.map(a=>["asset",a.id]),head:["סוג","מספר","מחזיק","צוות","חתום","סטטוס","הערה"],rows:L.map(a=>{const s=sol(a.holder); return [a.type,a.serial,s?.name||"מחסן",s?team(s.team).name:"",s?(holderItem(a)?.signedDoc?"כן":"לא"):"",ASTAT[a.status][0],a.note];})}; }
  if(k==="log"){ const K={sign:"החתמה",transfer:"העברה",return:"החזרה למחסן",issue:"החתמה מהמחסן",deposit:"הפקדה",withdraw:"משיכה מהפקדה"};
    const E=[...S.docs.filter(d=>inT(sol((d.to||d.soldier).id))||!tid).map(d=>[d.at,d.by||"",K[d.kind]||d.kind,`${d.kind==="transfer"?d.from.name+" ← "+d.to.name:(d.to||d.soldier).name} · ${d.items.length===1?(d.items[0].type||d.items[0].name)+" "+(d.items[0].serial||""):d.items.length+" פריטים"}`]),
      ...S.assets.flatMap(a=>a.history.filter(e=>e.kind==="status").filter(()=>!tid||inT(sol(a.holder))).map(e=>[e.at,e.by||"","שינוי סטטוס",`${a.type} ${a.serial} · ${ASTAT[e.status]?.[0]||""}${e.note?" · "+e.note:""}`])),
      ...S.r1.log.filter(r=>!tid||inT(sol(r.soldier))).map(r=>[r.at,r.by||"","דוח 1",`${sol(r.soldier)?.name||""} · ${r.date} · ${S.r1.statuses.find(x=>x.id===r.status)?.name||r.status}${r.note?" · "+r.note:""}`])]
      .sort((a,b)=>b[0].localeCompare(a[0])).slice(0,800);
    return {head:["זמן","משתמש","פעולה","פרטים"],rows:E.map(e=>[fmtTime(e[0]),e[1],e[2],e[3]])}; }
  if(k==="credit"){ const L=soldiersSorted(SOL).flatMap(s=>owes(s).map(i=>({s,i,a:i.assetId&&asset(i.assetId)}))); return {link:L.map(x=>["soldier",x.s.id]),head:["שם","צוות","טלפון","פריט","סוג","מספר","כמות","מופקד"],rows:L.map(x=>[x.s.name,team(x.s.team).name,x.s.phone||"",x.i.name,x.a?.type||"",x.a?.serial||"",x.i.qty||1,x.i.dep?"כן":""])}; }
  if(k==="deps"){ const L=depNow().filter(x=>inT(x.s)); return {link:L.map(x=>["soldier",x.s.id]),head:["שם","צוות","פריט","מספר","הופקד","סיבה","קיבל"],rows:L.map(x=>[x.s.name,team(x.s.team).name,x.it.name,x.a?.serial||"",fmtTime(x.it.dep.at),x.it.dep.note||"",x.it.dep.recv||""])}; }
  if(k==="veh") return {head:["סוג","מספר רישוי","נהג","סטטוס","הערה"],rows:S.vehicles.map(v=>[v.type,v.plate,sol(v.driver)?.name||"",ASTAT[v.status][0],v.note])};
  const so=soldiersSorted(SOL); return {link:so.map(s=>["edit-soldier",s.id]),head:["שם","צוות","תפקיד","הסמכות"],rows:so.map(s=>[s.name,team(s.team).name,s.role,s.quals.join(", ")])};
}
const REP_GROUPS=[["יומי",[["r1","מי נמצא איפה היום"]]],["ציוד",[["zalam","כל הצל״ם, מי מחזיק ומה חתום"],["weapon","כל הנשקים"],["comm","מכשירי קשר וציוד קשר"],["veh","רכבים ונהגים"],["deps","מה מופקד עכשיו ברס״פיה"]]],["זיכוי",[["credit","פריטים שעוד לא חזרו למחסן"]]],["אנשים",[["roles","תפקידים והסמכות"]]],["מעקב",[["log","כל הפעולות לפי זמן"]]]];
function vReportsIndex(){ return `<h1>דוחות</h1>${S.role==="admin"?"":'<p class="muted small" style="margin:0">צפייה בלבד</p>'}${REP_GROUPS.map(([g,L])=>`<section class="grp"><div class="grp-h">${g}</div><div class="list">${L.filter(([k])=>REPORTS[k]).map(([k,d])=>`<button class="li" data-act="rep-open" data-k="${k}"><div class="grow"><div class="t">${REPORTS[k]}</div><div class="s">${d}</div></div>${chev}</button>`).join("")}</div></section>`).join("")}`; }
function shareBox(k){
  if(!canShare(k)) return "";
  const sh=(S.shares||[]).find(x=>x.kind===k);
  if(!sh && ME.role!=="admin") return "";
  const tl=(k==="zalam"&&ME.role==="admin")?teamLinks():"";
  if(!sh) return tl+`<div class="row"><button class="btn ghost" data-act="share-create" data-k="${k}">קישור צפייה ל${h(repTitle(k))}</button><span class="small muted">מי שמקבל את הקישור רואה את הדוח המעודכן, בלי כניסה ובלי אפשרות לשנות.</span></div>`;
  return `<div class="note" style="margin:0">קישור צפייה פעיל ל${h(repTitle(k))}: <b dir="ltr" style="word-break:break-all">${h(shareUrl(sh.token))}</b><div class="row" style="margin-top:6px"><button class="mini" data-act="share-copy" data-t="${sh.token}">העתקה</button><a class="mini" style="text-decoration:none" href="https://wa.me/?text=${encodeURIComponent(repTitle(k)+" – "+S.company.name+"\n"+shareUrl(sh.token))}" target="_blank" rel="noopener">שליחה בוואטסאפ</a>${ME.role==="admin"?`<button class="mini danger" data-act="share-del" data-t="${sh.token}">ביטול הקישור</button>`:""}</div><div class="small muted" style="margin-top:4px">${shareAlive(sh)?`בתוקף עד ${fullDay(dayKey(shareExp(sh)))}`:`<b style="color:var(--danger,#b3261e)">פג התוקף, הקישור לא עובד</b>`} · <button class="link" data-act="share-renew" data-t="${sh.token}">חידוש ל־${SHARE_DAYS} יום</button></div><div class="small muted" style="margin-top:4px">כל מי שיש לו את הקישור יכול לראות את הדוח, כולל שמות ומספרים אישיים. כשמבטלים, הקישור מפסיק לעבוד מיד.</div></div>`+tl;
}
function teamLinks(){
  const L=S.teams.map(t=>({t,sh:(S.shares||[]).find(x=>x.kind==="zalam:"+t.id),n:S.assets.filter(a=>a.cat==="zalam"&&sol(a.holder)?.team===t.id).length}));
  const missing=L.filter(x=>!x.sh).length;
  return `<section class="card"><div class="row between"><h2>דוח צל״ם לסמלים ולמפק״צים</h2><div class="row"><button class="btn ghost" data-act="night-open">עדכון לילי לוואטסאפ</button>${L.some(x=>x.sh)?`<button class="btn ghost" data-act="share-renew-all">חידוש כל הקישורים ל־${SHARE_DAYS} יום</button>`:""}${missing?`<button class="btn" data-act="share-teams">${missing===L.length?"יצירת קישור לכל צוות":"יצירת הקישורים החסרים"}</button>`:""}</div></div>
  <p class="muted small" style="margin:0">לכל צוות קישור משלו, לצפייה בלבד. הסמל והמפק״ץ רואים רק את הצל״ם של החיילים בצוות שלהם, מתעדכן לבד, בלי כניסה לאפליקציה.</p>
  <div class="list">${L.map(({t,sh,n})=>`<div class="li" style="cursor:default;flex-wrap:wrap"><span class="dot c${t.color}"></span><div class="grow"><div class="t">${h(t.name)}</div><div class="s">${n} פריטי צל״ם${!sh?" · אין קישור עדיין":shareAlive(sh)?` · בתוקף עד ${fmtDay(dayKey(shareExp(sh)))}`:" · פג התוקף"}</div></div>${sh?`<button class="mini" data-act="share-copy" data-t="${sh.token}">העתקה</button><a class="mini" style="text-decoration:none" href="https://wa.me/?text=${encodeURIComponent(repTitle("zalam:"+t.id)+" – "+S.company.name+"\n"+shareUrl(sh.token))}" target="_blank" rel="noopener">וואטסאפ</a><button class="mini danger" data-act="share-del" data-t="${sh.token}">ביטול</button>`:""}</div>`).join("")}</div></section>`;
}
function vReports(c){
  if(!c.k) return vReportsIndex();
  const k0=c.k||"r1"; const tf=(k0!=="veh"&&c.t&&S.teams.some(x=>x.id===c.t))?c.t:"all"; const k=tf==="all"?k0:k0+":"+tf; const d0=reportData(k);
  const oneDay=d0.head[0]==="תאריך"&&d0.rows.length>0&&d0.rows.every(r=>r[0]===d0.rows[0][0]);
  const d=oneDay?{...d0,head:d0.head.slice(1),rows:d0.rows.map(r=>r.slice(1))}:d0; const mono=d.head.map(x=>x.includes("מספר")||x==="מ״א");
  return `${backBtn("דוחות")}<h1>${h(REPORTS[k0]||"דוח")}</h1>
  ${k0!=="veh"?fbar(tf,""):""}
  <div class="row between"><span class="muted small">${oneDay?h(d0.rows[0][0])+" · ":""}נכון ל־${fmtTime(new Date().toISOString())} · ${d.rows.length} שורות</span><button class="btn ghost" data-act="rep-csv" data-k="${k}">הורדה לאקסל (CSV)</button></div>${shareBox(k)}
  ${S.role==="admin"&&d.link?'<p class="muted small" style="margin:0">לחיצה על שורה פותחת אותה לעריכה.</p>':""}
  <div class="tbl"><table><thead><tr>${d.head.map(x=>`<th>${h(x)}</th>`).join("")}</tr></thead><tbody>${d.rows.map((r,ri)=>`<tr${S.role==="admin"&&d.link?.[ri]?` data-act="${d.link[ri][0]}" data-id="${d.link[ri][1]}" style="cursor:pointer"`:""}>${r.map((v,i)=>`<td${mono[i]?' class="serial"':""}>${h(v)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
  ${S.role==="admin"?`<p class="note">כדי לתת למישהו גישה לצפייה בלבד: הגדרות ← משתמשים והרשאות. הוא נכנס עם חשבון Google שלו לאותו קישור ורואה רק את הדוחות.</p>`:""}`;
}

/* ---------- settings ---------- */
/* settings open as a short index; each part is its own screen, so the phone Back returns to the index */
function settingsLayout(c){ const vw=$("#view"), idx=$("#setIndex"); if(!idx) return; const secs=[...vw.querySelectorAll(":scope > section.card")]; secs.forEach((x,i)=>{ if(!x.id) x.id="sec-x"+i; });
  const open=c.sec&&secs.find(x=>x.id==="sec-"+c.sec);
  if(open){ secs.forEach(x=>x.hidden=x!==open); idx.remove(); const h2=open.querySelector("h2"); vw.querySelector("h1").textContent=h2?h2.textContent:"הגדרות"; if(h2) h2.hidden=true; }
  else { secs.forEach(x=>x.hidden=true);
    const G=[["הפלוגה והציוד",["co","teams","tpl","r1st"]],["אנשים",["users"]],["מתקדם",null]]; const used=new Set(G.flatMap(g=>g[1]||[]));
    const row=x=>`<button class="li" data-act="set-open" data-sec="${x.id.slice(4)}"><div class="grow"><div class="t">${h(x.querySelector("h2")?.textContent||"")}</div></div>${chev}</button>`;
    idx.outerHTML=G.map(([g,ids])=>{ const L=ids?ids.map(k=>secs.find(x=>x.id==="sec-"+k)).filter(Boolean):secs.filter(x=>!used.has(x.id.slice(4))); if(!L.length) return "";
      return ids?`<section class="grp"><div class="grp-h">${g}</div><div class="list">${L.map(row).join("")}</div></section>`:`<details class="grp adv"><summary class="grp-h">${g} <span class="muted small">(${L.length})</span></summary><div class="list">${L.map(row).join("")}</div></details>`; }).join(""); } }
function vSettings(){
  return `${backBtn()}<h1>הגדרות</h1>
  <div class="list" id="setIndex"></div>
  <section class="card" id="sec-co"><h2>הפלוגה</h2><div class="fgrid"><label class="f">שם הפלוגה<input id="set-name" value="${h(S.company.name)}"></label><label class="f">פנייה בברכה (למי שאין לו שם)<input id="set-greet" value="${h(S.company.greet)}"></label><label class="f">תאריך פתיחת הצו<input id="set-callup" type="date" value="${h(S.company.callup||"")}"></label></div>${S.company.callup?`<p class="small muted" style="margin:0">היום ${callupTxt(dayKey())} (נפתח ב־${fullDay(S.company.callup)}). דוח 1 מתחיל מהתאריך הזה.</p>`:""}
    <div class="row"><span class="small muted">סמל הפלוגה:</span>${S.company.logo&&S.company.logo!=="builtin"?`<img src="${h(S.company.logo)}" alt="" style="height:44px">`:S.company.logo===""?'<span class="small muted">אין</span>':'<span class="logo" aria-hidden="true"></span>'}<label class="mini" style="cursor:pointer">העלאת סמל<input type="file" id="set-logo" accept="image/*" hidden></label>${S.company.logo!==""?'<button class="mini danger" data-act="logo-del">הסרה</button>':""}</div></section>
  <section class="card" id="sec-teams"><h2>הצוותים</h2><p class="muted small" style="margin:0">השמות זמניים. לכל צוות צבע קבוע שמופיע בכל המסכים.</p>
    ${S.teams.map((t,i)=>`<div class="row"><span class="dot c${t.color}" style="width:18px;height:18px"></span><input data-team-name="${t.id}" value="${h(t.name)}" style="flex:1" aria-label="שם צוות ${i+1}"><select data-team-sgt="${t.id}" aria-label="סמל ${h(t.name)}"><option value="">סמל: לא נבחר</option>${soldiersSorted(S.soldiers.filter(x=>x.team===t.id)).map(x=>`<option value="${x.id}" ${t.sgt===x.id?"selected":""}>סמל: ${h(x.name)}</option>`).join("")}</select><select data-team-cmd="${t.id}" aria-label="מפק״ץ ${h(t.name)}"><option value="">מפק״ץ: לא נבחר</option>${soldiersSorted(S.soldiers.filter(x=>x.team===t.id)).map(x=>`<option value="${x.id}" ${t.cmd===x.id?"selected":""}>מפק״ץ: ${h(x.name)}</option>`).join("")}</select><select data-team-stick="${t.id}" aria-label="צבע מדבקה של ${h(t.name)}">${STICK.map(([k,l])=>`<option value="${k}" ${stick(t)[0]===k?"selected":""}>מדבקה ${l}</option>`).join("")}</select></div>`).join("")}
    <button class="btn ghost" data-act="stickers">הדפסת מדבקות שם לנשקים</button></section>
  <section class="card" id="sec-tpl"><h2>תבנית ההחתמה הכללית</h2><p class="muted small" style="margin:0">הרשימה נטענת לכל חייל חדש. פריט מסוג ״נשק״ או ״צל״ם״ מקושר למספר מהמלאי.</p>
    <div class="list">${S.template.map((tp,i)=>`<div class="li" style="cursor:default;flex-wrap:wrap"><input data-tpl-name="${tp.id}" value="${h(tp.name)}" style="flex:2;min-width:140px" aria-label="שם פריט"><input data-tpl-qty="${tp.id}" type="number" min="1" value="${tp.qty}" style="width:72px" aria-label="כמות"><select data-tpl-kind="${tp.id}" aria-label="סוג"><option value="">פריט רגיל</option><option value="weapon" ${tp.kind==="weapon"?"selected":""}>נשק (עם מספר)</option><option value="zalam" ${tp.kind==="zalam"?"selected":""}>צל״ם (עם מספר)</option></select><button class="mini" data-act="tpl-up" data-i="${i}" aria-label="הזזה למעלה">▲</button><button class="mini danger" data-act="tpl-del" data-id="${tp.id}">מחיקה</button></div>`).join("")}</div>
    <div class="row"><button class="btn ghost" data-act="tpl-add">+ פריט לתבנית</button><button class="btn ghost" data-act="tpl-apply">הוספת פריטים חדשים מהתבנית לכל החיילים</button></div></section>
  <section class="card" id="sec-r1st"><h2>סטטוסים של דוח 1</h2><p class="muted small" style="margin:0">זמני, עד שנגדיר יחד את השדות ואת ההבדל בין ״בצבא״ ל״בבסיס״.</p>
    ${S.r1.statuses.map(x=>`<input data-r1-name="${x.id}" value="${h(x.name)}" aria-label="סטטוס">`).join("")}</section>
  ${(ME.owner||COMPANIES.length>1)?`<section class="card" id="sec-cos"><h2>${ME.owner?"פלוגות במערכת":"הפלוגות שלי"}</h2>${ME.owner?'<p class="muted small" style="margin:0">רק אתה רואה את החלק הזה. כל פלוגה רואה רק את הנתונים, המשתמשים והסמל שלה.</p>':""}
    <div class="list">${COMPANIES.map(c=>`<button class="li" data-act="pick-co" data-cid="${h(c.cid)}"><div class="grow"><div class="t">${h(c.name)}</div></div>${c.cid===CID?'<span class="pill p-info">פתוחה עכשיו</span>':'<span class="small muted">מעבר ←</span>'}</button>`).join("")}</div>
    ${ME.owner?`<div class="fgrid"><label class="f">שם פלוגה חדשה<input id="nc-name" placeholder="פלוגה א׳ 699"></label><label class="f">מייל של המ״פ שלה<input id="nc-admin" type="email" dir="ltr" placeholder="name@gmail.com"></label></div><button class="btn" data-act="co-create">פתיחת פלוגה</button><p class="note" style="margin:0">המ״פ נכנס לאותו קישור עם המייל הזה, ובכניסה הראשונה בוחר איך להתחיל (פלוגה ריקה או טעינה מקובץ). משם הוא מוסיף את האנשים שלו.</p>`:""}</section>`:""}
  <section class="card" id="sec-audit"><h2>יומן פעולות במסד הנתונים</h2>
    <p class="muted small" style="margin:0">כל שינוי נשמר עם מזהה פעולה ייחודי, מי עשה אותו, מתי ומה השתנה. השרת דוחה שינוי שלא נרשם ביומן, ואי אפשר לערוך או למחוק רשומות ביומן.</p>
    <div class="row"><button class="btn ghost" data-act="audit-load">הצגת 300 הפעולות האחרונות</button>${AUD?`<button class="btn ghost" data-act="audit-csv">הורדה לאקסל (CSV)</button>`:""}</div>
    ${AUD?`<div class="tbl"><table><thead><tr><th>מזהה</th><th>זמן</th><th>משתמש</th><th>פעולה</th><th>רשומה</th><th>מה השתנה</th></tr></thead><tbody>${AUD.map(e=>`<tr><td class="serial" style="white-space:nowrap">${h(e.id)}</td><td style="white-space:nowrap">${fmtTime(e.at)}</td><td>${h(e.name||e.by)}</td><td>${({create:"יצירה",update:"עדכון",del:"מחיקה",set:"הגדרה"})[e.op]||h(e.op)}</td><td>${h(e.col)} · ${h(e.label)}</td><td style="max-width:340px;white-space:normal;font-size:.8rem">${h(e.diff)}</td></tr>`).join("")||'<tr><td colspan="6">עוד אין פעולות</td></tr>'}</tbody></table></div>`:""}
  </section>
  <section class="card" id="sec-drive"><h2>תיקיית דרייב למסמכים חתומים</h2>
    <p class="muted small" style="margin:0">כל טופס חתום (החתמה, העברה, החזרה) נשמר אוטומטית כ־PDF בתיקייה. בדרייב: לחיצה ימנית על התיקייה ← שיתוף ← העתקת קישור, ולהדביק כאן.</p>
    <label class="f">קישור לתיקייה<input id="drive-link" dir="ltr" value="${h(S.drive?.url||"")}" placeholder="https://drive.google.com/drive/folders/…"></label>
    <div class="row"><button class="btn" data-act="drive-save">${S.drive?.id?"עדכון התיקייה":"שמירה וחיבור"}</button>${S.drive?.id?`<button class="btn ghost" data-act="drive-sync">העלאה עכשיו</button><a class="mini" style="text-decoration:none" target="_blank" rel="noopener" href="https://drive.google.com/drive/folders/${h(S.drive.id)}">פתיחת התיקייה</a>`:""}</div>
    <p class="small muted" style="margin:0">${S.drive?.id?`מחובר לתיקייה <b>${h(S.drive.name||"")}</b> · ${Object.keys(S.drive.done||{}).length} מסמכים בתיקייה · ${drivePending().length} ממתינים${drivePending().length&&!gTok?". הם יעלו אחרי לחיצה על ״העלאה עכשיו״ (פעם אחת בכל כניסה)":""}`:"עוד לא מחובר. בפעם הראשונה Google תבקש אישור גישה לדרייב."}</p></section>
  <section class="card" id="sec-users"><h2>משתמשים והרשאות</h2>
    <p class="muted small" style="margin:0">כל משתמש נכנס עם חשבון Google שלו. מ״פ, סמ״פ ורס״פים = גישה מלאה. שלישות = רואה ועורכת רק את דוח 1. סמל = רואה את דוח הצל״ם של הצוות שלו ומעביר ציוד בין חיילים, בלי שום דבר אחר (בוחרים לו צוות אחרי ההוספה). צופה = רואה דוחות ומוריד, בלי לשנות. אפשר לשנות תפקיד: מוסיפים שוב את אותו מייל עם התפקיד החדש.</p>
    <div class="list">${USERS.map(u=>`<div class="li" style="cursor:default"><div class="grow"><input data-user-name="${h(u.email)}" value="${h(u.name||"")}" placeholder="שם לברכה (למשל אביה)" aria-label="שם של ${h(u.email)}" style="min-height:36px;padding:4px 8px;margin-bottom:4px;max-width:240px"><div class="t" dir="ltr" style="text-align:right">${h(u.email)}</div><div class="s">${u.title?h(u.title)+" · ":""}${{admin:"גישה מלאה",clerk:"דוח 1 בלבד",sgt:"דוח צל״ם והעברות",viewer:"צפייה בלבד"}[u.role]||h(u.role)}</div>${u.role==="sgt"?`<select data-user-team="${h(u.email)}" aria-label="צוות" style="min-height:36px;padding:4px 8px;margin-top:4px"><option value="">כל הצוותים</option>${S.teams.map(t=>`<option value="${t.id}" ${u.team===t.id?"selected":""}>${h(t.name)}</option>`).join("")}</select>`:""}</div>${u.email===ME.email?`<select data-my-title aria-label="התפקיד שלי" style="min-height:36px;padding:4px 8px">${["","מ״פ","סמ״פ","רס״פ מוביל","רס״פ"].map(t=>`<option value="${t}" ${(u.title||"")===t?"selected":""}>${t||"התפקיד שלי…"}</option>`).join("")}</select><span class="pill p-info">אתה</span>`:`<button class="mini danger" data-act="user-del" data-e="${h(u.email)}">הסרה</button>`}</div>`).join("")||'<div class="empty">טוען…</div>'}</div>
    <div class="fgrid"><label class="f">שם<input id="nu-name" placeholder="למשל עידו"></label><label class="f">כתובת Gmail<input id="nu-email" type="email" dir="ltr" placeholder="name@gmail.com"></label><label class="f">הרשאה<select id="nu-role"><option value="admin|מ״פ">מ״פ (גישה מלאה)</option><option value="admin|סמ״פ">סמ״פ (גישה מלאה)</option><option value="admin|רס״פ מוביל">רס״פ מוביל (גישה מלאה)</option><option value="admin|רס״פ">רס״פ (גישה מלאה)</option><option value="sgt|סמל">סמל (דוח צל״ם והעברות)</option><option value="clerk|שלישות" selected>שלישות (דוח 1 בלבד)</option><option value="viewer|צופה">צופה (צפייה בלבד)</option></select></label></div>
    <button class="btn" data-act="user-add">הוספת משתמש</button>
    <div class="note">הקישור לשליחה: <b dir="ltr">${h(location.origin+location.pathname)}</b> <button class="mini" data-act="copy-link">העתקה</button><br>מי שתוסיף כאן נכנס בו עם אותו חשבון Google ורואה רק את מה שמותר לו.</div>
    <div class="row"><button class="btn ghost" data-act="role" data-r="clerk">תצוגה מקדימה כשלישות</button><button class="btn ghost" data-act="role" data-r="viewer">תצוגה מקדימה כצופה</button></div></section>
  <section class="card" id="sec-data"><h2>נתונים</h2><p class="small muted" style="margin:0">גרסה 01.12 11:09</p><p class="muted small" style="margin:0">הנתונים נשמרים בשרת המשותף (Firebase, תל אביב) וגם במכשיר, כך שאפשר לעבוד בלי אינטרנט. מחובר כ־<b dir="ltr">${h(ME.email)}</b> · <button class="link" data-act="logout">יציאה</button></p>
    <div class="row"><button class="btn ghost" data-act="backup">הורדת גיבוי (JSON)</button><label class="btn ghost" style="cursor:pointer">טעינת גיבוי<input type="file" id="restore" accept=".json,application/json" hidden></label></div>
    <div class="row"><button class="btn danger" data-act="wipe">פלוגה ריקה (מחיקת כל הנתונים)</button>${S.sample||!S.soldiers.length?'<button class="btn danger" data-act="reseed">טעינת נתוני הדוגמה</button>':""}</div></section>`;
}

/* ============ search ============ */
function doSearch(q){
  const box=$("#results"); q=q.trim(); if(!q){ box.hidden=true; return; }
  const n=norm(q);
  const ss=S.soldiers.filter(s=>s.name.includes(q)||s.pn.includes(n)).slice(0,8);
  const as=S.assets.filter(a=>norm(a.serial).includes(n)||a.type.includes(q)).slice(0,10);
  box.innerHTML = (!ss.length&&!as.length) ? `<div class="empty">לא נמצא חייל או פריט עבור ״${h(q)}״</div>` :
   (ss.length?`<div class="res-h">חיילים</div>`+ss.map(s=>{const st=sStatus(s); return `<button class="res" data-act="soldier" data-id="${s.id}"><span class="dot c${team(s.team).color}"></span><div class="grow"><div><b>${h(s.name)}</b></div><div class="small muted">${h(team(s.team).name)} · <span class="serial">${h(s.pn)}</span></div></div><span class="pill ${st.c}">${st.t}</span></button>`;}).join(""):"")+
   (as.length?`<div class="res-h">נשקים וצל״ם</div>`+as.map(a=>`<div class="res" style="cursor:default"><div class="grow" data-act="asset" data-id="${a.id}" style="cursor:pointer"><div><span class="serial"><b>${h(a.serial)}</b></span> <span class="small muted">${h(a.type)}</span> <span class="pill ${ASTAT[a.status][1]}">${ASTAT[a.status][0]}</span></div><div class="small muted">${assetLine(a)}</div></div><button class="mini" data-act="transfer" data-id="${a.id}">${a.holder?"העבר ל…":"החתמה…"}</button></div>`).join(""):"");
  box.hidden=false;
}
function closeSearch(){ $("#results").hidden=true; $("#q").value=""; $("#q").blur(); }

/* ============ signature pad ============ */
function mountSig(id, key){
  const cv=document.getElementById(id); if(!cv) return null;
  const box=cv.parentElement; const r=box.getBoundingClientRect(); const dpr=Math.max(1,window.devicePixelRatio||1);
  cv.width=Math.round(r.width*dpr); cv.height=Math.round(r.height*dpr);
  const x=cv.getContext("2d"); x.scale(dpr,dpr); x.lineWidth=2.6; x.lineCap="round"; x.lineJoin="round"; x.strokeStyle="#14213a"; x.fillStyle="#14213a";
  const hint=box.querySelector(".hint");
  if(draftSig[key]){ const img=new Image(); img.onload=()=>x.drawImage(img,0,0,r.width,r.height); img.src=draftSig[key]; if(hint) hint.hidden=true; }
  let down=false, lx=0, ly=0;
  const pt=e=>{ const b=cv.getBoundingClientRect(); return [e.clientX-b.left, e.clientY-b.top]; };
  cv.onpointerdown=e=>{ e.preventDefault(); cv.setPointerCapture(e.pointerId); down=true; [lx,ly]=pt(e); x.beginPath(); x.arc(lx,ly,1.2,0,7); x.fill(); if(hint) hint.hidden=true; };
  cv.onpointermove=e=>{ if(!down) return; const [nx,ny]=pt(e); x.beginPath(); x.moveTo(lx,ly); x.lineTo(nx,ny); x.stroke(); lx=nx; ly=ny; };
  cv.onpointerup=cv.onpointercancel=()=>{ if(!down) return; down=false; draftSig[key]=cv.toDataURL("image/png"); };
  return cv;
}
function sigData(key){
  const d=draftSig[key]; if(!d) return Promise.resolve(null);
  return new Promise(res=>{ const img=new Image(); img.onload=()=>{ const w=480, hh=Math.round(img.height*w/img.width); const c=document.createElement("canvas"); c.width=w; c.height=hh; c.getContext("2d").drawImage(img,0,0,w,hh); res(c.toDataURL("image/png")); }; img.src=d; });
}

/* ============ sheets ============ */
function sheet(html){ $("#sheetHost").innerHTML=`<div class="scrim" data-act="sheet-close-bg"><div class="sheet" role="dialog" aria-modal="true"><div class="grab" aria-hidden="true"></div>${html}</div></div>`; syncHist(); }
function closeSheet(){ const host=$("#sheetHost"); if(!host.firstElementChild) return; host.innerHTML=""; syncHist(); }
/* drag a sheet down from its top to close it */
let sdrag=null;
document.addEventListener("touchstart",e=>{ const sh=e.target.closest&&e.target.closest(".sheet"); if(!sh||sh.scrollTop>0||e.target.closest("canvas,input,textarea,select,.list")) return; sdrag={sh,y0:e.touches[0].clientY,dy:0}; },{passive:true});
document.addEventListener("touchmove",e=>{ if(!sdrag) return; sdrag.dy=Math.max(0,e.touches[0].clientY-sdrag.y0); sdrag.sh.style.transition="none"; sdrag.sh.style.transform=sdrag.dy?`translateY(${sdrag.dy}px)`:""; },{passive:true});
document.addEventListener("touchend",()=>{ if(!sdrag) return; const {sh,dy}=sdrag; sdrag=null; sh.style.transition=""; if(dy>90) closeSheet(); else sh.style.transform=""; });
let pick=null;
function soldierPicker(title, exclude, cb){
  pick={cb,exclude};
  sheet(`<div class="row between"><h2>${h(title)}</h2><button class="mini" data-act="sheet-close">סגירה</button></div>
   <input id="pickq" type="search" placeholder="חיפוש לפי שם, מכל הפלוגה" autocomplete="off" aria-label="חיפוש חייל">
   <div class="list" id="pickList" style="max-height:55vh;overflow-y:auto"></div>`);
  fillPicker("");
  $("#pickq").addEventListener("input",e=>fillPicker(e.target.value));
}
const sgtTag=s=>{ const t=team(s.team); return t.sgt===s.id?"סמל":t.cmd===s.id?"מפק״ץ":""; };
function fillPicker(q){ q=q.trim(); const L=soldiersSorted(S.soldiers.filter(s=>s.id!==pick.exclude && (!q||s.name.includes(q)||s.pn.includes(q)))).sort((a,b)=>(sgtTag(b)?1:0)-(sgtTag(a)?1:0));
  $("#pickList").innerHTML=L.map(s=>`<button class="li" data-act="pick" data-id="${s.id}"><span class="dot c${team(s.team).color}"></span><div class="grow"><div class="t">${h(s.name)}</div><div class="s">${h(team(s.team).name)} · ${h(s.role)}</div></div>${sgtTag(s)?`<span class="pill p-info">${sgtTag(s)}</span>`:""}</button>`).join("")||'<div class="empty">לא נמצא</div>'; }

/* ---------- photos of the gear, attached to the signed document ---------- */
const draftPh={};
function photoBox(k,label){ const L=draftPh[k]||[]; return `<div class="photos" style="display:flex;flex-direction:column;gap:6px"><div class="row"><label class="btn ghost" style="cursor:pointer">📷 ${h(label||"צילום הציוד")}<input type="file" accept="image/*" capture="environment" data-photo="${k}" hidden></label><span class="small muted">${L.length?L.length+" תמונות יצורפו למסמך":"עד 3 תמונות, מצורפות למסמך החתום"}</span></div><div class="row" id="ph-${k}" style="gap:6px">${L.map((u,i)=>`<span style="position:relative"><img src="${u}" alt="" style="width:76px;height:76px;object-fit:cover;border-radius:8px;border:1px solid var(--line)"><button class="mini danger" data-act="photo-del" data-k="${k}" data-i="${i}" style="position:absolute;top:-6px;left:-6px;min-height:24px;padding:0 6px">×</button></span>`).join("")}</div></div>`; }
function refreshPh(k){ const el=document.querySelector(`[data-photo="${k}"]`)?.closest(".photos"); if(el) el.outerHTML=photoBox(k,el.querySelector("label").textContent.replace("📷","").trim()); }
async function shrinkPhoto(file){ const url=URL.createObjectURL(file); try{ const img=await new Promise((ok,no)=>{ const i=new Image(); i.onload=()=>ok(i); i.onerror=no; i.src=url; });
  const m=900, r=Math.min(1,m/Math.max(img.width,img.height)); const c=document.createElement("canvas"); c.width=Math.round(img.width*r); c.height=Math.round(img.height*r); c.getContext("2d").drawImage(img,0,0,c.width,c.height);
  let q=.62, u=c.toDataURL("image/jpeg",q); while(u.length>140000&&q>.3){ q-=.08; u=c.toDataURL("image/jpeg",q); } return u; } finally { URL.revokeObjectURL(url); } }
const takePh=k=>{ const L=draftPh[k]||[]; delete draftPh[k]; return L; };
const phThumbs=d=>(d.photos||[]).length?`<div class="row" style="gap:6px;margin-top:6px">${d.photos.map((u,i)=>`<img src="${u}" alt="תמונה ${i+1}" data-act="photo-view" data-d="${d.id}" data-i="${i}" style="width:56px;height:56px;object-fit:cover;border-radius:6px;border:1px solid var(--line);cursor:pointer">`).join("")}</div>`:"";
function transferFlow(a){
  const from=sol(a.holder);
  soldierPicker(from?`למי להעביר את ${a.type} ${a.serial}?`:`על מי להחתים את ${a.type} ${a.serial}?`, a.holder, to=>{
    delete draftSig.rx; delete draftSig.gv; delete draftPh.tx;
    sheet(`<div class="row between"><h2>${from?"העברה בין חיילים":"החתמה מהמחסן"}</h2><button class="mini" data-act="sheet-close">ביטול</button></div>
      <div class="card" style="padding:12px;gap:6px;background:var(--sunk);border:0"><div><span class="serial"><b>${h(a.serial)}</b></span> · ${h(a.type)}</div>
      <div class="small">${from?`מ: <b>${h(from.name)}</b> (${h(team(from.team).name)})`:"מ: מחסן הפלוגה"}<br>אל: <b>${h(to.name)}</b> (${h(team(to.team).name)})</div></div>
      ${photoBox("tx","צילום "+a.type)}
      <h3>חתימת המקבל: ${h(to.name)}</h3><div class="sigbox" style="height:160px"><canvas id="sig-rx"></canvas><div class="sigline"></div><div class="hint">המקבל חותם כאן</div></div>
      <button class="btn wide" data-act="transfer-save" data-a="${a.id}" data-to="${to.id}">אישור ${from?"ההעברה":"ההחתמה"}</button>`);
    mountSig("sig-rx","rx");
  });
}
async function transferSave(aid,toId){
  const a=asset(aid), to=sol(toId), from=sol(a.holder);
  const rx=await sigData("rx"); if(!rx){ toast("חסרה חתימה של המקבל"); return; }
  const gv = null;
  const at=new Date().toISOString();
  let it=null;
  if(from){ const idx=from.items.findIndex(i=>i.assetId===a.id); if(idx>=0) it=from.items.splice(idx,1)[0]; }
  const name = it?.name || (a.cat==="weapon" ? (a.type==="M4"?"נשק אישי":a.type) : a.type);
  const doc={id:uid("d"),kind:from?"transfer":"issue",at,from:from?snapshotSoldier(from):null,to:snapshotSoldier(to),soldier:snapshotSoldier(to),items:[{name,qty:1,type:a.type,cat:a.cat,serial:a.serial}],sig:rx,sig2:gv,photos:takePh("tx"),company:S.company.name};
  doc.hash=fnv(JSON.stringify([doc.from,doc.to,doc.items,at]));
  S.docs.unshift(stamp(doc));
  to.items.push({id:uid("i"),name,qty:1,tpl:it?.tpl,assetId:a.id,checked:true,signedDoc:doc.id});
  if(from) a.history.unshift({by:actor(),at,kind:"out",soldier:from.id,doc:doc.id});
  a.history.unshift({by:actor(),at,kind:from?"in":"issue",soldier:to.id,doc:doc.id});
  a.holder=to.id; save(); closeSheet(); doneFx(); toast(from?`הועבר ל${to.name}, והמסמך נשמר`:`נחתם על ${to.name}`); render();
}
/* ---------- deposits at the רס״פיה (item stays signed on the soldier) ---------- */
const depNow=()=>S.soldiers.flatMap(s=>s.items.filter(i=>i.dep).map(it=>({s,it,a:it.assetId&&asset(it.assetId)})));
function vDeposits(){
  const L=depNow(); const by={}; L.forEach(x=>(by[x.s.id]=by[x.s.id]||[]).push(x));
  const hist=S.docs.filter(d=>d.kind==="deposit"||d.kind==="withdraw");
  return `${howto("ציוד שחייל מפקיד ברס״פיה נשאר רשום עליו. כל הפקדה ומשיכה נחתמת ונשמרת כמסמך. מפקידים מדף החייל או מדף הפריט.")}
  <div class="row between"><h2>מופקד עכשיו</h2><span class="pill ${L.length?"p-info":""}">${L.length} פריטים · ${Object.keys(by).length} חיילים</span></div>
  <div class="list">${Object.values(by).map(g=>{ const s=g[0].s; return `<div class="li" style="cursor:default;flex-wrap:wrap"><span class="dot c${team(s.team).color}"></span><div class="grow"><div class="t"><button class="link" data-act="soldier" data-id="${s.id}">${h(s.name)}</button> <span class="muted small">${h(team(s.team).name)}</span></div><div class="s" style="white-space:normal">${g.map(x=>`${h(x.it.name)}${x.a?` <span class="serial">${h(x.a.serial)}</span>`:""}`).join(" · ")}</div><div class="s">מאז ${fmtTime(g[0].it.dep.at)}${g[0].it.dep.note?" · "+h(g[0].it.dep.note):""}${g[0].it.dep.by?" · הפקיד: "+h(g[0].it.dep.by):g[0].it.dep.recv?" · קיבל: "+h(g[0].it.dep.recv):""}</div></div><button class="mini" data-act="withdraw" data-s="${s.id}">משיכה</button></div>`; }).join("")||'<div class="empty">אין ציוד מופקד</div>'}</div>
  <h2>תיעוד הפקדות ומשיכות</h2><div class="list">${hist.map(docRow).join("")||'<div class="empty">עוד אין הפקדות</div>'}</div>`;
}
function depFlow(kind,sid,iid,toId){
  const s=sol(sid); const dep=kind==="deposit", cr=kind==="credit", mv=kind==="move", to=mv&&sol(toId); const L=s.items.filter(i=>(cr||mv)?(i.checked||i.signedDoc):dep?(i.signedDoc&&!i.dep):i.dep); delete draftSig.dp; delete draftPh.dp;
  sheet(`<div class="row between"><h2>${mv?"העברת ציוד בין חיילים":cr?"זיכוי: החזרת ציוד למחסן":dep?"הפקדה ברס״פיה":"משיכה מהפקדה"}</h2><button class="mini" data-act="sheet-close">ביטול</button></div>
    <p style="margin:0">${mv?`מ: <b>${h(s.name)}</b> (${h(team(s.team).name)}) ← אל: <b>${h(to.name)}</b> (${h(team(to.team).name)})`:dep?`המפקיד: <b>${h(actor())}</b> · הציוד רשום על ${h(s.name)} (${h(team(s.team).name)})`:`<b>${h(s.name)}</b> · ${h(team(s.team).name)}`}</p>
    <div class="list">${L.map(i=>{ const a=i.assetId&&asset(i.assetId); return `<label class="li" style="cursor:pointer"><input type="checkbox" data-dep-i="${i.id}" ${(!cr&&!mv&&(!iid||iid===i.id))||((cr||mv)&&(iid===i.id||iid==="*"))?"checked":""}><div class="grow"><div class="t">${h(i.name)}${i.qty>1?` ×${i.qty}`:""}</div>${a?`<div class="s serial">${h(a.serial)}</div>`:""}</div></label>`; }).join("")||'<div class="empty">אין פריטים</div>'}</div>
    ${dep?`<label class="f">סיבה / הערה (לא חובה)<input id="dep-note" placeholder="למשל: יציאה הביתה, אשפוז, תיקון"></label>`:""}
    ${photoBox("dp","צילום הציוד")}
    <div class="sigbox" style="height:170px"><canvas id="sig-dp"></canvas><div class="sigline"></div><div class="hint">${mv?"המקבל, "+h(to.name)+", חותם כאן":cr?"החייל המזוכה חותם כאן":dep?"המפקיד, "+h(actor())+", חותם כאן":"החייל המושך חותם כאן"}</div></div>
    <button class="btn wide" data-act="dep-save" data-k="${kind}" data-s="${s.id}" data-to="${toId||""}">${mv?"אישור ההעברה והפקת מסמך":cr?"אישור הזיכוי והפקת מסמך":dep?"אישור ההפקדה והפקת מסמך":"אישור המשיכה והפקת מסמך"}</button>`);
  mountSig("sig-dp","dp");
}
const meSoldier=()=>{ const n=(typeof ME!=="undefined"&&ME&&ME.uname)||""; return n?S.soldiers.find(s=>s.name.trim()===n.trim()):null; };
function depMine(){
  delete draftSig.dp; delete draftPh.dp; const me=meSoldier();
  const L=S.soldiers.flatMap(s=>s.items.filter(i=>i.signedDoc&&!i.dep).map(i=>({s,i,a:i.assetId&&asset(i.assetId)})));
  L.sort((x,y)=>(y.s===me)-(x.s===me) || S.teams.findIndex(t=>t.id===x.s.team)-S.teams.findIndex(t=>t.id===y.s.team) || x.s.name.localeCompare(y.s.name,"he"));
  sheet(`<div class="row between"><h2>הפקדה ברס״פיה</h2><button class="mini" data-act="sheet-close">ביטול</button></div>
    <p style="margin:0">המפקיד: <b>${h(actor())}</b> <span class="muted small">(המשתמש המחובר)</span></p>
    <input id="dpq" placeholder="חיפוש: מספר, פריט או שם החייל שהציוד רשום עליו" aria-label="חיפוש פריט">
    <div class="list" id="dpl" style="max-height:42vh;overflow-y:auto">${L.map(({s,i,a})=>`<label class="li" style="cursor:pointer" data-q="${h((i.name+" "+(a?.serial||"")+" "+(a?.type||"")+" "+s.name+" "+team(s.team).name).toLowerCase())}"><input type="checkbox" data-dep-m="${s.id}|${i.id}"><div class="grow"><div class="t">${h(i.name)}${i.qty>1?` ×${i.qty}`:""}${a?` <span class="serial">${h(a.serial)}</span>`:""}</div><div class="s">רשום על ${h(s.name)} · ${h(team(s.team).name)}${s===me?" · שלי":""}</div></div></label>`).join("")||'<div class="empty">אין ציוד חתום להפקדה</div>'}</div>
    <div class="small" id="dpn" role="status">לא נבחרו פריטים</div>
    <label class="f">סיבה / הערה (לא חובה)<input id="dep-note" placeholder="למשל: יציאה הביתה, אשפוז, תיקון"></label>
    ${photoBox("dp","צילום הציוד")}
    <div class="sigbox" style="height:170px"><canvas id="sig-dp"></canvas><div class="sigline"></div><div class="hint">המפקיד, ${h(actor())}, חותם כאן</div></div>
    <button class="btn wide" data-act="dep-save-me" id="dpok" disabled>בחרו פריטים להפקדה</button>`);
  mountSig("sig-dp","dp");
}
async function depSaveMine(){
  const sel=[...document.querySelectorAll("[data-dep-m]:checked")].map(x=>x.dataset.depM.split("|")); if(!sel.length){ toast("לא נבחרו פריטים"); return; }
  const sg=await sigData("dp"); if(!sg){ toast("חסרה חתימה"); return; }
  const at=new Date().toISOString(), note=($("#dep-note")?.value||"").trim(), by=actor(), photos=takePh("dp"); const groups={};
  sel.forEach(([sid,iid])=>{ (groups[sid]=groups[sid]||[]).push(iid); });
  let n=0; Object.entries(groups).forEach(([sid,ids])=>{ const s=sol(sid); const its=s.items.filter(i=>ids.includes(i.id));
    const doc={id:uid("d"),kind:"deposit",at,soldier:snapshotSoldier(s),items:its.map(i=>{ const a=i.assetId&&asset(i.assetId); return {name:i.name,qty:i.qty||1,type:a?.type||"",cat:a?.cat||"",serial:a?.serial||""}; }),sig:sg,note,recv:by,depBy:by,photos,company:S.company.name};
    doc.hash=fnv(JSON.stringify([doc.soldier,doc.items,"deposit",at,by])); S.docs.unshift(stamp(doc));
    its.forEach(i=>{ i.dep={at,doc:doc.id,note,recv:by,by}; n++; const a=i.assetId&&asset(i.assetId); if(a) a.history.unshift({by,at,kind:"deposit",soldier:s.id,doc:doc.id}); }); });
  save(); closeSheet(); doneFx(); toast(`הופקדו ${n} פריטים ע״י ${by}, המסמך נשמר`); render();
}
async function depSave(kind,sid,toId){
  const s=sol(sid); const ids=[...document.querySelectorAll("[data-dep-i]")].filter(x=>x.checked).map(x=>x.dataset.depI); if(!ids.length){ toast("לא נבחרו פריטים"); return; }
  const sg=await sigData("dp"); if(!sg){ toast("חסרה חתימה"); return; }
  const at=new Date().toISOString(), note=($("#dep-note")?.value||"").trim(), recv=(typeof ME!=="undefined"&&ME&&(ME.name||ME.email))||"";
  const its=s.items.filter(i=>ids.includes(i.id));
  if(kind==="move"){ const to=sol(toId); const doc={id:uid("d"),kind:"transfer",at,from:snapshotSoldier(s),to:snapshotSoldier(to),soldier:snapshotSoldier(to),items:its.map(i=>{ const a=i.assetId&&asset(i.assetId); return {name:i.name,qty:i.qty||1,type:a?.type||"",cat:a?.cat||"",serial:a?.serial||""}; }),sig:sg,sig2:null,photos:takePh("dp"),company:S.company.name};
    doc.hash=fnv(JSON.stringify([doc.from,doc.to,doc.items,at])); S.docs.unshift(stamp(doc));
    its.forEach(i=>{ s.items.splice(s.items.indexOf(i),1); delete i.dep; to.items.push({...i,id:uid("i"),checked:true,signedDoc:doc.id}); const a=i.assetId&&asset(i.assetId); if(a){ a.history.unshift({by:actor(),at,kind:"out",soldier:s.id,doc:doc.id}); a.history.unshift({by:actor(),at,kind:"in",soldier:to.id,doc:doc.id}); a.holder=to.id; } });
    save(); closeSheet(); doneFx(); toast(`הועברו ${its.length} פריטים ל${to.name}, המסמך נשמר`); render(); return; }
  if(kind==="credit"){ const doc={id:uid("d"),kind:"return",at,soldier:snapshotSoldier(s),from:snapshotSoldier(s),items:its.map(i=>{ const a=i.assetId&&asset(i.assetId); return {name:i.name,qty:i.qty||1,type:a?.type||"",cat:a?.cat||"",serial:a?.serial||""}; }),sig:sg,recv,photos:takePh("dp"),company:S.company.name};
    doc.hash=fnv(JSON.stringify([doc.from,doc.items,at])); S.docs.unshift(stamp(doc));
    its.forEach(i=>{ const a=i.assetId&&asset(i.assetId); if(a){ a.history.unshift({by:actor(),at,kind:"return",soldier:s.id,doc:doc.id}); a.holder=null; } s.items.splice(s.items.indexOf(i),1); });
    save(); closeSheet(); doneFx(); toast(`זוכו ${its.length} פריטים, המסמך נשמר`); render(); return; }
  const doc={id:uid("d"),kind,at,soldier:snapshotSoldier(s),items:its.map(i=>{ const a=i.assetId&&asset(i.assetId); return {name:i.name,qty:i.qty||1,type:a?.type||"",cat:a?.cat||"",serial:a?.serial||""}; }),sig:sg,note,recv,photos:takePh("dp"),company:S.company.name};
  if(kind==="deposit") doc.depBy=doc.recv=actor();
  doc.hash=fnv(JSON.stringify([doc.soldier,doc.items,kind,at])); S.docs.unshift(stamp(doc));
  its.forEach(i=>{ if(kind==="deposit") i.dep={at,doc:doc.id,note,recv}; else delete i.dep; const a=i.assetId&&asset(i.assetId); if(a) a.history.unshift({by:actor(),at,kind,soldier:s.id,doc:doc.id}); });
  save(); closeSheet(); doneFx(); toast(kind==="deposit"?`הופקדו ${its.length} פריטים, המסמך נשמר`:`נמשכו ${its.length} פריטים, המסמך נשמר`); render();
}
/* ---------- nightly צל״ם update (ready WhatsApp messages, shown from 23:30) ---------- */
function ilHour(){ try{ const pr=new Intl.DateTimeFormat("en-US",{timeZone:"Asia/Jerusalem",hour:"numeric",minute:"numeric",hourCycle:"h23"}).formatToParts(new Date()); const g=t=>+pr.find(x=>x.type===t).value; return g("hour")+g("minute")/60; }catch(e){ return new Date().getHours(); } }
const waNum=ph=>{ const d=String(ph||"").replace(/\D/g,""); return d.startsWith("0")?"972"+d.slice(1):d.startsWith("972")?d:""; };
const zalamOf=s=>s.items.filter(i=>{ const a=i.assetId&&asset(i.assetId); return a&&a.cat==="zalam"; }).map(i=>({i,a:asset(i.assetId)}));
const todayMoves=()=>{ const k=dayKey(); return S.docs.filter(d=>d.kind!=="sign"&&dayKey(new Date(d.at))===k); };
function teamZStats(t){ const L=S.soldiers.filter(s=>s.team===t.id).flatMap(zalamOf); return {n:L.length,uns:L.filter(x=>!x.i.signedDoc).length,bad:L.filter(x=>x.a.status!=="ok").length,dep:L.filter(x=>x.i.dep).length}; }
function nightGroupText(){
  const mv=todayMoves(); const lines=S.teams.map(t=>{ const z=teamZStats(t); return `• ${t.name}: ${z.n} פריטים${z.uns?` · ${z.uns} לא חתומים`:" · הכל חתום"}${z.bad?` · ${z.bad} תקולים/בתיקון`:""}${z.dep?` · ${z.dep} מופקדים`:""}`; });
  const free=S.assets.filter(a=>a.cat==="zalam"&&!a.holder).length;
  return `*עדכון צל״ם ${fmtDay(dayKey())}${S.company.callup?" · "+callupTxt(dayKey()):""}* – ${S.company.name}\n\n${lines.join("\n")}\n• במחסן: ${free}\n\nתנועות היום: ${mv.length}${mv.length?"\n"+mv.slice(0,12).map(d=>`- ${({transfer:"העברה",return:"החזרה",issue:"החתמה",deposit:"הפקדה",withdraw:"משיכה"})[d.kind]||d.kind}: ${d.kind==="transfer"?d.from.name+" ← "+d.to.name:(d.to||d.soldier).name}, ${d.items.length===1?(d.items[0].type||d.items[0].name)+" "+(d.items[0].serial||""):d.items.length+" פריטים"}`).join("\n"):""}`;
}
function nightTeamText(t,who){
  const ss=soldiersSorted(S.soldiers.filter(s=>s.team===t.id)); const z=teamZStats(t);
  const sh=(S.shares||[]).find(x=>x.kind==="zalam:"+t.id); const link=sh&&typeof shareUrl==="function"?shareUrl(sh.token):"";
  const body=ss.map(s=>{ const L=zalamOf(s); if(!L.length) return ""; return `*${s.name}*\n`+L.map(({i,a})=>`  ${i.signedDoc?"✅":"⚠️"} ${a.type} ${a.serial}${a.status!=="ok"?" ("+ASTAT[a.status][0]+")":""}${i.dep?" (מופקד)":""}`).join("\n"); }).filter(Boolean).join("\n");
  return `${who?who.name.split(" ")[0]+", ":""}דוח צל״ם ל${t.name}, ${fmtDay(dayKey())}\n${z.n} פריטים · ${z.n-z.uns} חתומים${z.uns?` · ${z.uns} עוד לא חתמו`:""}\n\n${body||"אין צל״ם רשום על הצוות"}${link?"\n\nהדוח המעודכן תמיד: "+link:""}\n✅ חתום  ⚠️ טרם חתם`;
}
function nightSent(k){ try{ return localStorage.getItem("night:"+dayKey()+":"+k)==="1"; }catch(e){ return false; } }
function nightCard(force){
  if(S.role!=="admin") return ""; const hr=ilHour(); if(!force && !(hr>=23.5||hr<3)) return "";
  const btn=(k,label,num,text)=>`<a class="mini${nightSent(k)?"":" primary"}" style="text-decoration:none" data-act="night-mark" data-k="${k}" href="https://wa.me/${num}?text=${encodeURIComponent(text)}" target="_blank" rel="noopener">${nightSent(k)?"✓ ":""}${h(label)}</a>`;
  const rows=S.teams.map(t=>{ const sg=sol(t.sgt), cm=sol(t.cmd); return `<div class="li" style="cursor:default;flex-wrap:wrap"><span class="dot c${t.color}"></span><div class="grow"><div class="t">${h(t.name)}</div>${!sg&&!cm?'<div class="s">בהגדרות בוחרים סמל ומפק״ץ לצוות</div>':""}</div>${sg?btn("s"+t.id,"לסמל "+sg.name.split(" ")[0],waNum(sg.phone),nightTeamText(t,sg)):""}${cm?btn("c"+t.id,"למפק״ץ "+cm.name.split(" ")[0],waNum(cm.phone),nightTeamText(t,cm)):""}${!sg&&!cm?btn("x"+t.id,"שליחה",""+"",nightTeamText(t,null)):""}</div>`; }).join("");
  return `<section class="card" id="night"><div class="row between"><h2>עדכון צל״ם לילי</h2><span class="muted small">${fmtDay(dayKey())}</span></div>
  <p class="muted small" style="margin:0">ההודעות מוכנות עם המצב העדכני. כל לחיצה פותחת וואטסאפ עם ההודעה, ונשאר רק לשלוח.</p>
  <div class="row">${btn("g","לקבוצת הסמלים","",nightGroupText())}</div><div class="list">${rows}</div></section>`;
}
function returnFlow(a){
  const from=sol(a.holder);
  delete draftSig.rt; delete draftPh.rt;
  sheet(`<div class="row between"><h2>החזרה למחסן</h2><button class="mini" data-act="sheet-close">ביטול</button></div>
    <p style="margin:0"><span class="serial"><b>${h(a.serial)}</b></span> · ${h(a.type)} · מוחזר ע״י <b>${h(from.name)}</b></p>
    ${photoBox("rt","צילום "+a.type)}
    <div class="sigbox" style="height:170px"><canvas id="sig-rt"></canvas><div class="sigline"></div><div class="hint">המחזיר חותם כאן</div></div>
    <button class="btn wide" data-act="return-save" data-a="${a.id}">אישור ההחזרה</button>`);
  mountSig("sig-rt","rt");
}
async function returnSave(aid){
  const a=asset(aid), from=sol(a.holder); const sg=await sigData("rt"); if(!sg){ toast("חסרה חתימה"); return; }
  const at=new Date().toISOString(); const idx=from.items.findIndex(i=>i.assetId===a.id); const it=idx>=0?from.items.splice(idx,1)[0]:null;
  const doc={id:uid("d"),kind:"return",at,soldier:snapshotSoldier(from),from:snapshotSoldier(from),items:[{name:it?.name||a.type,qty:1,type:a.type,cat:a.cat,serial:a.serial}],sig:sg,photos:takePh("rt"),company:S.company.name};
  doc.hash=fnv(JSON.stringify([doc.from,doc.items,at])); S.docs.unshift(stamp(doc));
  a.history.unshift({by:actor(),at,kind:"return",soldier:from.id,doc:doc.id}); a.holder=null; save(); closeSheet(); doneFx(); toast("הוחזר למחסן"); render();
}
function itemSheet(s,it){
  const a=it&&asset(it.assetId);
  const extras=["נגב","מאג","כוונת מפרו","אמר״ל","משקפת","מכשיר קשר","פנס נשק","ברכיות","מחסנית נגב"];
  sheet(`<div class="row between"><h2>${it?"עריכת פריט":"הוספת פריט"}</h2><button class="mini" data-act="sheet-close">סגירה</button></div>
    ${it?"":`<div class="chips" style="flex-wrap:wrap">${extras.map(x=>`<button class="chip" data-act="quick-item" data-n="${x}">${x}</button>`).join("")}</div>`}
    <div class="fgrid"><label class="f">שם הפריט<input id="it-name" value="${h(it?.name||"")}"></label><label class="f">כמות<input id="it-qty" type="number" min="1" value="${it?.qty||1}"></label></div>
    <label class="f">מספר נשק או צל״ם (לא חובה)<input id="it-serial" class="serial" value="${h(a?.serial||"")}" placeholder="למשל 7120447 או MP-30419" style="text-align:right"></label>
    <div id="it-hint" class="small muted"></div>
    ${a?`<button class="btn ghost" data-act="asset" data-id="${a.id}">כרטיס הפריט והיסטוריה</button>`:""}
    ${it&&it.signedDoc?`<p class="note" style="margin:0">הפריט כבר חתום. שינוי יחזיר אותו ל״ממתין לחתימה״, והמסמך שנחתם לא ישתנה.</p>`:""}
    <div class="row"><button class="btn" data-act="item-save" data-s="${s.id}" data-i="${it?.id||""}">שמירה</button>${it&&a?`<button class="btn ghost" data-act="transfer" data-id="${a.id}">העברה לחייל אחר</button>`:""}${it?`<button class="btn danger" data-act="item-del" data-s="${s.id}" data-i="${it.id}">${a?"החזרה למחסן":"הסרה מהרשימה"}</button>`:""}</div>`);
  const upd=()=>{ const v=$("#it-serial").value.trim(); const m=v&&S.assets.find(x=>norm(x.serial)===norm(v));
    $("#it-hint").innerHTML = !v?"": m ? (m.holder&&m.holder!==s.id? `<span style="color:var(--warn);font-weight:600">רשום כרגע אצל ${h(sol(m.holder).name)}. השמירה תעביר אותו לכאן ותתעד את ההעברה.</span>` : `נמצא במלאי: ${h(m.type)} (${ASTAT[m.status][0]})`) : "מספר חדש. הפריט יתווסף למלאי."; };
  $("#it-serial").addEventListener("input",upd); upd();
}
function itemSave(sid,iid){
  const s=sol(sid); const name=$("#it-name").value.trim(); const qty=Math.max(1,+$("#it-qty").value||1); const ser=$("#it-serial").value.trim();
  if(!name){ toast("חסר שם פריט"); return; }
  const it=iid?s.items.find(i=>i.id===iid):null;
  let aid=null; const now=new Date().toISOString();
  if(ser){ let a=S.assets.find(x=>norm(x.serial)===norm(ser));
    if(!a){ const tp=it?.tpl&&S.template.find(t=>t.id===it.tpl); const isW=tp?.kind==="weapon"||/^(נגב|מאג|M4|M16|תבור|נשק)/.test(name); a={id:uid("a"),cat:isW?"weapon":"zalam",type:name==="נשק אישי"?"M4":name,serial:ser,holder:null,status:"ok",note:"",history:[]}; S.assets.push(a); }
    if(a.holder&&a.holder!==s.id){ const prev=sol(a.holder); const idx=prev.items.findIndex(i=>i.assetId===a.id); if(idx>=0) prev.items.splice(idx,1); a.history.unshift({by:actor(),at:now,kind:"out",soldier:prev.id}); a.history.unshift({by:actor(),at:now,kind:"in",soldier:s.id}); }
    a.holder=s.id; aid=a.id; }
  if(it){ if(it.assetId && it.assetId!==aid){ const old=asset(it.assetId); if(old&&old.holder===s.id) old.holder=null; }
    if(it.name!==name||it.qty!==qty||it.assetId!==aid) it.signedDoc=null; Object.assign(it,{name,qty,assetId:aid}); }
  else s.items.push({id:uid("i"),name,qty,assetId:aid,checked:false,signedDoc:null});
  save(); closeSheet(); render();
}
function swapAsset(s,it){
  const c0=asset(it.assetId); const pool=S.assets.filter(a=>a.cat===c0.cat && a.type===c0.type && a.id!==c0.id && !a.holder && a.status==="ok");
  sheet(`<div class="row between"><h2>מספר אחר ל${h(it.name)}</h2><button class="mini" data-act="sheet-close">סגירה</button></div>
    <p class="muted small" style="margin:0">רשום במערכת: <span class="serial">${h(c0.serial)}</span>. בחרו את המספר שמופיע בפועל על הפריט, או הקלידו אותו.</p>
    <input id="swq" class="serial" placeholder="הקלדת מספר" style="text-align:right" aria-label="מספר">
    <button class="btn" data-act="swap-typed" data-s="${s.id}" data-i="${it.id}">שמירת המספר שהוקלד</button>
    <div class="eyebrow">פנויים במחסן</div>
    <div class="list" style="max-height:40vh;overflow-y:auto">${pool.map(a=>`<button class="li" data-act="swap-to" data-s="${s.id}" data-i="${it.id}" data-a="${a.id}"><div class="grow"><div class="t serial">${h(a.serial)}</div><div class="s">במחסן · תקין</div></div></button>`).join("")||'<div class="empty">אין פריטים פנויים מהסוג הזה</div>'}</div>`);
}
function soldierSheet(s,teamId){
  sheet(`<div class="row between"><h2>${s?"עריכת פרטי חייל":"חייל חדש"}</h2><button class="mini" data-act="sheet-close">סגירה</button></div>
   <div class="fgrid"><label class="f">שם מלא<input id="so-name" value="${h(s?.name||"")}"></label><label class="f">מספר אישי<input id="so-pn" inputmode="numeric" value="${h(s?.pn||"")}"></label>
   <label class="f">צוות<select id="so-team">${S.teams.map(t=>`<option value="${t.id}" ${(s?.team||teamId)===t.id?"selected":""}>${h(t.name)}</option>`).join("")}</select></label>
   <label class="f">תפקיד<input id="so-role" value="${h(s?.role||"לוחם")}"></label><label class="f">טלפון<input id="so-phone" inputmode="tel" value="${h(s?.phone||"")}"></label>
   <label class="f">תאריך התייצבות<input id="so-arr" type="date" value="${h(s?.arrived||"")}"></label><label class="f">תאריך לידה<input id="so-bday" type="date" value="${h(s?.bday||"")}"></label></div>
   <label class="f">הסמכות (מופרדות בפסיק)<input id="so-quals" value="${h((s?.quals||[]).join(", "))}"></label>
   <div class="f">אוכל<div class="row">${Object.entries(DIET).map(([k,v])=>`<label class="row" style="gap:6px"><input type="checkbox" data-diet="${k}" ${(s?.diet||[]).includes(k)?"checked":""}>${v}</label>`).join("")}</div></div>
   <div class="row"><button class="btn" data-act="soldier-save" data-id="${s?.id||""}">שמירה</button>${s&&S.role==="admin"?`<button class="btn danger" data-act="soldier-del" data-id="${s.id}">מחיקת החייל</button>`:""}</div><div id="so-confirm"></div>`);
}
function vehicleSheet(v){
  sheet(`<div class="row between"><h2>${v?"עריכת רכב":"רכב חדש"}</h2><button class="mini" data-act="sheet-close">סגירה</button></div>
   <div class="fgrid"><label class="f">סוג<input id="v-type" value="${h(v?.type||"")}"></label><label class="f">מספר רישוי<input id="v-plate" value="${h(v?.plate||"")}"></label>
   <label class="f">נהג<select id="v-driver"><option value="">ללא</option>${soldiersSorted(S.soldiers).map(s=>`<option value="${s.id}" ${v?.driver===s.id?"selected":""}>${h(s.name)}</option>`).join("")}</select></label>
   <label class="f">סטטוס<select id="v-status">${Object.entries(ASTAT).map(([k,[l]])=>`<option value="${k}" ${v?.status===k?"selected":""}>${l}</option>`).join("")}</select></label></div>
   <label class="f">הערה<input id="v-note" value="${h(v?.note||"")}"></label>
   <div class="row"><button class="btn" data-act="vehicle-save" data-id="${v?.id||""}">שמירה</button>${v?`<button class="btn danger" data-act="vehicle-del" data-id="${v.id}">מחיקה</button>`:""}</div>`);
}

/* ============ PDF: each page drawn on a canvas (keeps Hebrew RTL correct), then placed in an A4 PDF ============ */
function loadImg(src){ return new Promise(r=>{ if(!src) return r(null); const i=new Image(); i.onload=()=>r(i); i.onerror=()=>r(null); i.src=src; }); }
function logoSrc(){ try{ const el=document.querySelector(".logo"); if(!el) return null; const cs=getComputedStyle(el); const m=(cs.webkitMaskImage||cs.maskImage||""); const u=m.match(/url\(["']?(.*?)["']?\)/); return u?u[1]:null; }catch(e){ return null; } }
async function tintedLogo(color){ const img=await loadImg(logoSrc()); if(!img) return null; const c=document.createElement("canvas"); c.width=img.naturalWidth; c.height=img.naturalHeight; const x=c.getContext("2d"); x.drawImage(img,0,0); x.globalCompositeOperation="source-in"; x.fillStyle=color; x.fillRect(0,0,c.width,c.height); return c; }
async function docCanvas(d){
  try{ await document.fonts.load('600 30px "Heebo"'); await document.fonts.ready; }catch(e){}
  const W=1240, H=1754, c=document.createElement("canvas"); c.width=W; c.height=H; const x=c.getContext("2d");
  const INK="#111", MUT="#555", RED="#b3261e", GRID="#222";
  x.fillStyle="#fff"; x.fillRect(0,0,W,H); x.direction="rtl"; x.textAlign="right"; x.textBaseline="alphabetic";
  const F=(sz,w)=>`${w||400} ${sz}px "Heebo", Arial, sans-serif`;
  const MONO=sz=>`500 ${sz}px ui-monospace, Menlo, Consolas, monospace`;
  const R=W-80, L=80;
  const box=(x0,y0,w,h,lw)=>{ x.lineWidth=lw||2; x.strokeStyle=GRID; x.strokeRect(x0,y0,w,h); };
  const txt=(t,xr,y,f,col,align)=>{ x.font=f; x.fillStyle=col||INK; x.textAlign=align||"right"; x.fillText(t,xr,y); x.textAlign="right"; };
  const ltr=(t,xr,y,f)=>{ x.save(); x.direction="ltr"; x.textAlign="right"; x.font=f; x.fillStyle=INK; x.fillText(t,xr,y); x.restore(); };
  const kind={sign:"החתמה על ציוד",transfer:"העברת ציוד בין חיילים",return:"החזרת ציוד למחסן",issue:"החתמה על ציוד מהמחסן",deposit:"הפקדת ציוד ברס״פיה",withdraw:"משיכת ציוד מהפקדה"}[d.kind];
  const docNo=(d.hash||"").slice(0,8);
  // header
  let y=70; box(L,y,R-L,170,3);
  const lg=await tintedLogo(RED); if(lg){ const lw=180, lh=lg.height*lw/lg.width; x.drawImage(lg,L+24,y+(170-lh)/2,lw,lh); }
  txt(d.company||S.company.name,R-24,y+50,F(26,600),MUT);
  x.font=F(46,700); let tf=46; while(x.measureText("טופס "+kind).width>R-24-(L+450) && tf>30){ tf-=2; x.font=F(tf,700); } txt("טופס "+kind,R-24,y+108,F(tf,700));
  txt("מסמך חתום · נעול לעריכה",R-24,y+148,F(22,400),MUT);
  // doc no / date boxes (left of title, right of logo)
  const bx=L+220, bw=210; box(bx,y+24,bw,56,2); box(bx,y+90,bw,56,2);
  txt("מס׳ מסמך",bx+bw-10,y+44,F(16,500),MUT); ltr(docNo,bx+bw-10,y+72,MONO(24));
  txt("תאריך ושעה",bx+bw-10,y+110,F(16,500),MUT); ltr(fmtTime(d.at),bx+bw-10,y+138,MONO(22));
  y+=200;
  // parties
  const p=d.to||d.soldier;
  const party=(lab,who,x0,w)=>{ box(x0,y,w,150,2); x.fillStyle="#f1f1f1"; x.fillRect(x0+1,y+1,w-2,40); x.fillStyle=GRID; x.fillRect(x0,y+41,w,2);
    txt(lab,x0+w-16,y+30,F(22,700)); if(!who){ txt("מחסן הפלוגה",x0+w-16,y+90,F(28,600)); return; }
    txt(who.name,x0+w-16,y+82,F(30,600)); txt("מ.א.",x0+w-16,y+126,F(20,500),MUT); ltr(who.pn||"—",x0+w-70,y+126,MONO(24)); txt(who.team||"",x0+w/2-10,y+126,F(22,500),MUT); };
  const half=(R-L-24)/2;
  if(d.kind==="transfer"){ party("המוסר",d.from,L+half+24,half); party("המקבל",d.to,L,half); }
  else if(d.kind==="return"){ party("המחזיר",p,L+half+24,half); party("המקבל",null,L,half); }
  else if(d.kind==="deposit"&&d.depBy){ party("המפקיד",{name:d.depBy,pn:"",team:"משתמש מחובר"},L+half+24,half); party("הציוד רשום על",p,L,half); }
  else if(d.kind==="deposit"){ party("המפקיד",p,L+half+24,half); party("מקבל ההפקדה",d.recv?{name:d.recv,pn:"",team:"רס״פיה"}:null,L,half); }
  else if(d.kind==="withdraw"){ party("המוסר",d.recv?{name:d.recv,pn:"",team:"רס״פיה"}:null,L+half+24,half); party("החייל המושך",p,L,half); }
  else if(d.kind==="issue"){ party("המוסר",null,L+half+24,half); party("המקבל",p,L,half); }
  else party("החייל המקבל",p,L,R-L);
  y+=180;
  // items table
  const cols=[70,440,250,240,80], heads=["מס׳","פריט","סוג","מספר סידורי","כמות"];
  const rowH=54; box(L,y,R-L,rowH,2); x.fillStyle="#f1f1f1"; x.fillRect(L+1,y+1,R-L-2,rowH-2);
  let cx=R; heads.forEach((t,j)=>{ txt(t,cx-12,y+36,F(22,700)); cx-=cols[j]; if(j<cols.length-1){ x.fillStyle=GRID; x.fillRect(cx,y,2,rowH); } }); y+=rowH;
  const partial = d.kind==="sign" && d.items.some(z=>!z.isNew);
  const maxRows=Math.max(1,Math.floor((H-y-560)/rowH)); const items=d.items.slice(0,maxRows);
  const nRows=Math.max(items.length, Math.min(maxRows, d.kind==="sign"?items.length:4));
  for(let i=0;i<nRows;i++){ const it=items[i]; box(L,y,R-L,rowH,1.5); cx=R;
    const vals=it?[String(i+1),it.name+(partial&&it.isNew?" (חדש)":""),it.type||"",it.serial||"",String(it.qty||1)]:["","","","",""];
    vals.forEach((v,j)=>{ if(j===3) ltr(v,cx-12,y+36,MONO(24)); else txt(v,cx-12,y+36,F(24,400)); cx-=cols[j]; if(j<cols.length-1){ x.fillStyle=GRID; x.fillRect(cx,y,1.5,rowH); } });
    y+=rowH; }
  if(d.items.length>items.length){ txt(`ועוד ${d.items.length-items.length} פריטים (ברשימה המלאה באפליקציה)`,R,y+30,F(20,500),MUT); y+=30; }
  y+=46;
  // declaration
  const decl = d.kind==="deposit"&&d.depBy ? `אני, ${d.depBy}, מאשר שהפקדתי ברס״פיה את הפריטים המפורטים לעיל${d.note?" ("+d.note+")":""}. הפריטים נשארים רשומים על ${p.name} עד שימשכו או יוחזרו.` : d.kind==="deposit" ? `אני מאשר שהפקדתי את הפריטים המפורטים לעיל ברס״פיה${d.note?" ("+d.note+")":""}. הפריטים נשארים רשומים עליי עד שאמשוך אותם או אחזיר אותם.` : d.kind==="withdraw" ? "אני מאשר שמשכתי מההפקדה את הפריטים המפורטים לעיל, שהמספרים תואמים, ושהם שוב באחריותי." : d.kind==="return" ? "אני מאשר שהחזרתי את הפריטים המפורטים לעיל למחסן הפלוגה, במצבם הנוכחי." : d.kind==="transfer" ? "המקבל מאשר שקיבל את הפריטים המפורטים לעיל מהמוסר, ושהמספרים תואמים. מרגע החתימה האחריות על הפריטים עוברת למקבל." : "אני מאשר שקיבלתי את הפריטים המפורטים לעיל, שהמספרים תואמים, ושאני אחראי עליהם מרגע החתימה.";
  x.font=F(24,400); x.fillStyle=INK; const words=decl.split(" "); let line="";
  for(const w of words){ const t=line?line+" "+w:w; if(x.measureText(t).width>R-L){ x.fillText(line,R,y); y+=36; line=w; } else line=t; } if(line){ x.fillText(line,R,y); y+=36; }
  y+=30;
  // signatures
  const sig1=await loadImg(d.sig), sig2=await loadImg(d.sig2);
  const sigBox=(lab,who,img,x0,w,missing)=>{ box(x0,y,w,300,2); x.fillStyle="#f1f1f1"; x.fillRect(x0+1,y+1,w-2,40); x.fillStyle=GRID; x.fillRect(x0,y+41,w,2);
    txt(lab,x0+w-16,y+30,F(22,700));
    if(img){ const iw=w-60, ih=Math.min(150,img.height*iw/img.width); x.drawImage(img,x0+30,y+56,iw,ih); } else if(missing) txt(missing,x0+w/2,y+130,F(22,500),MUT,"center");
    x.fillStyle="#999"; x.fillRect(x0+20,y+214,w-40,1.5);
    txt(who?who.name:"",x0+w-16,y+250,F(24,600)); if(who){ txt("מ.א.",x0+w-16,y+284,F(18,500),MUT); ltr(who.pn||"—",x0+w-62,y+284,MONO(20)); } ltr(fmtTime(d.at),x0+20+150,y+284,MONO(18)); };
  if(d.kind==="transfer"){ if(sig2){ sigBox("חתימת המוסר",d.from,sig2,L+half+24,half); sigBox("חתימת המקבל",d.to,sig1,L,half); } else sigBox("חתימת המקבל",d.to,sig1,L+half+24,half); }
  else if(d.kind==="return") sigBox("חתימת המחזיר",p,sig1,L+half+24,half);
  else if(d.kind==="deposit") sigBox("חתימת המפקיד",d.depBy?{name:d.depBy,pn:"",team:""}:p,sig1,L+half+24,half);
  else if(d.kind==="withdraw") sigBox("חתימת החייל המושך",p,sig1,L+half+24,half);
  else sigBox("חתימת החייל המקבל",p,sig1,L+half+24,half);
  // photos of the gear
  const phs=[]; for(const u of (d.photos||[]).slice(0,3)){ const im=await loadImg(u); if(im) phs.push(im); }
  c._phLeft=[];
  if(phs.length){ const top=y+330, avail=H-140-top-40;
    if(avail>=220){ txt("תמונות הציוד",R,top+28,F(22,700)); const gap=20, w=(R-L-gap*(phs.length-1))/phs.length, hh=Math.min(avail-10,w*0.9);
      phs.forEach((im,i)=>{ const r=Math.min(w/im.width,hh/im.height), iw=im.width*r, ih=im.height*r, x0=R-(i+1)*w-i*gap; x.drawImage(im,x0+(w-iw)/2,top+44,iw,ih); x.strokeStyle="#999"; x.lineWidth=1.5; x.strokeRect(x0+(w-iw)/2,top+44,iw,ih); }); }
    else c._phLeft=phs; }
  // footer
  x.fillStyle=GRID; x.fillRect(L,H-110,R-L,2);
  txt(`המסמך הופק אוטומטית במערכת ${d.company||S.company.name} ונעול מרגע החתימה. כל שינוי בציוד מתועד במסמך חדש.`,R,H-74,F(19,400),MUT);
  txt("מזהה מסמך:",R,H-44,F(19,500),MUT); ltr(d.hash||"",R-120,H-44,MONO(19)); if(d.by) txt("נרשם במערכת ע״י: "+d.by,L+700,H-44,F(19,500),MUT);
  return c;
}
function docFileName(d){ const p=d.to||d.soldier; const k={sign:"החתמה",transfer:"העברה",return:"החזרה",issue:"החתמה",deposit:"הפקדה",withdraw:"משיכה"}[d.kind]; return `${k}_${p.name}_${p.pn}_${d.at.slice(0,10)}${d.kind!=="sign"&&d.items.length===1&&d.items[0].serial?"_"+d.items[0].serial:""}_${d.hash.slice(0,4)}.pdf`.replace(/[\\/:*?"<>|]/g,"-"); }
async function pdfFor(docs){
  const { jsPDF } = window.jspdf; const pdf=new jsPDF({unit:"mm",format:"a4",compress:true});
  for(let i=0;i<docs.length;i++){ const c=await docCanvas(docs[i]); if(i) pdf.addPage(); pdf.addImage(c.toDataURL("image/jpeg",0.86),"JPEG",0,0,210,297);
    if(c._phLeft?.length){ pdf.addPage(); let y=15; pdf.setFontSize(10); for(const im of c._phLeft){ const r=Math.min(180/im.width,85/im.height); const w=im.width*r, hh=im.height*r; pdf.addImage(im.src,"JPEG",15+(180-w)/2,y,w,hh); y+=hh+8; } } }
  return pdf.output("blob");
}
/* ---------- name stickers in team color (A4, 3x8 labels of 70x37mm) ---------- */
function stickerList(teamId,cats){ return S.assets.filter(a=>cats.includes(a.cat)&&a.holder&&sol(a.holder)&&(teamId==="all"||sol(a.holder).team===teamId))
  .map(a=>({a,s:sol(a.holder)})).sort((x,y)=>S.teams.findIndex(t=>t.id===x.s.team)-S.teams.findIndex(t=>t.id===y.s.team)||x.s.name.localeCompare(y.s.name,"he")||x.a.serial.localeCompare(y.a.serial)); }
function stickerSheet(cat,tf){
  sheet(`<h2>מדבקות שם לנשקים</h2><p class="muted small" style="margin:0">לכל פריט מודפסת מדבקה בצבע הצוות, עם שם החייל, הצוות והמספר. דף A4 של 24 מדבקות (70×37 מ״מ). את צבע כל צוות קובעים בהגדרות.</p>
  <label class="f">צוות<select id="st-team"><option value="all">כל הצוותים</option>${S.teams.map(t=>`<option value="${t.id}" ${tf===t.id?"selected":""}>${h(t.name)} · ${stick(t)[1]}</option>`).join("")}</select></label>
  <div class="seg" role="group" aria-label="סוג מדבקה"><button data-act="st-mode" data-m="serial" aria-pressed="true">עם מספר נשק</button><button data-act="st-mode" data-m="name" aria-pressed="false">שם וצבע בלבד</button></div>
  <div id="st-serial"><label class="row" style="gap:8px"><input type="checkbox" id="st-w" checked> נשקים</label><label class="row" style="gap:8px"><input type="checkbox" id="st-z" ${cat==="zalam"?"checked":""}> גם צל״ם</label></div>
  <div id="st-name" hidden><p class="muted small" style="margin:0">מדבקה לכל חייל בצוות: שם וצוות בצבע הצוות, בלי מספר.</p><label class="f">כמה מדבקות לכל חייל<input id="st-n" type="number" min="1" max="24" value="1" inputmode="numeric"></label></div>
  <div class="row" style="flex-wrap:wrap;gap:6px">${S.teams.map(t=>`<span class="pill" style="background:${stick(t)[2]};color:${inkOn(stick(t)[2])};border:1px solid #0002">${h(t.name)}</span>`).join("")}</div>
  <div class="row"><button class="btn" data-act="stickers-pdf">הורדת PDF להדפסה</button><button class="btn ghost" data-act="sheet-close">ביטול</button></div>`);
}
async function stickersPdf(items){
  await document.fonts?.ready; const K=10, W=2100, H=2970, cw=700, ch=370, top=(H-ch*8)/2;
  const { jsPDF } = window.jspdf; const pdf=new jsPDF({unit:"mm",format:"a4",compress:true});
  const fit=(x,t,max,size,w)=>{ let z=size; do{ x.font=`${w} ${z}px Heebo, Arial, sans-serif`; z-=2; }while(x.measureText(t).width>max&&z>18); };
  for(let p=0;p*24<items.length;p++){
    const c=document.createElement("canvas"); c.width=W; c.height=H; const x=c.getContext("2d"); x.fillStyle="#fff"; x.fillRect(0,0,W,H); x.direction="rtl";
    items.slice(p*24,p*24+24).forEach(({a,s},i)=>{ const col=i%3, row=Math.floor(i/3); const X=W-(col+1)*cw, Y=top+row*ch, t=team(s.team), bg=stick(t)[2], ink=inkOn(bg);
      x.fillStyle=bg; x.fillRect(X+18,Y+18,cw-36,ch-36); if(bg==="#ffffff"){ x.strokeStyle="#999"; x.lineWidth=3; x.strokeRect(X+18,Y+18,cw-36,ch-36); }
      x.fillStyle=ink; x.textAlign="center"; x.textBaseline="alphabetic";
      if(!a){ fit(x,s.name,cw-90,110,800); x.fillText(s.name,X+cw/2,Y+190); fit(x,t.name,cw-90,52,600); x.fillText(t.name,X+cw/2,Y+270); return; }
      fit(x,s.name,cw-90,96,800); x.fillText(s.name,X+cw/2,Y+150);
      fit(x,t.name,cw-90,44,600); x.fillText(t.name,X+cw/2,Y+215);
      x.font=`600 46px ui-monospace, Menlo, Consolas, monospace`; x.direction="ltr"; const ser=a.serial||""; x.fillText(ser,X+cw/2,Y+290); x.direction="rtl";
      fit(x,a.type,cw-90,30,500); x.globalAlpha=.85; x.fillText(a.type,X+cw/2,Y+330); x.globalAlpha=1; });
    if(p) pdf.addPage(); pdf.addImage(c.toDataURL("image/jpeg",0.9),"JPEG",0,0,210,297);
  }
  return pdf.output("blob");
}
let dl;
async function offer(filename,data){
  if(dl===undefined){ try{ dl=await window.claude?.use?.("downloads") || null; }catch(e){ dl=null; } }
  if(!dl){ const b=data instanceof Blob?data:new Blob([data]); const u=URL.createObjectURL(b); const a=document.createElement("a"); a.href=u; a.download=filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(u),4000); return; }
  try{ await dl.save({filename,data}); }catch(e){ if(e?.code!=="declined") toast("ההורדה לא הצליחה"); }
}
async function busy(msg,fn){ toast(msg,60000); try{ await fn(); } finally { $("#toast").hidden=true; } }
const csv = rows => "﻿"+rows.map(r=>r.map(v=>{ v=String(v??""); return /[",\n]/.test(v)?`"${v.replace(/"/g,'""')}"`:v; }).join(",")).join("\r\n");
/* toast(msg) disappears after a few seconds; toast(msg,0) is an error that stays until tapped */
let toastT=0; function toast(m,ms){ const t=$("#toast"); t.textContent=m; t.hidden=false; t.classList.toggle("sticky",ms===0); t.setAttribute("role",ms===0?"alert":"status"); clearTimeout(toastT); if(ms!==0) toastT=setTimeout(()=>t.hidden=true,ms||2600); }
function doneFx(){ try{ navigator.vibrate&&navigator.vibrate(35); }catch(_){ } const d=document.createElement("div"); d.className="donefx"; d.innerHTML=`<span>${ICON.check}</span>`; document.body.appendChild(d); setTimeout(()=>d.remove(),950); }

/* ============ events ============ */
document.addEventListener("click", async e=>{
  if(e.target.closest&&e.target.closest("#toast")){ $("#toast").hidden=true; return; }
  const el=e.target.closest("[data-act]"); if(!el) { if(!e.target.closest("#searchWrap")) $("#results").hidden=true; return; }
  const A=el.dataset.act, D=el.dataset;
  if(A==="sheet-close-bg"){ if(e.target===el) closeSheet(); return; }
  if(el.closest("#results")) closeSearch();
  const c=cur();
  switch(A){
    case "tab": goRoot(D.v); break;
    case "back": back(); break;
    case "team": go("team",{id:D.id}); break;
    case "team-swap": c.id=D.id; c.f="all"; render(); break;
    case "team-f": c.f=D.f; render(); break;
    case "soldier": closeSheet(); go("soldier",{id:D.id}); break;
    case "asset": closeSheet(); go("asset",{id:D.id}); break;
    case "to-sig": document.getElementById("sigSec")?.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"start"}); break;
    case "docs": go("docs",{}); break;
    case "docs-f": c.f=D.f; render(); break;
    case "settings": go("settings",D.sec?{sec:D.sec}:{}); break;
    case "phase-menu": { const cur0=PH[S.phase]?S.phase:"ongoing"; sheet(`<h2>שלב הפלוגה</h2><p class="muted" style="margin:0">השלב משותף לכל המשתמשים. הוא קובע מה מופיע ראשון בבית ואיזו לשונית מופיעה למטה (החתמה או זיכוי). אפשר לחזור בכל רגע.</p>
      <div class="list">${["draft","ongoing","credit"].map(k=>`<button class="li" ${k===cur0?'aria-current="true" disabled':`data-act="phase-yes" data-p="${k}"`}><div class="grow"><div class="t">${PH[k]}</div><div class="s">${{draft:"תחילת התעסוקה: החתמת ציוד",ongoing:"בין ההחתמות לזיכויים: העברות, הפקדות, דוח 1",credit:"סוף התעסוקה: החזרת ציוד למחסן"}[k]}</div></div>${k===cur0?'<span class="pill p-ok">עכשיו</span>':chev}</button>`).join("")}</div>
      <button class="btn ghost wide" data-act="sheet-close">ביטול</button>`); break; }
    case "phase": if(D.p===S.phase) break; sheet(`<h2>להעביר את הפלוגה ל${PH[D.p]}?</h2><p class="muted" style="margin:0">השלב משותף לכל המשתמשים: מסך הבית${D.p==="credit"||S.phase==="credit"?" והלשונית השנייה למטה":""} ישתנו אצל כולם. אפשר לחזור בכל רגע.</p><div class="row"><button class="btn" data-act="phase-yes" data-p="${D.p}">כן, להעביר ל${PH[D.p]}</button><button class="btn ghost" data-act="sheet-close">ביטול</button></div>`); break;
    case "phase-yes": closeSheet(); S.phase=D.p; save(); render(true); toast(`הפלוגה עברה ל${PH[D.p]}`); break;
    case "set-open": go("settings",{sec:D.sec}); break;
    case "r1-open": { const o=c.open===D.s; c.open=o?null:D.s; render(); break; }
    case "r1-team-ask": { const m=r1Day(D.d); const L=S.soldiers.filter(s=>inR1(s)&&s.team===D.t&&!m[s.id]); if(!L.length){ toast("כל הצוות כבר דווח"); break; }
      sheet(`<h2>לסמן ${L.length} חיילים ״בבסיס״?</h2><p class="muted" style="margin:0">${h(team(D.t).name)} · ${fmtDay(D.d)}. רק מי שעוד לא דווח היום. מי שכבר דווח לא ישתנה.</p><p class="small" style="margin:0">${L.map(s=>h(s.name)).join(" · ")}</p><div class="row"><button class="btn" data-act="r1-team-base" data-t="${D.t}" data-d="${D.d}">כן, לסמן ${L.length} בבסיס</button><button class="btn ghost" data-act="sheet-close">ביטול</button></div>`); break; }
    case "r1-copy-ask": { const m=r1Day(D.d), y=r1Day(addDays(D.d,-1)); const n=S.soldiers.filter(s=>inR1(s)&&!m[s.id]&&y[s.id]).length; if(!n){ toast("אין מה להעתיק מאתמול"); break; }
      sheet(`<h2>להעתיק מאתמול ל־${n} חיילים?</h2><p class="muted" style="margin:0">מי שעוד לא דווח היום יקבל את הסטטוס שהיה לו אתמול. מי שכבר דווח לא ישתנה.</p><div class="row"><button class="btn" data-act="r1-copy" data-d="${D.d}">כן, להעתיק ל־${n}</button><button class="btn ghost" data-act="sheet-close">ביטול</button></div>`); break; }
    case "shmap-off-ask": sheet(`<h2>לכבות את מצב שמ״פ?</h2><p class="muted" style="margin:0">הדוח היומי ייעצר לכל הפלוגה, וכל החיילים ייחשבו ״לא בשמ״פ״. הדיווחים הקודמים נשמרים. אפשר להפעיל שוב בכל רגע.</p><div class="row"><button class="btn" data-act="shmap" data-on="0">כן, לכבות</button><button class="btn ghost" data-act="sheet-close">ביטול</button></div>`); break;
    case "r1-team-base": { closeSheet(); const m=r1Day(D.d); let n=0; S.soldiers.filter(s=>inR1(s)&&s.team===D.t&&!m[s.id]).forEach(s=>{ S.r1.log.push({id:uid("r"),date:D.d,soldier:s.id,status:"base",note:r1Notes(D.d)[s.id]||"",at:new Date().toISOString(),by:r1By()}); n++; }); save(); render(); toast(n?`${n} חיילים סומנו בבסיס`:"כל הצוות כבר דווח"); break; }
    case "jump-rail": $("#rail").scrollIntoView({behavior:"smooth"}); break;
    case "sign-filter": goRoot("sign",{f:D.f}); break;
    case "sign-f": c.f=D.f; render(); break;
    case "credit-f": goRoot("credit"); cur().f=D.f; render(); break;
    case "credit-team": goRoot("credit"); cur().t=D.t; render(); break;
    case "next-credit": { const L=soldiersSorted(S.soldiers); const cid=c.v==="soldier"?c.id:null; const i0=Math.max(0,L.findIndex(x=>x.id===cid)); const s=[...L.slice(i0+1),...L.slice(0,i0+1)].find(x=>x.id!==cid&&["none","part"].includes(cStatus(x).k)); if(s){ if(c.v==="soldier") c.id=s.id, render(true); else go("soldier",{id:s.id}); } else toast("כל החיילים זוכו"); break; }
    case "rep-credit": goRoot("reports"); go("reports",{k:"credit"}); break;
    case "sign-t": c.t=D.t; render(); break;
    case "next-unsigned": { const L=soldiersSorted(S.soldiers); const s=L.find(s=>["sig","missing"].includes(sStatus(s).k))||L.find(s=>sStatus(s).k==="none"); if(s) go("soldier",{id:s.id}); else toast("כל החיילים הושלמו"); break; }
    case "gear": { if(c.v==="gear"){ c.cat=D.cat; c.f=D.f||"all"; render(); } else goRoot("gear",{cat:D.cat,f:D.f}); break; }
    case "gear-f": c.f=D.f; render(); break;
    case "gear-t": c.t=D.t; render(); break;
    case "tick": { const s=sol(D.s), it=s.items.find(i=>i.id===D.i); if(it.signedDoc&&it.checked){ toast("הפריט כבר חתום. כדי לשנות, לחצו ⋯ ליד הפריט"); break; } it.checked=!it.checked; save(); render(); break; }
    case "check-all": sol(D.id).items.forEach(i=>i.checked=true); save(); render(); break;
    case "apply-tpl": applyTemplate(sol(D.id)); save(); render(); break;
    case "arrived": sol(D.id).arrived=dayKey(); save(); render(); break;
    case "sig-clear": delete draftSig[D.id]; render(); break;
    case "sign-save": { const s=sol(D.id); const sg=await sigData(D.id); if(!sg){ toast("החייל עוד לא חתם בתיבה"); document.getElementById("sigSec").scrollIntoView({behavior:"smooth"}); break; }
      const d=makeSignDoc(s,sg); d.photos=takePh("sg-"+s.id); delete draftSig[D.id]; save(); render(); doneFx(); toast(`נחתם: ${d.items.length} פריטים, ${fmtTime(d.at)}`); break; }
    case "stickers": stickerSheet(D.cat||"weapon",D.t||"all"); break;
    case "st-mode": { document.querySelectorAll('[data-act="st-mode"]').forEach(b=>b.setAttribute("aria-pressed",b.dataset.m===D.m)); $("#st-serial").hidden=D.m!=="serial"; $("#st-name").hidden=D.m!=="name"; break; }
    case "stickers-pdf": { const nameOnly=$("#st-name")&&!$("#st-name").hidden; const cats=[...($("#st-w").checked?["weapon"]:[]),...($("#st-z").checked?["zalam"]:[])]; const tid=$("#st-team").value;
      const L=nameOnly?(()=>{ const k=Math.max(1,Math.min(24,+$("#st-n").value||1)); return soldiersSorted(S.soldiers.filter(s=>!s.off&&(tid==="all"||s.team===tid))).flatMap(s=>Array(k).fill({a:null,s})); })():stickerList(tid,cats);
      if(!L.length){ toast(nameOnly?"אין חיילים בבחירה הזו":"אין פריטים משויכים לחיילים בבחירה הזו"); break; } closeSheet();
      await busy(`מכין ${L.length} מדבקות…`, async()=>{ await offer(`מדבקות_${tid==="all"?"כל_הצוותים":team(tid).name}_${dayKey()}.pdf`.replace(/[\\/:*?"<>| ]/g,"_"), await stickersPdf(L)); }); break; }
    case "pdf": { const d=S.docs.find(x=>x.id===D.id); await busy("מכין PDF…", async()=>{ await offer(docFileName(d), await pdfFor([d])); }); break; }
    case "pdf-zip": { const list=docsFiltered(c.f||"all");
      await busy(`מכין ${list.length} מסמכים…`, async()=>{ const z=new JSZip(); for(const d of list){ z.file(docFileName(d), await pdfFor([d])); } await offer(`מסמכי_החתמות_${S.company.name}_${dayKey()}.zip`, await z.generateAsync({type:"blob"})); }); break; }
    case "pdf-merged": { const list=docsFiltered(c.f||"all").slice().reverse();
      await busy(`מכין ${list.length} עמודים…`, async()=>{ await offer(`מסמכי_החתמות_${S.company.name}_${dayKey()}.pdf`, await pdfFor(list)); }); break; }
    case "item-menu": { const s=sol(D.s); itemSheet(s, s.items.find(i=>i.id===D.i)); break; }
    case "add-item": itemSheet(sol(D.id),null); break;
    case "quick-item": $("#it-name").value=D.n; $("#it-serial").focus(); break;
    case "item-save": itemSave(D.s,D.i); break;
    case "item-del": { const s=sol(D.s), it=s.items.find(i=>i.id===D.i); const a=asset(it.assetId);
      if(a&&a.holder===s.id){ closeSheet(); returnFlow(a); } else { s.items=s.items.filter(i=>i.id!==it.id); save(); closeSheet(); render(); } break; }
    case "swap-asset": { const s=sol(D.s); swapAsset(s, s.items.find(i=>i.id===D.i)); break; }
    case "swap-to": case "swap-typed": { const s=sol(D.s), it=s.items.find(i=>i.id===D.i), old=asset(it.assetId);
      let a = A==="swap-to" ? asset(D.a) : null;
      if(A==="swap-typed"){ const v=$("#swq").value.trim(); if(!v){ toast("הקלידו מספר"); break; }
        a=S.assets.find(x=>norm(x.serial)===norm(v)); if(a&&a.holder&&a.holder!==s.id){ toast(`המספר רשום אצל ${sol(a.holder).name}. העבירו אותו מכרטיס הפריט.`); break; }
        if(!a){ a={id:uid("a"),cat:old.cat,type:old.type,serial:v,holder:null,status:"ok",note:"",history:[]}; S.assets.push(a); } }
      if(old) old.holder=null; a.holder=s.id; it.assetId=a.id; it.signedDoc=null; save(); closeSheet(); render(); toast("המספר עודכן"); break; }
    case "transfer": transferFlow(asset(D.id)); break;
    case "pick": pick.cb(sol(D.id)); break;
    case "transfer-save": await transferSave(D.a,D.to); break;
    case "return": returnFlow(asset(D.id)); break;
    case "night-mark": try{ localStorage.setItem("night:"+dayKey()+":"+D.k,"1"); }catch(_){} setTimeout(()=>render(),400); return;
    case "night-open": sheet(`<div class="row between"><h2>עדכון צל״ם</h2><button class="mini" data-act="sheet-close">סגירה</button></div>`+nightCard(true).replace('<section class="card" id="night">','<section>')); break;
    case "photo-del": (draftPh[D.k]||[]).splice(+D.i,1); refreshPh(D.k); break;
    case "photo-view": { const d=S.docs.find(x=>x.id===D.d); sheet(`<div class="row between"><h2>תמונה מהמסמך</h2><button class="mini" data-act="sheet-close">סגירה</button></div><img src="${d.photos[+D.i]}" alt="" style="width:100%;border-radius:10px"><p class="small muted" style="margin:0">${fmtTime(d.at)}${d.by?" · "+h(d.by):""}</p>`); break; }
    case "deposit": case "withdraw": case "credit": depFlow(A,D.s,D.i); break;
    case "pick-sign": soldierPicker("החתמת חייל",null,s=>{ closeSheet(); go("soldier",{id:s.id}); setTimeout(()=>$("#eq")?.scrollIntoView({block:"start"}),60); }); break;
    case "sgt-move": { const myT=(typeof ME!=="undefined"&&ME?.team)||""; pick={cb:null,exclude:null}; soldierPicker("ממי מעבירים?",null,from=>{ if(myT&&from.team!==myT){ toast("אפשר להעביר רק מחיילי הצוות שלך"); return; } if(!from.items.some(i=>i.checked||i.signedDoc)){ toast("אין לחייל ציוד חתום"); return; } closeSheet(); soldierPicker(`מ${from.name} אל…`,from.id,to=>{ closeSheet(); depFlow("move",from.id,null,to.id); }); }); break; }
    case "pick-dep": depMine(); break;
    case "dep-save-me": await depSaveMine(); break;
    case "pick-credit": soldierPicker("זיכוי חייל",null,s=>{ closeSheet(); depFlow("credit",s.id); }); break;
    case "dep-save": await depSave(D.k,D.s,D.to); break;
    case "move": soldierPicker("העברה אל…",D.s,to=>{ closeSheet(); depFlow("move",D.s,D.i,to.id); }); break;
    case "return-save": await returnSave(D.a); break;
    case "astat": { const a=asset(D.id); if(a.status===D.s) break; if(D.s==="ok"){ setStatus(a,"ok",""); render(); break; }
      sheet(`<h2>סימון כ${ASTAT[D.s][0]}</h2><label class="f">${D.s==="faulty"?"מה התקלה":"לאן נשלח ומה התקלה"}<input id="st-note" value="${h(a.note)}"></label><div class="row"><button class="btn" data-act="astat-save" data-id="${a.id}" data-s="${D.s}">שמירה</button><button class="btn ghost" data-act="sheet-close">ביטול</button></div>`); break; }
    case "astat-save": setStatus(asset(D.id),D.s,$("#st-note").value.trim()); closeSheet(); render(); break;
    case "add-asset": sheet(`<div class="row between"><h2>הוספת ${CAT[D.cat]} למלאי</h2><button class="mini" data-act="sheet-close">סגירה</button></div><div class="fgrid"><label class="f">סוג<input id="na-type" list="types" value="${D.cat==="weapon"?"M4":"כוונת מפרו"}"></label><label class="f">מספר<input id="na-serial" class="serial" style="text-align:right"></label></div><datalist id="types">${[...new Set(S.assets.filter(a=>a.cat===D.cat).map(a=>a.type))].map(t=>`<option value="${h(t)}">`).join("")}</datalist><button class="btn" data-act="add-asset-save" data-cat="${D.cat}">הוספה</button>`); break;
    case "add-asset-save": { const t=$("#na-type").value.trim(), sr=$("#na-serial").value.trim(); if(!t||!sr){ toast("חסר סוג או מספר"); break; } if(S.assets.some(a=>norm(a.serial)===norm(sr))){ toast("המספר כבר קיים במלאי"); break; } S.assets.push({id:uid("a"),cat:D.cat,type:t,serial:sr,holder:null,status:"ok",note:"",history:[]}); save(); closeSheet(); render(); toast("נוסף למלאי"); break; }
    case "edit-soldier": soldierSheet(sol(D.id)); break;
    case "add-soldier": soldierSheet(null,D.team); break;
    case "soldier-save": { const name=$("#so-name").value.trim(); if(!name){ toast("חסר שם"); break; }
      const v={name,pn:$("#so-pn").value.trim(),team:$("#so-team").value,role:$("#so-role").value.trim(),phone:$("#so-phone").value.trim(),arrived:$("#so-arr").value,bday:$("#so-bday").value,quals:$("#so-quals").value.split(",").map(x=>x.trim()).filter(Boolean),diet:[...document.querySelectorAll("[data-diet]:checked")].map(x=>x.dataset.diet)};
      if(D.id){ Object.assign(sol(D.id),v); save(); closeSheet(); render(); }
      else { const s={id:uid("s"),...v,items:[]}; applyTemplate(s); S.soldiers.push(s); save(); closeSheet(); if(S.role==="admin") go("soldier",{id:s.id}); else { toast("החייל נוסף"); render(); } }
      break; }
    case "soldier-del": $("#so-confirm").innerHTML=`<div class="note">למחוק את ${h(sol(D.id).name)}? הציוד שלו יחזור למחסן, והמסמכים החתומים יישמרו. <button class="link" data-act="soldier-del-yes" data-id="${D.id}">כן, למחוק</button></div>`; break;
    case "soldier-del-yes": S.assets.forEach(a=>{ if(a.holder===D.id) a.holder=null; }); S.soldiers=S.soldiers.filter(s=>s.id!==D.id); save(); closeSheet(); back(); break;
    case "edit-vehicle": vehicleSheet(S.vehicles.find(v=>v.id===D.id)); break;
    case "vehicle-save": { const v={type:$("#v-type").value.trim(),plate:$("#v-plate").value.trim(),driver:$("#v-driver").value,status:$("#v-status").value,note:$("#v-note").value.trim()}; if(!v.type){ toast("חסר סוג רכב"); break; }
      if(D.id) Object.assign(S.vehicles.find(x=>x.id===D.id),v); else S.vehicles.push({id:uid("v"),...v}); save(); closeSheet(); render(); break; }
    case "vehicle-del": S.vehicles=S.vehicles.filter(v=>v.id!==D.id); save(); closeSheet(); render(); break;
    case "r1-day": c.day=D.d; render(); break;
    case "shmap": { closeSheet(); if(S.role!=="admin") break; S.company.shmap=D.on==="1"; save(); toast(S.company.shmap?"השמ״פ פעיל":"השמ״פ סומן כלא פעיל"); render(); break; }
    case "r1-off": { const s=sol(D.s); s.off=true; s.offAt=dayKey(); save(); toast(`${s.name} הוצא מהרשימות (לא בשמ״פ)`); render(); break; }
    case "r1-on": { const s=sol(D.s); s.off=false; delete s.offAt; save(); toast(`${s.name} חזר לשמ״פ`); render(); break; }
    case "r1-xlsx": await r1Xlsx(D.d||dayKey()); break;
    case "r1-t": c.t=D.t; render(); break;
    case "r1-set": { c.open=null; if(r1Day(D.d)[D.s]===D.st){ render(); break; } S.r1.log.push({id:uid("r"),date:D.d,soldier:D.s,status:D.st,note:r1Notes(D.d)[D.s]||"",at:new Date().toISOString(),by:r1By()}); save(); render(); break; }
    case "r1-note": { const s=sol(D.s); sheet(`<h2>הערה: ${h(s.name)}</h2><input id="r1n" value="${h(r1Notes(D.d)[D.s]||"")}" aria-label="הערה"><div class="row"><button class="btn" data-act="r1-note-save" data-s="${D.s}" data-d="${D.d}">שמירה</button><button class="btn ghost" data-act="sheet-close">ביטול</button></div>`); break; }
    case "r1-note-save": { const st=r1Day(D.d)[D.s]; if(!st){ toast("קודם בוחרים סטטוס"); break; } S.r1.log.push({id:uid("r"),date:D.d,soldier:D.s,status:st,note:$("#r1n").value.trim(),at:new Date().toISOString(),by:r1By()}); save(); closeSheet(); render(); break; }
    case "r1-copy": { closeSheet(); const m=r1Day(D.d), y=r1Day(addDays(D.d,-1)); let n=0; S.soldiers.filter(inR1).forEach(s=>{ if(!m[s.id]&&y[s.id]){ S.r1.log.push({id:uid("r"),date:D.d,soldier:s.id,status:y[s.id],note:"",at:new Date().toISOString(),by:r1By()+" (הועתק מאתמול)"}); n++; } }); save(); render(); toast(n?`הועתקו ${n} דיווחים`:"אין מה להעתיק"); break; }
    case "r1-copytext": { const m=r1Day(D.d), n=r1Notes(D.d); const L=soldiersSorted(S.soldiers.filter(inR1));
      const parts=[`דוח 1 · ${S.company.name} · ${fullDay(D.d)}${S.company.callup?" · "+callupTxt(D.d):""}`, S.r1.statuses.map(x=>`${x.name}: ${L.filter(s=>m[s.id]===x.id).length}`).join(" | ")+` | לא דווח: ${L.filter(s=>!m[s.id]).length}`];
      [...S.r1.statuses.map(x=>[x.name,L.filter(s=>m[s.id]===x.id)]),["לא דווח",L.filter(s=>!m[s.id])]].forEach(([nm,g])=>{ if(g.length) parts.push(`\n*${nm} (${g.length})*\n`+g.map(s=>`${s.name} · ${team(s.team).name}${n[s.id]?" · "+n[s.id]:""}`).join("\n")); });
      const text=parts.join("\n");
      try{ await navigator.clipboard.writeText(text); toast("הדוח הועתק. אפשר להדביק בוואטסאפ"); }
      catch(_){ sheet(`<h2>העתקת הדוח</h2><p class="muted small" style="margin:0">ההעתקה האוטומטית לא זמינה כאן. סמנו את הטקסט והעתיקו.</p><textarea id="r1txt" style="min-height:240px" readonly>${h(text)}</textarea><button class="btn ghost" data-act="sheet-close">סגירה</button>`); $("#r1txt").select(); }
      break; }
    case "r1-csv-day": { const m=r1Day(D.d), n=r1Notes(D.d); await offer(`דוח1_${D.d}.csv`, csv([["תאריך","שם","מ״א","צוות","סטטוס","הערה"],...soldiersSorted(S.soldiers.filter(inR1)).map(s=>[D.d,s.name,s.pn,team(s.team).name,S.r1.statuses.find(x=>x.id===m[s.id])?.name||"לא דווח",n[s.id]||""])])); break; }
    case "r1-csv-all": { const dset=new Set(S.r1.log.map(e=>e.date)); if(S.company.callup){ for(let dd=S.company.callup; dd<=dayKey(); dd=addDays(dd,1)) dset.add(dd); } const days=[...dset].sort(); const rows=[["תאריך","יום","יום לצו","שם","מ״א","צוות","סטטוס סופי ליום","הערה"]];
      days.forEach(dd=>{ const m=r1Day(dd), n=r1Notes(dd); const wd=fullDay(dd).split(" ").slice(0,-1).join(" "), cn=callupN(dd); soldiersSorted(S.soldiers).forEach(s=>rows.push([fmtDay(dd),wd,cn===null?"":cn,s.name,s.pn,team(s.team).name,S.r1.statuses.find(x=>x.id===m[s.id])?.name||"לא דווח",n[s.id]||""])); });
      const log=[["תאריך הדיווח","שם","סטטוס","הערה","עודכן ב","עודכן ע״י"],...S.r1.log.slice().sort((a,b)=>a.at.localeCompare(b.at)).map(e=>[e.date,sol(e.soldier)?.name||"",S.r1.statuses.find(x=>x.id===e.status)?.name||e.status,e.note,fmtTime(e.at),e.by])];
      const z=new JSZip(); z.file("דוח1_סיכום_יומי.csv",csv(rows)); z.file("דוח1_יומן_כל_העדכונים.csv",csv(log)); await offer(`דוח1_היסטוריה_מלאה_${dayKey()}.zip`, await z.generateAsync({type:"blob"})); break; }
    case "rep": c.k=D.k; render(); break;
    case "rep-open": go("reports",{k:D.k}); break;
    case "rep-t": c.t=D.t; render(); break;
    case "rep-csv": { const d=reportData(D.k); await offer(`${repTitle(D.k).replace(/״/g,"").replace(/[ –]+/g,"_")}_${dayKey()}.csv`, csv([d.head,...d.rows])); break; }
    case "role": S.role=D.r; stack=[{v:ROLE_TABS[D.r][0]}]; render(true); break;
    case "role-admin": S.role="admin"; stack=[{v:"home"}]; render(true); break;
    case "tpl-add": S.template.push({id:uid("tp"),name:"פריט חדש",qty:1}); save(); render(); break;
    case "tpl-del": S.template=S.template.filter(t=>t.id!==D.id); save(); render(); break;
    case "tpl-up": { const i=+D.i; if(i>0){ [S.template[i-1],S.template[i]]=[S.template[i],S.template[i-1]]; save(); render(); } break; }
    case "tpl-apply": { let n=0; S.soldiers.forEach(s=>{ n+=applyTemplate(s); }); save(); toast(n?`נוספו ${n} פריטים לחיילים`:"לכל החיילים כבר יש את כל פריטי התבנית"); break; }
    case "backup": await offer(`גיבוי_${S.company.name}_${dayKey()}.json`, JSON.stringify(S)); break;
    case "wipe": sheet(`<h2>להתחיל פלוגה ריקה?</h2><p style="margin:0">כל נתוני הדוגמה יימחקו: חיילים, ציוד, מסמכים ודוח 1. הצוותים, התבנית והסטטוסים יישארו.</p><div class="row"><button class="btn danger" data-act="wipe-yes">כן, למחוק הכל</button><button class="btn ghost" data-act="sheet-close">ביטול</button></div>`); break;
    case "wipe-yes": Object.assign(S,{soldiers:[],assets:[],docs:[],vehicles:[],sample:false}); S.r1.log=[]; save(); closeSheet(); goRoot("home"); break;
    case "reseed": { const keep=S; seed(); S.role=keep.role; save(); goRoot("home"); toast("נתוני הדוגמה נטענו"); break; }
    case "asset-edit": { const a=asset(D.id); sheet(`<div class="row between"><h2>עריכת פריט</h2><button class="mini" data-act="sheet-close">סגירה</button></div><div class="fgrid"><label class="f">סוג<input id="ae-type" value="${h(a.type)}"></label><label class="f">מספר<input id="ae-serial" dir="ltr" value="${h(a.serial)}"></label></div><button class="btn" data-act="asset-edit-save" data-id="${a.id}">שמירה</button>`); break; }
    case "asset-edit-save": { const a=asset(D.id), t=$("#ae-type").value.trim(), sr=$("#ae-serial").value.trim(); if(!t||!sr){ toast("חסר סוג או מספר"); break; }
      if(sr!==a.serial && S.assets.some(x=>x!==a&&x.cat===a.cat&&x.serial===sr)){ toast("המספר הזה כבר קיים במלאי"); break; }
      a.history.unshift({by:actor(),at:new Date().toISOString(),kind:"status",status:a.status,note:`עודכן: ${a.type} ${a.serial} ← ${t} ${sr}`}); a.type=t; a.serial=sr; save(); closeSheet(); render(); toast("נשמר"); break; }
    case "logo-del": S.company.logo=""; save(); render(); break;
    case "login": await login(); break;
    case "login-pw": case "signup-pw": { const em=($("#lg-email")?.value||"").trim(), pw=$("#lg-pass")?.value||"";
      if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)){ toast("כתובת המייל לא תקינה"); break; }
      if(pw.length<6){ toast("הסיסמה צריכה לפחות 6 תווים"); break; }
      try{ if(A==="login-pw") await signInWithEmailAndPassword(auth,em,pw); else { const c=await createUserWithEmailAndPassword(auth,em,pw); await sendEmailVerification(c.user); } }
      catch(e){ toast({"auth/invalid-credential":"מייל או סיסמה שגויים","auth/wrong-password":"מייל או סיסמה שגויים","auth/user-not-found":"אין חשבון עם המייל הזה. לחצו ״יצירת חשבון״","auth/email-already-in-use":"כבר יש חשבון עם המייל הזה. לחצו ״כניסה״","auth/too-many-requests":"יותר מדי ניסיונות. נסו שוב בעוד כמה דקות","auth/operation-not-allowed":"הכניסה עם סיסמה עוד לא הופעלה"}[e.code]||"הכניסה לא הצליחה",5000); } break; }
    case "reset-pw": { const em=($("#lg-email")?.value||"").trim(); if(!em){ toast("כתבו קודם את כתובת המייל"); break; }
      try{ await sendPasswordResetEmail(auth,em); toast("שלחנו מייל לאיפוס הסיסמה",5000); }catch(e){ toast("השליחה לא הצליחה"); } break; }
    case "verify-resend": try{ await sendEmailVerification(auth.currentUser); toast("שלחנו שוב. בדקו גם בספאם",5000); }catch(e){ toast("נסו שוב בעוד דקה"); } break;
    case "verify-done": await auth.currentUser.reload(); if(auth.currentUser.emailVerified){ location.reload(); } else toast("המייל עוד לא אושר. לחצו על הקישור במייל ששלחנו"); break;
    case "logout": await signOut(auth); location.hash=""; location.reload(); break;
    case "start-sample": seed(); S.role=ME.role; save(); startApp(); toast("נתוני הדוגמה נטענו"); break;
    case "start-empty": { seed(); Object.assign(S,{soldiers:[],assets:[],docs:[],vehicles:[],sample:false}); S.r1.log=[]; S.role=ME.role; save(); startApp(); break; }
    case "user-add": { const em=$("#nu-email").value.trim().toLowerCase(), [rl,ttl]=$("#nu-role").value.split("|"); if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)){ toast("כתובת המייל לא תקינה"); break; }
      try{ await commitOps(memberOps(CID,em,rl,S.company.name,ttl,$("#nu-name").value.trim())); $("#nu-email").value=""; $("#nu-name").value=""; toast("המשתמש נוסף. שלחו לו את הקישור"); }catch(e){ console.error(e); toast("ההוספה לא הצליחה"); } break; }
    case "user-del": try{ const b=writeBatch(fdb); b.delete(doc(fdb,B("members/"+D.e))); b.delete(doc(fdb,"members",CID+"__"+D.e)); { const e=audEntry("del","members/"+D.e,null,null); e.label=D.e; b.set(doc(fdb,B("audit/"+e.id)),e); } await b.commit(); toast("ההרשאה הוסרה"); }catch(e){ toast("ההסרה לא הצליחה"); } break;
    case "share-create": { const t=[...crypto.getRandomValues(new Uint8Array(18))].map(x=>"abcdefghijkmnpqrstuvwxyz23456789"[x%32]).join("");
      S.shares=[...(S.shares||[]).filter(x=>x.kind!==D.k),{token:t,kind:D.k,created:new Date().toISOString(),exp:newExp(),by:ME.email}];
      flush(); lastShareErr=null; await pushShares(true); render();
      if(!(await shareLive(t))){ toast("הקישור לא נשמר בשרת"+(lastShareErr?` (${lastShareErr})`:"")+". בדקו חיבור לאינטרנט ונסו שוב",7000); break; }
      try{ await navigator.clipboard.writeText(shareUrl(t)); toast("הקישור נוצר, נבדק ועובד. הועתק"); }catch(_){ toast("הקישור נוצר ונבדק"); } break; }
    case "share-teams": { const mk=()=>[...crypto.getRandomValues(new Uint8Array(18))].map(x=>"abcdefghijkmnpqrstuvwxyz23456789"[x%32]).join("");
      const add=S.teams.filter(t=>!(S.shares||[]).some(x=>x.kind==="zalam:"+t.id)).map(t=>({token:mk(),kind:"zalam:"+t.id,created:new Date().toISOString(),exp:newExp(),by:ME.email}));
      S.shares=[...(S.shares||[]),...add]; flush(); lastShareErr=null; await pushShares(true); render();
      const ok=(await Promise.all(add.map(x=>shareLive(x.token)))).filter(Boolean).length;
      toast(ok===add.length?`נוצרו ${ok} קישורים, נבדקו ועובדים`:`נוצרו ${ok} מתוך ${add.length}. בדקו חיבור ונסו שוב`+(lastShareErr?` (${lastShareErr})`:""),6000); break; }
    case "audit-load": try{ const q=await getDocs(query(collection(fdb,B("audit")),orderBy("at","desc"),limit(300))); AUD=q.docs.map(d=>d.data()); render(); }catch(e){ console.error(e); toast("טעינת היומן נכשלה"); } break;
    case "audit-csv": await offer(`יומן_פעולות_${dayKey()}.csv`, csv([["מזהה","זמן","מייל","שם","תפקיד","פעולה","אוסף","רשומה","נתיב","מה השתנה"],...AUD.map(e=>[e.id,e.at,e.by,e.name,e.role,e.op,e.col,e.label,e.path,e.diff])])); break;
    case "share-renew": case "share-renew-all": { const ex=newExp(); S.shares=(S.shares||[]).map(x=>(D.t?x.token===D.t:x.kind.startsWith("zalam:"))?{...x,exp:ex}:x); save(); lastShareErr=null; await pushShares(true); render(); toast(lastShareErr?"החידוש לא נשמר בשרת. בדקו חיבור ונסו שוב":`הקישור בתוקף עד ${fullDay(dayKey(new Date(ex)))}`); break; }
    case "share-copy": try{ await navigator.clipboard.writeText(shareUrl(D.t)); toast("הקישור הועתק"); }catch(_){ toast(shareUrl(D.t),6000); } break;
    case "share-del": try{ await deleteDoc(doc(fdb,"shares",D.t)); S.shares=(S.shares||[]).filter(x=>x.token!==D.t); synced.delete("share:"+D.t); flush(); render(); toast("הקישור בוטל"); }catch(e){ toast("הביטול לא הצליח"); } break;
    case "pick-co": if(D.cid===CID) break; if(started){ try{ localStorage.setItem("pluga.cid",D.cid); }catch(_){ } location.reload(); } else enterCompany(COMPANIES.find(c=>c.cid===D.cid)); break;
    case "switch-co": try{ localStorage.removeItem("pluga.cid"); }catch(_){ } location.reload(); break;
    case "co-create": { const nm=($("#nc-name")?.value||"").trim(), em=($("#nc-admin")?.value||ME.email).trim().toLowerCase();
      if(!nm){ toast("חסר שם פלוגה"); break; } if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)){ toast("כתובת המייל של המ״פ לא תקינה"); break; }
      try{ const cid=await createCompany(nm,em); toast("הפלוגה נפתחה. שלחו למ״פ את הקישור",5000);
        if(!started){ try{ localStorage.setItem("pluga.cid",cid); }catch(_){ } location.reload(); } else { COMPANIES.push({cid,name:nm,role:"admin"}); render(); } }catch(e){ console.error(e); toast("הפתיחה לא הצליחה"); } break; }
    case "drive-save": { const u=($("#drive-link")?.value||"").trim(), id=driveFolderId(u); if(!id){ toast("זה לא נראה כמו קישור לתיקייה בדרייב"); break; }
      try{ await driveToken(true); }catch(e){ toast("החיבור לדרייב בוטל"); break; } if(!gTok){ toast("החיבור לדרייב עוד נטען, נסו שוב בעוד רגע"); loadGis().catch(()=>{}); break; }
      try{ const f=await driveCheck(id); if(f.mimeType!=="application/vnd.google-apps.folder"){ toast("הקישור הוא לקובץ ולא לתיקייה"); break; } if(f.capabilities&&f.capabilities.canAddChildren===false){ toast("אין לחשבון הזה הרשאת עריכה בתיקייה",5000); break; }
        S.drive={url:u,id,name:f.name,done:(S.drive?.id===id?S.drive.done:{})||{}}; save(); toast(`מחובר לתיקייה ״${f.name}״`); render(); driveSync(true); }
      catch(e){ console.error(e); toast(e.status===404?"התיקייה לא נמצאה או שאין לחשבון הזה גישה אליה":"הבדיקה מול הדרייב לא הצליחה",5000); } break; }
    case "drive-sync": { try{ await driveToken(true); }catch(e){ toast("החיבור לדרייב בוטל"); break; } if(!gTok){ toast("החיבור לדרייב עוד נטען, נסו שוב בעוד רגע"); loadGis().catch(()=>{}); break; } render(); await driveSync(true); render(); break; }
    case "copy-link": { const u=location.origin+location.pathname; try{ await navigator.clipboard.writeText(u); toast("הקישור הועתק"); }catch(_){ toast(u,6000); } break; }
    case "sheet-close": closeSheet(); break;
  }
});
document.addEventListener("input", e=>{
  const t=e.target, ds=t.dataset;
  if(t.id==="q") return doSearch(t.value);
  if(t.id==="dpq"){ const q=t.value.trim().toLowerCase(); document.querySelectorAll("#dpl [data-q]").forEach(r=>r.hidden=!!q&&!r.dataset.q.includes(q)); return; }
  if(t.id==="set-logo" && t.files[0]){ const img=new Image(); img.onload=()=>{ const k=Math.min(1,256/Math.max(img.width,img.height)); const c=document.createElement("canvas"); c.width=Math.round(img.width*k); c.height=Math.round(img.height*k); c.getContext("2d").drawImage(img,0,0,c.width,c.height); S.company.logo=c.toDataURL("image/png"); URL.revokeObjectURL(img.src); save(); render(); toast("הסמל עודכן"); }; img.src=URL.createObjectURL(t.files[0]); }
  if(t.id==="set-name"){ setDoc(doc(fdb,"companies",CID),{name:t.value},{merge:true}).catch(()=>{}); S.company.name=t.value; $("#coName").textContent=t.value; save(); }
  if(t.id==="set-greet"){ S.company.greet=t.value; save(); }
  if(t.id==="set-callup"){ S.company.callup=t.value||""; save(); render(); }
  if(ds.teamName){ S.teams.find(x=>x.id===ds.teamName).name=t.value; save(); }
  if(ds.teamSgt!==undefined){ S.teams.find(x=>x.id===ds.teamSgt).sgt=t.value||null; save(); }
  if(ds.teamCmd!==undefined){ S.teams.find(x=>x.id===ds.teamCmd).cmd=t.value||null; save(); }
  if(ds.teamStick){ S.teams.find(x=>x.id===ds.teamStick).sticker=t.value; save(); render(); }
  if(ds.tplName){ S.template.find(x=>x.id===ds.tplName).name=t.value; save(); }
  if(ds.tplQty){ S.template.find(x=>x.id===ds.tplQty).qty=Math.max(1,+t.value||1); save(); }
  if(ds.r1Name){ S.r1.statuses.find(x=>x.id===ds.r1Name).name=t.value; save(); }
});
document.addEventListener("change", e=>{
  if(e.target.dataset?.depM!==undefined){ const n=document.querySelectorAll("[data-dep-m]:checked").length; const el=$("#dpn"); if(el) el.textContent=n?`נבחרו ${n} פריטים. הם יירשמו כמופקדים רק אחרי חתימה ואישור.`:"לא נבחרו פריטים"; const ok=$("#dpok"); if(ok){ ok.disabled=!n; ok.textContent=n===1?"אישור הפקדה של פריט אחד":n?`אישור הפקדה של ${n} פריטים`:"בחרו פריטים להפקדה"; } }
  const t=e.target;
  if(t.dataset.photo && t.files?.length){ const k=t.dataset.photo; (async()=>{ for(const f of [...t.files]){ if((draftPh[k]||[]).length>=3){ toast("עד 3 תמונות"); break; } try{ (draftPh[k]=draftPh[k]||[]).push(await shrinkPhoto(f)); }catch(_){ toast("לא הצלחתי לקרוא את התמונה"); } } refreshPh(k); })(); return; }
  if(t.id==="r1date" && t.value){ cur().day=t.value; render(); }
  if(t.dataset.tsel!==undefined){ cur().t=t.value; render(); return; }
  if(t.dataset.userTeam!==undefined){ const u=USERS.find(x=>x.email===t.dataset.userTeam); if(u) commitOps(memberOps(CID,u.email,u.role,S.company.name,u.title||"",u.name||"",t.value)).then(()=>toast("הצוות נשמר")).catch(()=>toast("השמירה לא הצליחה")); }
  if(t.dataset.userName!==undefined){ const u=USERS.find(x=>x.email===t.dataset.userName); if(u){ const nm=t.value.trim(); if(u.email===ME.email) ME.uname=nm; commitOps(memberOps(CID,u.email,u.role,S.company.name,u.title||"",nm)).then(()=>toast("השם נשמר")).catch(()=>toast("השמירה לא הצליחה")); } }
  if(t.dataset.myTitle!==undefined){ ME.title=t.value; commitOps(memberOps(CID,ME.email,"admin",S.company.name,t.value)).then(()=>toast("התפקיד עודכן")).catch(()=>toast("העדכון לא הצליח")); }
  if(t.dataset.tplKind){ const tp=S.template.find(x=>x.id===t.dataset.tplKind); if(t.value) tp.kind=t.value; else delete tp.kind; save(); }
  if(t.id==="restore-first" && t.files[0]){ const r=new FileReader(); r.onload=()=>{ try{ const d=JSON.parse(r.result); if(!d.soldiers||!d.teams) throw 0; d.role=ME.role; d.sample=false; d.docs=d.docs||[]; d.vehicles=d.vehicles||[]; S=d; save(); startApp(); toast(`נטענו ${d.soldiers.length} חיילים`); }catch(_){ toast("הקובץ הזה לא נראה כמו קובץ נתונים של המערכת"); } }; r.readAsText(t.files[0]); }
  if(t.id==="restore" && t.files[0]){ const r=new FileReader(); r.onload=()=>{ try{ const d=JSON.parse(r.result); if(!d.soldiers||!d.teams) throw 0; d.role=S.role; if(d.company && d.company.logo===undefined) d.company.logo=S.company.logo; S=d; save(); goRoot("home"); toast("הגיבוי נטען"); }catch(_){ toast("הקובץ הזה לא נראה כמו גיבוי של המערכת"); } }; r.readAsText(t.files[0]); }
});
$("#q").addEventListener("keydown", e=>{ if(e.key==="Escape") closeSearch(); if(e.key==="Enter"){ const f=$("#results [data-act]"); if(f) f.click(); } });
$("#q").addEventListener("focus", e=>{ if(e.target.value) doSearch(e.target.value); });
$("#brand").onclick=()=>goRoot("home");
$("#gear").onclick=()=>go("settings",{});
document.addEventListener("keydown", e=>{ if(e.key==="Escape") closeSheet(); if(e.key==="/" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)){ e.preventDefault(); $("#q").focus(); } });
let lastW=0, resizeT=0; window.addEventListener("resize",()=>{ if(window.innerWidth===lastW) return; lastW=window.innerWidth; if(cur().v==="soldier"){ clearTimeout(resizeT); resizeT=setTimeout(()=>render(),200);} });

/* ============ boot: sign-in, company, role, live data ============ */
const LS={get:k=>{ try{ return localStorage.getItem(k); }catch(_){ return null; } }, set:(k,v)=>{ try{ localStorage.setItem(k,v); }catch(_){ } }};
function logoHtml(big){ const l=LS.get("pluga.logo"); if(!l) return ""; if(l==="builtin") return `<span class="logo big full" aria-hidden="true"></span>`; return `<img src="${h(l)}" alt="" style="max-width:170px;max-height:130px;margin:0 auto 4px;display:block">`; }
gate(`<div class="eyebrow">מנהלת הפלוגה</div><h1>טוען…</h1><div class="spin" aria-hidden="true"></div>`);
const SHARE=new URLSearchParams(location.search).get("share");
let booted=false;
document.addEventListener("keydown",e=>{ if(e.key==="Enter"&&(e.target.id==="lg-pass"||e.target.id==="lg-email")){ e.preventDefault(); $("[data-act=login-pw]")?.click(); } });
if(SHARE) showShare(SHARE); else { getRedirectResult(auth).catch(()=>{}); onAuthStateChanged(auth, onUser); }
async function showShare(t){
  let d=null; try{ const x=await getDoc(doc(fdb,"shares",t)); if(x.exists()){ d=x.data(); if(!d.rows) d.rows=JSON.parse(d.rowsJ||"[]"); } }catch(e){ console.error(e); }
  $("#tabs").hidden=true; $("#searchWrap").hidden=true; $("#gear").hidden=true;
  if(!d){ gate(`<h1>הקישור לא פעיל</h1><p style="margin:0">ייתכן שהקישור בוטל. בקשו מהמ״פ קישור חדש.</p>`); return; }
  $("#coName").textContent=d.company; S={company:{name:d.company,logo:d.logo}}; applyLogo();
  const mono=d.head.map(x=>x.includes("מספר")||x==="מ״א");
  $("#view").innerHTML=`<div class="row between"><h1>${h(d.title)}</h1><span class="pill p-info">צפייה בלבד</span></div>
    <div class="row between"><span class="muted small">${h(d.company)} · עודכן ${fmtTime(d.updated)} · ${d.rows.length} שורות</span><button class="btn ghost" id="share-csv">הורדה לאקסל (CSV)</button></div>
    <div class="tbl"><table><thead><tr>${d.head.map(x=>`<th>${h(x)}</th>`).join("")}</tr></thead><tbody>${d.rows.map(r=>`<tr>${r.map((v,i)=>`<td${mono[i]?' class="serial"':""}>${h(v)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  $("#share-csv").onclick=()=>offer(`${d.title.replace(/״/g,"")}.csv`, csv([d.head,...d.rows]));
}
async function onUser(user){
  if(!user){ booted=false; started=false; S=null; ME=null;
    gate(`<div class="login">${logoHtml()}<div class="eyebrow">${h(LS.get("pluga.coName")||"מנהלת הפלוגה")}</div><h1>כניסה</h1>
      <button class="btn wide g-btn" data-act="login"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.6 12.2c0-.7-.1-1.4-.2-2H12v3.9h6a5.1 5.1 0 0 1-2.2 3.3v2.7h3.6c2-1.9 3.2-4.7 3.2-7.9z"/><path fill="#34A853" d="M12 23c3 0 5.5-1 7.4-2.7l-3.6-2.8c-1 .7-2.3 1.1-3.8 1.1-2.9 0-5.4-2-6.3-4.6H2v2.9A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.7 14c-.2-.7-.4-1.4-.4-2.1s.1-1.5.4-2.1V6.9H2A11 11 0 0 0 2 17z"/><path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2 6.9l3.7 2.9C6.6 7.3 9.1 5.4 12 5.4z"/></svg>המשך עם Google</button>
      <div class="or" role="separator"><span>או</span></div>
      <div class="igroup"><input id="lg-email" type="email" dir="ltr" autocomplete="username" placeholder="מייל" aria-label="מייל"><input id="lg-pass" type="password" dir="ltr" autocomplete="current-password" placeholder="סיסמה" aria-label="סיסמה"></div>
      <button class="btn wide ghost" data-act="login-pw">כניסה עם מייל</button>
      <div class="links"><button class="link" data-act="signup-pw">יצירת חשבון</button><span aria-hidden="true">·</span><button class="link" data-act="reset-pw">שכחתי סיסמה</button></div>
      <p class="foot">רק מי שקיבל הרשאה מהמ״פ רואה נתונים.<br>נפתח מוואטסאפ? פתחו את הקישור בספארי או בכרום.</p></div>`); return; }
  if(booted) return;
  if(!user.emailVerified){ gate(`<h1>אישור כתובת המייל</h1><p style="margin:0">שלחנו מייל אימות ל־<b dir="ltr">${h(user.email)}</b>. לחצו על הקישור שבמייל (בדקו גם בספאם), ואז על ״אישרתי״.</p><button class="btn wide" data-act="verify-done">אישרתי</button><div class="row" style="justify-content:center"><button class="btn ghost" data-act="verify-resend">שליחה מחדש</button><button class="btn ghost" data-act="logout">יציאה</button></div>`); return; }
  booted=true;
  gate(`<div class="eyebrow">מנהלת הפלוגה</div><h1>טוען נתונים…</h1><div class="spin" aria-hidden="true"></div>`);
  ME={email:user.email.toLowerCase(), name:user.displayName||user.email, role:null, owner:false};
  let {list,owner}=await myCompanies(user); ME.owner=owner;
  if(owner && !list.length){
    let cid=null; try{ cid=await migrateLegacy(user); }catch(e){ console.error(e); }
    if(cid){ LS.set("pluga.cid",cid); ({list}=await myCompanies(user)); }
  }
  COMPANIES=list;
  if(!list.length){
    if(owner){ gate(`<h1>פתיחת הפלוגה הראשונה</h1><p style="margin:0">איך קוראים לפלוגה?</p><label class="f" style="width:100%;text-align:right">שם הפלוגה<input id="nc-name" placeholder="פלוגה ט׳ 699"></label><button class="btn wide" data-act="co-create">פתיחה</button>`); return; }
    gate(`<h1>אין עדיין הרשאה</h1><p style="margin:0">החשבון <b dir="ltr">${h(user.email)}</b> עוד לא קיבל גישה לאף פלוגה. בקשו מהמ״פ להוסיף אותו בהגדרות ← משתמשים והרשאות.</p><button class="btn ghost" data-act="logout">כניסה עם חשבון אחר</button>`); return;
  }
  const last=list.find(c=>c.cid===LS.get("pluga.cid"));
  if(last) return enterCompany(last);
  if(list.length===1) return enterCompany(list[0]);
  gate(`<h1>באיזו פלוגה?</h1><div class="list" style="width:100%;text-align:right">${list.map(c=>`<button class="li" data-act="pick-co" data-cid="${h(c.cid)}"><div class="grow"><div class="t">${h(c.name)}</div><div class="s">${{admin:"גישה מלאה",clerk:"שלישות, דוח 1",viewer:"צפייה בלבד"}[c.role]||""}</div></div><span class="small muted">כניסה ←</span></button>`).join("")}</div><button class="btn ghost" data-act="logout">יציאה</button>`);
}
async function enterCompany(c){
  if(!c) return;
  CID=c.cid; ME.role=c.role; ME.title=c.title||""; ME.uname=c.uname||""; ME.team=c.team||""; getDoc(doc(fdb,"companies",c.cid,"members",ME.email)).then(x=>{ if(x.exists()){ const m=x.data(); if(m.name) ME.uname=m.name; ME.team=m.team||ME.team; if(S) render(); } }).catch(()=>{}); LS.set("pluga.cid",c.cid);
  gate(`<div class="eyebrow">${h(c.name)}</div><h1>טוען נתונים…</h1><div class="spin" aria-hidden="true"></div>`);
  const metaExists=await subscribe();
  S.role=ME.role;
  if(ME.role==="admin") watchUsers();
  if(!metaExists && ME.role==="admin"){
    gate(`<h1>ברוך הבא, ${h(ME.name.split(" ")[0])}</h1><p style="margin:0">${h(c.name)} מחוברת ומוכנה. איך מתחילים?</p><button class="btn wide" data-act="start-empty">פלוגה ריקה</button><label class="btn ghost wide" style="cursor:pointer">טעינת נתוני הפלוגה מקובץ<input type="file" id="restore-first" accept=".json,application/json" hidden></label><button class="btn ghost wide" data-act="start-sample">עם נתוני דוגמה בדויים (כדי להתנסות)</button>${COMPANIES.length>1?'<button class="link small" data-act="switch-co">החלפת פלוגה</button>':""}`); return;
  }
  if(!metaExists){ gate(`<h1>הפלוגה עוד לא הוגדרה</h1><p style="margin:0">המ״פ צריך להיכנס פעם ראשונה ולהגדיר אותה.</p><button class="btn ghost" data-act="logout">יציאה</button>`); return; }
  startApp();
}
function startApp(){
  started=true;
  if(!S.company.name || S.company.name==="פלוגה ב׳") S.company.name=COMPANIES.find(c=>c.cid===CID)?.name||S.company.name;
  LS.set("pluga.coName",S.company.name); LS.set("pluga.logo",S.company.logo||"");
  lastW=window.innerWidth; const hsh=location.hash.slice(1);
  stack=[{v:ROLE_TABS[S.role][0]}]; if(S.role==="admin" && (hsh==="r1"||hsh==="reports")) stack.push({v:hsh});
  updNet(); if(ME.role==="admin") loadGis().catch(()=>{}); render(true); setTimeout(()=>{ pushShares(true).catch(()=>{}); },2500);
}
