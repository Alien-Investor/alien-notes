'use strict';
// Prüfprogramm für die echte Hülle (Alien Notes, aus Alien Pass übernommen): lädt main.js wie die App und prüft von innen (keine Fernsteuerung
// von außen — die Hülle verweigert --remote-debugging-*, und die Fuses sperren --inspect). Aufruf über verify-desktop.mjs.
// Gibt je Prüfung eine Zeile "R <json>" aus, nie Notizen- oder Zwischenablage-Inhalte.
const {app,BrowserWindow,Menu,session,clipboard,ClipboardItem,shell,dialog}=require('electron');
const path=require('path'); const fs=require('fs'); const net=require('net'); const dgram=require('dgram');
require('./main.js');
const opened=[]; shell.openExternal=async u=>{ opened.push(u); };   // nie wirklich den Browser öffnen, nur mitschreiben
// Speichern-Dialog nie wirklich öffnen: Aufrufe mitschreiben, Antwort aus dlgNext (sonst „abgebrochen“) — Schritt export (v1.12)
// dlgNext darf eine Funktion sein (liefert ein Promise): so bleibt der „Dialog“ offen, bis der Test ihn schließt (Sperre währenddessen, run-10 b-1)
let dlgNext=null; const dlgCalls=[]; dialog.showSaveDialog=async(_w,o)=>{ dlgCalls.push(o); const n=dlgNext; dlgNext=null; return typeof n==='function'?await n(o):(n||{canceled:true}); };

const STEP=process.env.AP_STEP, PP=process.env.AP_PP||'';
const KDE_HINT='electron application/osclipboard;format="x-kde-passwordManagerHint"';
const R=(name,ok,info)=>console.log('R '+JSON.stringify({name,ok:!!ok,info:info===undefined?null:info}));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let win=null;
const js=code=>win.webContents.executeJavaScript(code,true);
async function until(code,ms=40000){ const t0=Date.now(); while(Date.now()-t0<ms){ try{ if(await js(code)) return true; }catch(_){} await sleep(100); } return false; }
const visible=id=>`(()=>{const n=document.getElementById(${JSON.stringify(id)});return !!n&&!n.classList.contains('hidden');})()`;
const fill=(id,v)=>js(`(()=>{const n=document.getElementById(${JSON.stringify(id)});n.value=${JSON.stringify(v)};n.dispatchEvent(new Event('input',{bubbles:true}));})()`);
const click=sel=>js(`document.querySelector(${JSON.stringify(sel)}).click()`);
// Wiederherstellen und WARTEN, bis das Fenster den Fokus wieder hat (KDE gibt ihn nach restore() erst verzögert, teils mit blur/focus-Pendeln):
// ein spätes blur leerte sonst die gerade getippte Test-PIN (Gate-Hygiene) — Flake 25.09.2026, nur in der echten Hülle.
async function restoreFocused(){ win.restore(); for(let i=0;i<30&&!win.isFocused();i++) await sleep(100); if(!win.isFocused()){ win.focus(); for(let i=0;i<30&&!win.isFocused();i++) await sleep(100); } await sleep(300); return win.isFocused()&&!win.isMinimized(); }   // Rückgabe als info (Release-Audit v1.8 C-8)
const prim=()=>clipboard.selection.readText();
// KDE gibt einem frischen Testfenster den Fokus teils nur kurz und dann dem vorher aktiven Fenster zurück — vor fokusabhängigen Schritten nachholen
async function ensureFocus(){ if(!win.isFocused()){ win.focus(); for(let i=0;i<30&&!win.isFocused();i++) await sleep(100); await sleep(200); } return win.isFocused(); }
const DATA=path.join(process.env.XDG_DATA_HOME,'alien-notes'), VAULT=path.join(DATA,'notes.ainv');

async function fresh(){
  R('lädt nur app://aliennotes/index.html', win.webContents.getURL()==='app://aliennotes/index.html', win.webContents.getURL());
  R('kein Node im Renderer', await js(`typeof require==='undefined'&&typeof process==='undefined'&&typeof module==='undefined'`));
  const keys=await js(`Object.keys(window.AlienDesktop).sort().join(',')`);
  R('Brücke hat genau clip, onBackground, onLock, saveBackup, saveText, store', keys==='clip,onBackground,onLock,saveBackup,saveText,store', keys);
  R('fetch nach außen scheitert', await js(`fetch('https://example.org/').then(()=>false,()=>true)`));
  R('window.open verweigert', await js(`window.open('https://example.org/')===null`));
  await js(`location.href='https://example.org/'`).catch(()=>{}); await sleep(600);
  R('Navigation verweigert', win.webContents.getURL()==='app://aliennotes/index.html', win.webContents.getURL());
  // Links: nur die feste Liste (Spendenseite DE/EN) geht an den System-Browser, alles andere verpufft (v1.6, Vorlage BTC Steuertool)
  // openOutside lässt höchstens einen Link je Sekunde durch → vor jedem erwarteten Öffnen 1,1 s Abstand
  const tryOpen=async(u,how)=>{ await sleep(1100); opened.length=0;
    if(how==='open') await js(`window.open(${JSON.stringify(u)})`); else await js(`location.href=${JSON.stringify(u)}`).catch(()=>{});
    await sleep(300); return opened.slice(); };
  const onApp=()=>win.webContents.getURL()==='app://aliennotes/index.html';
  for(const u of ['https://alien-investor.org/spenden.html','https://alien-investor.org/en/spenden.html'])
    { const o=await tryOpen(u,'open'); R('Link extern geöffnet: '+u, o.length===1&&o[0]===u, o); }
  { const o=await tryOpen('https://alien-investor.org/en/spenden.html','nav');
    R('Link per Navigation extern, Seite bleibt', o.length===1&&o[0]==='https://alien-investor.org/en/spenden.html'&&onApp(), o); }
  { await sleep(1100); R('window.open auf Listen-Link liefert trotzdem kein Fenster (deny)', await js(`window.open('https://alien-investor.org/spenden.html')===null`)&&BrowserWindow.getAllWindows().length===1, BrowserWindow.getAllWindows().length); }
  { const o=await tryOpen('HTTPS://ALIEN-INVESTOR.ORG:443/spenden.html','open');
    R('nicht-kanonische Schreibweise geht als kanonischer href hinaus', o.length===1&&o[0]==='https://alien-investor.org/spenden.html', o); }
  for(const [l,want] of [['de','https://alien-investor.org/spenden.html'],['en','https://alien-investor.org/en/spenden.html']]){
    await sleep(1100); opened.length=0; await js(`setLang(${JSON.stringify(l)}); document.getElementById('donate-link').click()`); await sleep(300);
    R('Spenden-Blitz extern geöffnet ('+l+')', opened.length===1&&opened[0]===want&&onApp(), opened.slice()); }
  await js(`setLang('de')`);
  { await sleep(1100); opened.length=0; await js(`for(let i=0;i<20;i++) window.open('https://alien-investor.org/spenden.html')`); await sleep(400);
    R('Fensterflut gedrosselt (20 × window.open → 1)', opened.length===1&&BrowserWindow.getAllWindows().length===1, {n:opened.length,win:BrowserWindow.getAllWindows().length}); }
  for(const u of ['https://example.org/','https://alien-investor.org/anderes.html','https://alien-investor.org/spenden.html/../x','http://alien-investor.org/spenden.html','https://alien-investor.org.evil.com/spenden.html','file:///etc/passwd','javascript:alert(1)',
      'https://alien-investor.org/spenden.html?ref=x','https://alien-investor.org/spenden.html#x','https://user:pw@alien-investor.org/spenden.html','https://alien-investor.org:8443/spenden.html','https://www.alien-investor.org/spenden.html','https://alien-investor.org/spenden.html/',
      'https://evilalien-investor.org/spenden.html','https://alien-investor.org/spenden.htmlx','https://evil.example/alien-investor.org/spenden.html','https://evil.example/?u=https://alien-investor.org/spenden.html'])   // Suffix-/Teilstring-Vergleich (Alien Pass Release-Audit v1.18 C M4)
    for(const how of (u.startsWith('javascript:')?['open']:['open','nav']))   // javascript: per location.href liefe IM Renderer (alert blockiert), ist keine Navigation
      { const o=await tryOpen(u,how); R('Link verweigert ('+how+'): '+u, o.length===0&&onApp(), {o,url:win.webContents.getURL()}); }
  // Handler direkt, ohne Chromium dazwischen (das kanonisiert URLs schon vorher; did-start-navigation taugt nicht als Zähler, es feuert in Electron 44 auch für abgebrochene Navigationen): preventDefault, deny und der geprüfte href (Alien Pass Release-Audit v1.18 C M1–M3)
  { const h={}; let woh=null; const fake={on:(n,f)=>{ h[n]=f; },setWindowOpenHandler:f=>{ woh=f; },setWebRTCIPHandlingPolicy:()=>{}};
    try{ app.emit('web-contents-created',{},fake); }catch(e){ R('Handler direkt: Ausnahme',false,String(e)); }
    await sleep(1100); opened.length=0; let pd=0;
    if(h['will-navigate']) h['will-navigate']({preventDefault:()=>pd++},' HTTPS://ALIEN-INVESTOR.ORG:443/en/../spenden.html\t');
    R('will-navigate (direkt): preventDefault + kanonischer href', pd===1&&opened.length===1&&opened[0]==='https://alien-investor.org/spenden.html', {pd,opened:opened.slice()});
    await sleep(1100); opened.length=0; pd=0;
    if(h['will-navigate']) h['will-navigate']({preventDefault:()=>pd++},'https://example.org/');
    R('will-navigate (direkt): fremde Adresse → preventDefault, nichts geöffnet', pd===1&&opened.length===0, {pd,opened:opened.slice()});
    await sleep(1100); opened.length=0; const r=woh?woh({url:'https://alien-investor.org/en/spenden.html'}):null;
    R('setWindowOpenHandler (direkt): deny auch für Listen-Links', !!r&&r.action==='deny'&&opened.length===1, {r,opened:opened.slice()});
    await sleep(1100); opened.length=0; let n=0; for(let i=0;i<3;i++){ if(woh) woh({url:'https://alien-investor.org/spenden.html'}); await sleep(400); n=opened.length; }
    R('Bremse: drei Links im Abstand von 400 ms → 1', n===1, n);
    // Zurückgestellte Systemuhr legt den Link nicht still (monotone Uhr, Alien Pass Release-Audit v1.18 A-2; Release-Audit v1.7 A-1): main.js läuft im selben Realm
    const dn=Date.now; Date.now=()=>dn()-3600e3; await sleep(1100); opened.length=0; if(woh) woh({url:'https://alien-investor.org/spenden.html'}); Date.now=dn;
    R('Bremse übersteht eine zurückgestellte Uhr (1 h)', opened.length===1, opened.slice()); }
  const ses=session.defaultSession;
  const st=async u=>{ try{ return (await ses.fetch(u)).status; }catch(e){ return 'FEHLER'; } };
  R('Protokoll liefert index.html', await st('app://aliennotes/index.html')===200);
  for(const u of ['app://aliennotes/%2e%2e/main.js','app://aliennotes/..%2fpackage.json','app://aliennotes/vendor/../../main.js','app://anders/index.html','app://aliennotes/app.js.map'])
    { const c=await st(u); R('Protokoll verweigert '+u, c===404||c==='FEHLER', c); }
  R('Hauptprozess erreicht kein Netz (webRequest)', await st('https://example.org/')==='FEHLER');
  R('kein Anwendungsmenü', Menu.getApplicationMenu()===null);
  R('Fenster-Icon gesetzt (Taskleiste, Alt+Tab)', fs.existsSync(path.join(__dirname,'icon.png'))&&fs.readFileSync(path.join(__dirname,'main.js'),'utf8').includes("icon:ICON"));
  R('.desktop StartupWMClass = package.json name', (()=>{ try{ const d=fs.readFileSync(path.join(__dirname,'..','..','flatpak','org.alieninvestor.notes.desktop'),'utf8'); return /^StartupWMClass=alien-notes$/m.test(d); }catch(_){ return 'n/a'; } })());

  { const u=dgram.createSocket('udp4'); let udp=0; u.on('message',()=>udp++); await new Promise(r=>u.bind(0,'127.0.0.1',r));
    let tcp=0; const t=net.createServer(c=>{ tcp++; c.destroy(); }); await new Promise(r=>t.listen(0,'127.0.0.1',r));
    const up=u.address().port, tp=t.address().port;
    const cand=await js(`(async()=>{ let n=0; try{ const pc=new RTCPeerConnection({iceServers:[{urls:'stun:127.0.0.1:${up}'},{urls:'turn:127.0.0.1:${tp}?transport=tcp',username:'u',credential:'p'}]});
      pc.onicecandidate=e=>{ if(e.candidate) n++; }; pc.createDataChannel('x'); await pc.setLocalDescription(await pc.createOffer()); await new Promise(r=>setTimeout(r,4000)); pc.close(); }catch(e){ return 'ERR '+e.message; } return n; })()`);
    R('WebRTC: kein UDP nach außen', udp===0, {udp,cand}); R('WebRTC: kein TCP/TURN nach außen', tcp===0, {tcp,cand});
    u.close(); t.close(); }
  const wp=win.webContents.getLastWebPreferences();
  R('Sandbox, Kontext-Isolation, kein Node', wp.sandbox===true&&wp.contextIsolation===true&&wp.nodeIntegration===false, {sandbox:wp.sandbox,contextIsolation:wp.contextIsolation,nodeIntegration:wp.nodeIntegration});
  win.webContents.openDevTools(); await sleep(400);
  R('DevTools lassen sich nicht öffnen', !win.webContents.isDevToolsOpened());
  R('Rechtschreibprüfung aus (lädt sonst aus dem Netz)', ses.isSpellCheckerEnabled()===false);
  R('keine Drosselung im Hintergrund (Sperr-/Lösch-Timer)', win.webContents.getBackgroundThrottling()===false);

  const w2=new BrowserWindow({show:false,webPreferences:{preload:path.join(__dirname,'preload.js'),sandbox:true,contextIsolation:true}});
  await w2.loadURL('data:text/html,<p>fremd</p>');
  const foreign=await w2.webContents.executeJavaScript(`(async()=>{const r=[typeof AlienDesktop==='object'&&typeof AlienDesktop.saveText==='object'?'bridge':'NO-BRIDGE'];
    try{AlienDesktop.store.read();r.push('read-OK')}catch(e){r.push('read-DENIED')}
    try{AlienDesktop.store.write('x');r.push('write-OK')}catch(e){r.push('write-DENIED')}
    try{await AlienDesktop.clip.write({text:'x'});r.push('clip-OK')}catch(e){r.push('clip-DENIED')}
    try{await AlienDesktop.clip.selected('x');r.push('sel-OK')}catch(e){r.push('sel-DENIED')}
    try{await AlienDesktop.saveBackup('a.notes','x');r.push('save-OK')}catch(e){r.push('save-DENIED')}
    try{await AlienDesktop.saveText.pick('a.md');r.push('pick-OK')}catch(e){r.push(/denied/.test(e.message)?'pick-DENIED':'pick-'+e.message)}
    try{await AlienDesktop.saveText.write('x','x');r.push('twrite-OK')}catch(e){r.push(/denied/.test(e.message)?'twrite-DENIED':'twrite-'+e.message)}
    return r.join(',');})()`,true);
  R('fremder Frame: Brücke vorhanden, alle Aufrufe abgewiesen', foreign==='bridge,read-DENIED,write-DENIED,clip-DENIED,sel-DENIED,save-DENIED,pick-DENIED,twrite-DENIED', foreign);
  w2.destroy();

  const M1='an-harness-'+process.pid+'-a', M2='an-harness-'+process.pid+'-b';
  await js(`AlienDesktop.clip.write({text:${JSON.stringify(M1)}})`);
  R('Kopie trägt den KDE-Hinweis', await clipboard.has(KDE_HINT)&&(await clipboard.readText())===M1);
  await sleep(800); const kopieInPrim=(await prim())===M1;   // X11/KDE: Klipper spiegelt die Kopie in PRIMARY (Messung, je nach Klipper-Einstellung)
  await clipboard.selection.writeText(M1);   // Spiegelung deterministisch nachstellen — prüft den PRIMARY-Zweig auch ohne Klipper (Querfund Tresor v3.7 M-1)
  const vorM1=(await prim())===M1;
  await js(`AlienDesktop.clip.clear()`);
  R('eigene Kopie gelöscht', (await clipboard.readText())!==M1);
  R('eigene Kopie auch aus PRIMARY gelöscht (v1.8, Klipper spiegelt hier: '+kopieInPrim+')', vorM1&&(await prim())==='', {vorM1,kopieInPrim});
  await js(`AlienDesktop.clip.write({text:${JSON.stringify(M1)}})`);
  await clipboard.write([new ClipboardItem({'text/plain':new Blob([M2],{type:'text/plain'}),[KDE_HINT]:new Blob(['secret'])})]);
  await js(`AlienDesktop.clip.clear()`);
  R('fremde Kopie bleibt stehen', (await clipboard.readText())===M2);
  await clipboard.clear();

  const M3='an-harness-'+process.pid+'-sel', M4='an-harness-'+process.pid+'-fremd';
  await clipboard.selection.writeText(M3); await js(`AlienDesktop.clip.selected(${JSON.stringify(M3)})`); await js(`AlienDesktop.clip.clear()`);
  R('eigene Markierung aus der Auswahl gelöscht', (await clipboard.selection.readText())!==M3);
  await js(`AlienDesktop.clip.selected(${JSON.stringify(M3)})`); await clipboard.selection.writeText(M4); await js(`AlienDesktop.clip.clear()`);
  R('fremde Markierung bleibt stehen', (await clipboard.selection.readText())===M4);
  await clipboard.selection.clear();
  // a2-1 (v1.11, wie Alien Pass v1.21, Pass-Audit run-11 a-2): die eigene Kopie ist ROH gehasht — eine Kopie mit NBSP/U+FFFC muss weiter aus CLIPBOARD und dem
  // Klipper-Spiegel in PRIMARY verschwinden (Mutant „nur sha(nsel(cur))“ ließ sie stehen). Eine Meldung nur aus U+FFFC merkt nichts (Frühausstieg): fremde Auswahl aus U+FFFC bleibt.
  { const FC=String.fromCharCode(0xfffc), NBS=String.fromCharCode(0xa0), K='an-harness-'+process.pid+NBS+'kopie'+FC+'x';
    await js(`AlienDesktop.clip.write({text:${JSON.stringify(K)}})`); await clipboard.selection.writeText(K);
    const vor=(await clipboard.readText())===K&&(await prim())===K;
    await js(`AlienDesktop.clip.clear()`);
    R('a2-1: eigene Kopie mit NBSP/U+FFFC aus CLIPBOARD und PRIMARY gelöscht (Roh-Vergleich)', vor&&(await clipboard.readText())!==K&&(await prim())==='', {vor});
    await clipboard.clear(); await clipboard.selection.clear();
    await js(`AlienDesktop.clip.selected(${JSON.stringify(FC)})`); await clipboard.selection.writeText(FC+FC); await js(`AlienDesktop.clip.clear()`);
    R('a2-1: Meldung nur aus U+FFFC merkt nichts, fremde Auswahl aus U+FFFC bleibt stehen (Frühausstieg)', (await prim())===FC+FC);
    await clipboard.selection.clear(); }
  // Ab hier aus Alien Pass v1.19 (Release-Audit run-10), v1.8
  // Hash-Ring (R2-N2): eine spätere falsche Meldung (Wert eines anderen Feldes, das nicht in PRIMARY liegt) verdrängt die richtige nicht mehr
  { const P='an-harness-'+process.pid+'-ring-p';
    await clipboard.selection.writeText(P); await js(`AlienDesktop.clip.selected(${JSON.stringify(P)})`);
    for(let i=0;i<7;i++) await js(`AlienDesktop.clip.selected(${JSON.stringify('anderes-feld-'+i)})`);
    await js(`AlienDesktop.clip.clear()`);
    R('Hash-Ring: Markierung nach 7 fremden Meldungen trotzdem aus PRIMARY gelöscht', (await prim())==='', {prim:(await prim()).length});
    await clipboard.selection.writeText(P); await js(`AlienDesktop.clip.selected(${JSON.stringify(P)})`);
    for(let i=0;i<8;i++) await js(`AlienDesktop.clip.selected('')`);   // acht leere: würden sie gehasht, wäre P verdrängt (Release-Audit v1.8 C-6)
    await js(`AlienDesktop.clip.clear()`);
    R('Hash-Ring: leere Meldungen verdrängen nichts (8 ×)', (await prim())==='', {prim:(await prim()).length});
    await clipboard.selection.writeText(P); await js(`AlienDesktop.clip.selected(${JSON.stringify(P)})`);
    for(let i=0;i<7;i++) await js(`AlienDesktop.clip.selected(${JSON.stringify('anderes-feld-'+i)})`);
    await js(`AlienDesktop.clip.selected(${JSON.stringify(P)})`); await js(`AlienDesktop.clip.selected('anderes-feld-x')`);   // P erneut gemeldet → nach hinten, die 9. Meldung verdrängt nicht P
    await js(`AlienDesktop.clip.clear()`);
    R('Hash-Ring: erneut gemeldete Markierung rückt nach hinten (P, 7 fremde, P, 1 fremde → P gelöscht)', (await prim())==='', {prim:(await prim()).length});
    await clipboard.selection.writeText(P); await js(`AlienDesktop.clip.selected(${JSON.stringify(P)})`);
    for(let i=0;i<8;i++) await js(`AlienDesktop.clip.selected(${JSON.stringify('anderes-feld-'+i)})`);
    await js(`AlienDesktop.clip.clear()`);
    R('Hash-Ring: Grenze 8 — nach 8 fremden Meldungen ist die erste verdrängt (bleibt stehen)', (await prim())===P, {prim:(await prim()).length});
    await clipboard.clear(); await clipboard.selection.clear(); }
  // Spiegelung Markierung → CLIPBOARD: am 04.10.2026 einmal beobachtet (CLIPBOARD vorher geleert), in den Wiederholungen und in Pass nicht — darum hier
  // nur protokolliert; hart geprüft wird die Abwehr in clearOwned (CLIPBOARD auch gegen den Ring, Pass A-4)
  { const P='an-harness-'+process.pid+'-rueck';
    await clipboard.clear(); await clipboard.selection.writeText(P); await js(`AlienDesktop.clip.selected(${JSON.stringify(P)})`); await sleep(800);
    const gespiegelt=(await clipboard.readText())===P;
    R('Messung: Markierung von Klipper nach CLIPBOARD gespiegelt: '+gespiegelt, true, {gespiegelt});
    await clipboard.writeText(P); await js(`AlienDesktop.clip.clear()`);
    R('Abwehr: steht die Markierung in CLIPBOARD, wird sie dort mitgelöscht', (await clipboard.readText())!==P&&(await prim())==='');
    await clipboard.clear(); await clipboard.selection.clear(); }
  // Hängender Besitzer (Pass A-1/R2-1): das Lesen von CLIPBOARD hängt FÜR IMMER — PRIMARY wird trotzdem gelöscht, die Kette läuft weiter
  { const P='an-harness-'+process.pid+'-haengt-p', N='an-harness-'+process.pid+'-nach-haenger', orig=clipboard.readText;
    clipboard.readText=function(){ return new Promise(()=>{}); };
    try{ await clipboard.selection.writeText(P); await js(`AlienDesktop.clip.selected(${JSON.stringify(P)})`);
      const t0=Date.now(); const r1=await js(`Promise.race([AlienDesktop.clip.clear().then(()=>'ok',()=>'abgelehnt'),new Promise(r=>setTimeout(()=>r('haengt'),6000))])`); const ms=Date.now()-t0;
      R('CLIPBOARD-Lesen hängt dauerhaft: PRIMARY trotzdem gelöscht, Löschen kehrt nach ~2 s zurück', r1==='ok'&&ms>=1800&&ms<4500&&(await prim())==='', {r1,ms,prim:(await prim()).length}); }
    finally{ clipboard.readText=orig; }
    // … und danach: einmaliger Hänger bei einer Kopie — die Hülle fasst selbst nach (kein weiteres clear der App), dann löscht auch das nächste Löschen
    let einmal=true; clipboard.readText=function(...a){ if(einmal){ einmal=false; return new Promise(()=>{}); } return orig.apply(this,a); };
    try{ const M='an-harness-'+process.pid+'-nachfassen';
      await js(`AlienDesktop.clip.write({text:${JSON.stringify(M)}})`); const drin=(await orig.call(clipboard))===M;   // Vorbedingung: Kopie steht
      const t0=Date.now(); await js(`AlienDesktop.clip.clear().catch(()=>'abgelehnt')`); const ms=Date.now()-t0;   // Vorbedingung: das Lesen hing wirklich (~2 s)
      let weg=false; for(let i=0;i<40&&!weg;i++){ await sleep(100); weg=(await orig.call(clipboard))!==M; }
      R('einmaliger Hänger: die Hülle fasst nach und löscht die Kopie ohne neues clear der App', drin&&ms>=1800&&weg, {drin,ms,weg}); }
    finally{ clipboard.readText=orig; }
    await js(`AlienDesktop.clip.write({text:${JSON.stringify(N)}})`); await js(`AlienDesktop.clip.clear().catch(()=>'abgelehnt')`);
    R('nach dem Hänger: Kette läuft, das nächste Löschen löscht', (await clipboard.readText())!==N);
    await clipboard.clear(); await clipboard.selection.clear(); }
  // Spätes Schreiben (Pass R2-2): clipboard.write braucht 2,5 s — die App bekommt eine Ablehnung (setzt keine Frist), die doch noch gelandete Kopie wird gelöscht
  { const M='an-harness-'+process.pid+'-spaet', ow=clipboard.write;
    // Klipper spiegelt erst NACH dem Landen — hier 300 ms danach nachgestellt (Pass N-2)
    clipboard.write=async function(...a){ await sleep(2500); const r=await ow.apply(this,a); setTimeout(()=>{ clipboard.selection.writeText(M); },300); return r; };
    let r='?'; try{ r=await js(`AlienDesktop.clip.write({text:${JSON.stringify(M)}}).then(()=>'ok',()=>'abgelehnt')`); }
    finally{ clipboard.write=ow; }
    await sleep(4000);
    R('spätes Schreiben: App bekommt Ablehnung, die gelandete Kopie ist danach aus CLIPBOARD und PRIMARY weg', r==='abgelehnt'&&(await clipboard.readText())!==M&&(await prim())==='', {r,clip:(await clipboard.readText())===M,prim:(await prim()).length});
    await clipboard.clear(); await clipboard.selection.clear(); }
  // Kappung der offenen Hashes wirft die ÄLTESTEN (Pass N-1): zwei Zyklen mit hängendem PRIMARY-Lesen (je Kopie + 8 Markierungen = 18 Hashes),
  // danach erholt sich der Besitzer — die NEUESTE Kopie muss trotzdem aus PRIMARY verschwinden
  { let vorP2=false; const tK=Date.now(), sr=clipboard.selection.readText, P2='zyklus4-markierung-7';   // die zuletzt gemeldete Markierung — unter X11 liegt immer die letzte in PRIMARY; wirft die Kappung die NEUESTEN, fehlt genau sie
    clipboard.selection.readText=function(){ return new Promise(()=>{}); };
    // 4 × (Kopie + 8 Markierungen) = 36 > 32: die Kappung greift wirklich (Release-Audit v1.8 C-1)
    try{ for(const z of ['zyklus1','zyklus2','zyklus3','zyklus4']){ await js(`AlienDesktop.clip.write({text:${JSON.stringify('an-harness-'+process.pid+'-'+z)}})`);
        for(let i=0;i<8;i++) await js(`AlienDesktop.clip.selected(${JSON.stringify(z+'-markierung-'+i)})`);
        await js(`AlienDesktop.clip.clear().catch(()=>0)`); }
      await clipboard.selection.writeText(P2); vorP2=(await sr.call(clipboard.selection))===P2; }   // liegt schon WÄHREND der Hängephase in PRIMARY (sonst gab ein
    finally{ clipboard.selection.readText=sr; }    // Nachfassen zwischen Erholung und Spiegel die Hashes korrekt frei, und der Test prüfte nichts — 04.10.2026 gemessen)
    let weg=false; for(let i=0;i<50&&!weg;i++){ await sleep(100); weg=(await prim())===''; }
    // Hat die lange Hängephase das Nachfassen schon in den 30-s-Takt gebracht (N-3, gewollt), löscht das nächste Löschen der App (Frist/Sperre) — auch das
    // findet die neueste Kopie nur, wenn die Kappung die ÄLTESTEN geworfen hat
    const perNachfassen=weg; if(!weg){ await js(`AlienDesktop.clip.clear()`); await sleep(200); weg=(await prim())===''; }
    R('Kappung der offenen Hashes (36 > 32) wirft die ältesten: neueste Markierung nach Erholung aus PRIMARY', vorP2&&weg, {vorP2,ms:Date.now()-tK,perNachfassen});
    await clipboard.clear(); await clipboard.selection.clear(); }
  // Abgelehntes Lesen zählt wie Hängen (Pass N-5): einmal lehnt readText ab — die Hülle fasst nach, die Kopie verschwindet ohne neues clear der App
  { const M='an-harness-'+process.pid+'-abgelehnt', orig=clipboard.readText; let einmal=true;
    clipboard.readText=function(...a){ if(einmal){ einmal=false; return Promise.reject(new Error('X11')); } return orig.apply(this,a); };
    try{ await js(`AlienDesktop.clip.write({text:${JSON.stringify(M)}})`); await js(`AlienDesktop.clip.clear().catch(()=>0)`);
      let weg=false; for(let i=0;i<40&&!weg;i++){ await sleep(100); weg=(await orig.call(clipboard))!==M; }
      R('abgelehntes Lesen: die Hülle fasst nach und löscht die Kopie', !einmal&&weg, {weg}); }
    finally{ clipboard.readText=orig; }
    await clipboard.clear(); await clipboard.selection.clear(); }
  // CLIP_MAX 128 Ki (ganze Notiz): eine lange Kopie geht über die Brücke und wird gelöscht, eine über der Grenze wird abgewiesen
  { const L='an-harness-'+process.pid+'-langkopie-'+'z'.repeat(60000);
    const a=await js(`AlienDesktop.clip.write({text:${JSON.stringify(L)}}).then(()=>'ok',()=>'abgewiesen')`); const drin=(await clipboard.readText())===L;
    await js(`AlienDesktop.clip.clear()`);
    R('Kopie mit 60.000 Zeichen über die Brücke und wieder gelöscht', a==='ok'&&drin&&(await clipboard.readText())!==L, {a,drin});
    const genau=await js(`AlienDesktop.clip.write({text:'z'.repeat(128*1024)}).then(()=>'ok',()=>'abgewiesen')`); await js(`AlienDesktop.clip.clear()`);
    const big=await js(`AlienDesktop.clip.write({text:'z'.repeat(128*1024+1)}).then(()=>'ok',()=>'abgewiesen')`);
    R('CLIP_MAX genau 128 Ki angenommen, 128 Ki + 1 abgewiesen', genau==='ok'&&big==='abgewiesen', {genau,big});
    await clipboard.clear(); await clipboard.selection.clear(); }
  // Grenze nur für Markierungen (gehasht): Markierung über 20.000 wird angenommen und gelöscht, über SEL_MAX abgewiesen (v1.7 B-M1)
  { const L='an-harness-'+process.pid+'-lang-'+'y'.repeat(60000);
    await clipboard.selection.writeText(L); const a=await js(`AlienDesktop.clip.selected(${JSON.stringify(L)}).then(()=>'ok',()=>'abgewiesen')`); await js(`AlienDesktop.clip.clear()`);
    R('Markierung mit 60.000 Zeichen gemeldet und gelöscht', a==='ok'&&(await prim())==='', a);
    let big='bad'; try{ big=await js(`AlienDesktop.clip.selected('y'.repeat(16*1024*1024+1)).then(()=>'ok',()=>'abgewiesen')`); }catch(_){}
    R('Markierung über SEL_MAX (16 Mi) abgewiesen', big==='abgewiesen', big);
    await clipboard.clear(); await clipboard.selection.clear(); }
  // Wettlauf (Querfund Tresor v3.7 A-1/R2-1): Kopie während eines laufenden Löschens — ohne Kette nullte das Löschen nach seinen awaits den Hash der neuen Kopie
  { const M6='an-harness-'+process.pid+'-lauf', M7='an-harness-'+process.pid+'-mitten';
    await js(`AlienDesktop.clip.write({text:${JSON.stringify(M6)}})`); await sleep(300);
    await js(`(()=>{ AlienDesktop.clip.clear(); AlienDesktop.clip.write({text:${JSON.stringify(M7)}}); return true; })()`); await sleep(600);
    const drin=(await clipboard.readText())===M7;   // Vorbedingung: die neue Kopie steht (die Kette hat sie NACH dem Löschen geschrieben)
    await clipboard.selection.writeText(M7);   // Klipper-Spiegelung
    await js(`AlienDesktop.clip.clear()`); await sleep(200);
    R('Kopie während eines laufenden Löschens: beim nächsten Löschen aus CLIPBOARD und PRIMARY', drin&&(await clipboard.readText())!==M7&&(await prim())==='', {drin});
    await clipboard.clear(); await clipboard.selection.clear(); }
  // Variante nur mit Markierungen: alte Markierung A wird gerade gelöscht, die neue Meldung X kommt mitten hinein
  { const A='an-harness-'+process.pid+'-alt', X='an-harness-'+process.pid+'-neu';
    await clipboard.selection.writeText(A); await js(`AlienDesktop.clip.selected(${JSON.stringify(A)})`);
    await js(`(()=>{ AlienDesktop.clip.clear(); AlienDesktop.clip.selected(${JSON.stringify(X)}); return true; })()`); await sleep(400);
    await clipboard.selection.writeText(X);   // wie X11 beim Markieren
    const vorX=(await prim())===X;   // Vorbedingung: das erste Löschen ist durch und hat X nicht (zufällig) mitgenommen
    await js(`AlienDesktop.clip.clear()`); await sleep(200);
    R('Markierung während eines laufenden Löschens gemeldet: beim nächsten Löschen aus PRIMARY', vorX&&(await prim())==='', {vorX,prim:(await prim()).length});
    await clipboard.clear(); await clipboard.selection.clear(); }

  // Notizen anlegen über die Oberfläche → Datei statt Browser-Speicher
  R('ohne Datei: Einrichtung', await until(visible('screen-setup'),15000));
  await until(`/ms/.test(document.getElementById('setup-bench').textContent)`,30000);
  await fill('setup-pass1',PP); await fill('setup-pass2',PP); await click('#setup-btn');
  R('Notizen angelegt', await until(visible('screen-app')));
  await click('button[data-action="newEntry"]'); await sleep(200);
  await fill('f-title','Harness Notiz'); await fill('f-body','harness-geheim-5r7t'); await click('button[data-action="doneEditor"]');
  R('Notiz gespeichert', await until(`[...document.querySelectorAll('#entry-list .entry .t')].some(n=>n.textContent==='Harness Notiz')`,10000));
  R('Zweispaltig: Editor steckt in der Listen-Ansicht (html.desk)', await js(`document.documentElement.classList.contains('desk')&&document.getElementById('tab-add').parentElement.id==='tab-list'`));
  let stF=null, stD=null; try{ stF=fs.statSync(VAULT); stD=fs.statSync(DATA); }catch(_){}
  R('Notizen-Datei existiert', !!stF);
  R('Datei 600, Ordner 700', !!stF&&(stF.mode&0o777)===0o600&&(stD.mode&0o777)===0o700, stF&&{file:(stF.mode&0o777).toString(8),dir:(stD.mode&0o777).toString(8)});
  R('keine Temp-Reste', fs.readdirSync(DATA).every(n=>n==='notes.ainv'), fs.readdirSync(DATA));
  R('Datei ist AINV1 und enthält keinen Klartext', (()=>{ const s=fs.readFileSync(VAULT,'utf8'); let j=null; try{ j=JSON.parse(s); }catch(_){} return !!j&&j.magic==='AINV1'&&!s.includes('harness-geheim')&&!s.includes('Harness Notiz'); })());
  R('Notizen nicht im Browser-Speicher', await js(`localStorage.getItem('ai-notes-vault')===null`));

  // wie eine echte Maus-Markierung: der Fokus verlässt ein Eingabefeld (sonst liest selText dessen leere Auswahl und Chromium kopiert selbst — sporadisch, v1.6)
  await js(`(()=>{ if(document.activeElement&&document.activeElement.blur) document.activeElement.blur(); const n=[...document.querySelectorAll('#entry-list .entry .t')].find(x=>x.textContent==='Harness Notiz'); const r=document.createRange(); r.selectNodeContents(n); const g=getSelection(); g.removeAllRanges(); g.addRange(r); document.execCommand('copy'); g.removeAllRanges(); })()`);
  await sleep(400);
  R('Strg+C: Kopie mit KDE-Hinweis', await clipboard.has(KDE_HINT)&&(await clipboard.readText())==='Harness Notiz', {hint:await clipboard.has(KDE_HINT),len:(await clipboard.readText()).length,foc:win.isFocused(),dfoc:await js('document.hasFocus()'),ae:await js(`(document.activeElement&&(document.activeElement.tagName+'#'+document.activeElement.id))`),url:win.webContents.getURL()});
  await clipboard.clear();

  const M5='an-harness-'+process.pid+'-cut';
  await click('button[data-action="newEntry"]'); await sleep(300);
  await js(`(()=>{ const n=document.getElementById('f-body'); n.value='vor '+${JSON.stringify(M5)}; n.focus(); n.setSelectionRange(4,n.value.length); })()`);
  win.webContents.cut(); await sleep(500);
  R('Strg+X: Kopie mit KDE-Hinweis', await clipboard.has(KDE_HINT)&&(await clipboard.readText())===M5);
  R('Strg+X: Text aus dem Feld entfernt', await js(`document.getElementById('f-body').value==='vor '`));
  await js(`AlienDesktop.clip.clear()`); await sleep(200);
  R('Strg+X: Kopie wird wieder gelöscht', (await clipboard.readText())!==M5);
  await clipboard.clear(); await js(`document.getElementById('f-body').value=''; App.doneEditor()`).catch(()=>{}); await sleep(500);
}
async function restart(){
  R('Neustart: Sperrbildschirm statt Einrichtung', await until(visible('screen-lock'),15000)&&!(await js(visible('screen-setup'))));
  // Erst den Fensterfokus abwarten: KDE gibt ihn einem frischen Fenster verzögert, teils mit blur/focus-Pendeln — ein spätes blur leerte die gerade
  // eingesetzte Passphrase (Gate-Hygiene), Entsperren lief dann ins Leere und 30 Prüfungen fielen als Kaskade (04.10.2026, 2 von ~10 Läufen)
  for(let i=0;i<30&&!win.isFocused();i++) await sleep(100);
  if(!win.isFocused()){ win.focus(); for(let i=0;i<30&&!win.isFocused();i++) await sleep(100); }   // KDE verweigert Fokus, solange man in einem anderen Fenster arbeitet
  await sleep(400);
  R('Neustart: Testfenster hat den Fokus (sonst kippen Tab-/Auge-/PRIMARY-Prüfungen als Kaskade — Umgebung, nicht App: während verify-desktop nicht am Desktop arbeiten)', win.isFocused());
  // Gesperrt, Passphrase per Strg+A markiert, Fensterwechsel: das Feld wird geleert UND die Markierung aus PRIMARY gelöscht (Pass B-3, in der echten Hülle — Release-Audit v1.8 C-7)
  { const B='blur-pass-'+process.pid; await fill('lock-pass',B); await js(`document.getElementById('lock-pass').focus(); true`); await sleep(200);
    win.webContents.sendInputEvent({type:'keyDown',keyCode:'A',modifiers:['control']}); win.webContents.sendInputEvent({type:'keyUp',keyCode:'A',modifiers:['control']}); await sleep(400);
    const inP=(await prim())===B;
    win.webContents.send('bg','blur'); await sleep(600);
    R('gesperrt, Strg+A in der Passphrase, Fensterwechsel: Feld leer und PRIMARY geräumt (B-3)', inP&&(await js(`document.getElementById('lock-pass').value===''`))&&(await prim())==='', {inP,prim:(await prim()).length});
    await clipboard.selection.clear(); }
  const focVorPP=await ensureFocus(); await fill('lock-pass',PP);
  await clipboard.selection.writeText('vorher-'+process.pid);
  await js(`document.getElementById('lock-pass').focus(); true`); await sleep(200);
  if(!(await ensureFocus())||!(await js(`document.getElementById('lock-pass').value.length`))){ await ensureFocus(); await fill('lock-pass',PP); await js(`document.getElementById('lock-pass').focus(); true`); await sleep(200); }   // Fokus kurz verloren → blur leerte das Feld
  win.webContents.sendInputEvent({type:'keyDown',keyCode:'A',modifiers:['control']}); win.webContents.sendInputEvent({type:'keyUp',keyCode:'A',modifiers:['control']});
  await sleep(500);
  R('Sperrbildschirm: Strg+A im maskierten Feld legt die Passphrase in PRIMARY (Chromium) — darum muss die App sie melden', (await clipboard.selection.readText())===PP);
  let vorKlick={len:await js(`document.getElementById('lock-pass').value.length`),foc:win.isFocused(),focVorPP};
  if(!vorKlick.len){ await ensureFocus(); await fill('lock-pass',PP); vorKlick.nachgefuellt=true; }   // Umgebung (Fokus weg → blur leerte das Feld), nicht Gegenstand dieser Prüfung
  await click('#unlock-btn');
  R('entsperrt mit der Passphrase', await until(visible('screen-app')), vorKlick);
  R('Notiz aus der Datei da', await until(`[...document.querySelectorAll('#entry-list .entry .t')].some(n=>n.textContent==='Harness Notiz')`,10000));
  { const t0=Date.now(); let weg=false; while(Date.now()-t0<5000&&!(weg=(await prim())!==PP)) await sleep(100);   // unter Last kann das Löschen nach Argon2 dauern (Pass R2-5)
    R('Sperrbildschirm: markierte Passphrase nach dem Entsperren aus der Auswahl', weg, {ms:Date.now()-t0}); }
  await clipboard.selection.clear();
  // PIN in der echten Hülle: einrichten, Hintergrund-Sperre, per PIN öffnen — nichts davon auf der Platte
  await js(`App.tab('settings')`); await sleep(200);
  R('PIN-Karte in der Hülle sichtbar', await js(`(()=>{const n=document.getElementById('pin-card');return !!n&&getComputedStyle(n).display!=='none';})()`));
  await fill('pin-new','246810'); await fill('pin-rep','246810'); await fill('pin-pass',PP); await click('#pin-btn-on');
  R('PIN eingerichtet', await until(visible('pin-on'),40000));
  await js(`App.setBgLock('0')`); await sleep(600);
  const h0=fs.readFileSync(VAULT,'utf8');   // nach der Einstellung lesen: die Datei darf sich durch PIN-Einrichtung + Sperre nicht mehr ändern
  win.minimize(); R('Hintergrund-Sperre', await until(visible('screen-lock'),5000)); await restoreFocused(); await sleep(400);
  R('PIN-Block auf dem Sperrbildschirm', await js(visible('pin-box')));
  R('Notizen-Datei durch PIN-Einrichtung und Sperre unverändert (nichts auf der Platte)', fs.readFileSync(VAULT,'utf8')===h0&&fs.readdirSync(DATA).every(n=>n==='notes.ainv'));
  await fill('lock-pin','246810'); await click('#pin-btn');
  R('per PIN entsperrt', await until(visible('screen-app'),40000));
  await js(`App.setBgLock('1800')`); await sleep(400);
  // Auge beim Tippen (v1.6, aus Alien Pass v1.17): Chromium setzt beim type-Wechsel die Auswahl auf 0 — echte Tasten und echter Mausklick aufs Auge
  const key=c=>{ win.webContents.sendInputEvent({type:'char',keyCode:c}); };
  const press=k=>{ win.webContents.sendInputEvent({type:'keyDown',keyCode:k}); win.webContents.sendInputEvent({type:'keyUp',keyCode:k}); };
  const eye=async()=>{ const r=await js(`(()=>{const b=document.querySelector('[data-showpass="cp1"]').getBoundingClientRect();return {x:Math.round(b.left+b.width/2),y:Math.round(b.top+b.height/2)};})()`);
    win.webContents.sendInputEvent({type:'mouseDown',x:r.x,y:r.y,button:'left',clickCount:1}); win.webContents.sendInputEvent({type:'mouseUp',x:r.x,y:r.y,button:'left',clickCount:1}); await sleep(300); };
  const cur=()=>js(`(()=>{const f=document.getElementById('cp1');return {v:f.value,s:f.selectionStart,e:f.selectionEnd,t:f.type,foc:document.activeElement===f};})()`);
  await js(`App.tab('settings')`); await sleep(300); await ensureFocus();
  await js(`(()=>{const f=document.getElementById('cp1'); f.scrollIntoView({block:'center'}); f.value=''; f.focus(); return true;})()`); await sleep(200);
  for(const c of 'abcdef') key(c); await sleep(200);
  await eye(); key('X'); await sleep(200);
  { const c=await cur(); R('Auge beim Tippen: Cursor bleibt am Ende (aufdecken)', c.v==='abcdefX'&&c.s===7&&c.t==='text'&&c.foc, {s:c.s,t:c.t,foc:c.foc,len:c.v.length}); }
  press('Left'); press('Left'); await sleep(100); await eye(); key('Y'); await sleep(200);
  { const c=await cur(); R('Auge beim Tippen: Cursor mitten im Wort bleibt stehen (verdecken)', c.v==='abcdeYfX'&&c.s===6&&c.t==='password', {s:c.s,t:c.t,v_ok:c.v==='abcdeYfX'}); }
  // Markierte Passphrase + Auge auf → keine Klartext-Markierung, Cursor am Ende (Release-Audit v1.6 B-V1)
  await eye(); await sleep(100);   // wieder verdeckt? (nach dem zweiten Klick ist das Feld maskiert)
  if((await cur()).t!=='password') await eye();
  win.webContents.sendInputEvent({type:'keyDown',keyCode:'A',modifiers:['control']}); win.webContents.sendInputEvent({type:'keyUp',keyCode:'A',modifiers:['control']}); await sleep(200);
  await eye();
  { const c=await cur(); R('Auge auf bei markierter Passphrase: keine Klartext-Markierung, Cursor am Ende', c.t==='text'&&c.s===c.e&&c.e===c.v.length&&c.foc, {s:c.s,e:c.e,t:c.t,len:c.v.length}); }
  // Fokus-Markierung (v1.7, aus Alien Pass v1.18 B-1): Tab in die gefüllte, maskierte neue Passphrase markiert den ganzen Inhalt, Chromium legt ihn in PRIMARY
  // → muss gemeldet und beim Sperren gelöscht werden. Je Test ein eigener Wert (der Auge-Test oben hat 'abcdeYfX' per Strg+A schon gemeldet).
  // Tab-Reihenfolge: cp-cur, dessen Auge, cp1, dessen Auge — der Fokus startet auf dem Auge von cp-cur.
  const unlock=async()=>{ await ensureFocus(); await fill('lock-pass',PP); await click('#unlock-btn'); await until(visible('screen-app')); await js(`App.tab('settings')`); await sleep(300); };
  const prepTab=async V=>{ await ensureFocus(); if((await cur()).t!=='password') await eye();
    await js(`(()=>{ const p=document.getElementById('cp1'); p.value=${JSON.stringify(V)}; p.dispatchEvent(new Event('input',{bubbles:true})); const b=document.querySelector('[data-showpass="cp-cur"]'); b.scrollIntoView({block:'center'}); b.focus(); return true; })()`); await sleep(150); };
  const realClick=async sel=>{ const r=await js(`(()=>{const b=document.querySelector(${JSON.stringify(sel)}); b.scrollIntoView({block:'center'}); const q=b.getBoundingClientRect(); return {x:Math.round(q.left+q.width/2),y:Math.round(q.top+q.height/2)};})()`);
    win.webContents.sendInputEvent({type:'mouseDown',x:r.x,y:r.y,button:'left',clickCount:1}); win.webContents.sendInputEvent({type:'mouseUp',x:r.x,y:r.y,button:'left',clickCount:1}); await sleep(400); };
  { const V='tab-wert-'+process.pid; await prepTab(V);
    await clipboard.selection.writeText('vorher-tab-'+process.pid);
    press('Tab'); await sleep(500);
    const c=await cur(); R('Tab ins Passwortfeld: Feld maskiert und ganz markiert (Ausgangslage)', c.t==='password'&&c.foc&&c.s===0&&c.e===c.v.length&&c.v===V, {s:c.s,e:c.e,t:c.t,foc:c.foc});
    R('Tab ins Passwortfeld: Chromium legt den Wert in PRIMARY (Messung)', (await clipboard.selection.readText())===V);
    await js(`App.lockNow(); true`); await sleep(600);
    R('Tab ins Passwortfeld: nach dem Sperren nicht mehr in PRIMARY (gemeldet + gelöscht)', (await clipboard.selection.readText())==='');
    await clipboard.selection.clear(); }
  // Wie am Gerät (Alien Pass 03.10.2026): Tab ins Passwortfeld, (Fensterwechsel, zurück,) echte Klicks auf „Einstellungen“ und „Jetzt sperren“.
  // In Notes leert der Fensterwechsel die getippte Passphrase (Gate-Hygiene) — dann gibt es keine Punkte mehr. Die Punkte-Falle (Klick auf einen Knopf, leere Range
  // am Feld, String() = Punkte überschreibt den Hash) zeigt sich hier OHNE Fensterwechsel (gemessen 03.10.2026: Range an div.pw-wrap, 13 Punkte).
  for(const sw of [true,false]){ await unlock(); const V='geraet-'+(sw?'w':'o')+'-'+process.pid; await prepTab(V);
    await clipboard.selection.writeText('vorher-geraet-'+process.pid);
    press('Tab'); await sleep(500);
    const inP=(await clipboard.selection.readText())===V;
    if(sw){ win.blur(); await sleep(400); win.focus(); await sleep(400); }
    await realClick('button.tab[data-tab="settings"]'); await realClick('button[data-action="lockNow"]'); await sleep(500);
    R('Wie am Gerät (Tab, '+(sw?'Fensterwechsel, ':'ohne Fensterwechsel, ')+'Klick Einstellungen + Jetzt sperren): Wert war in PRIMARY und ist danach weg', inP&&(await js(visible('screen-lock')))&&(await clipboard.selection.readText())==='', {inP,prim:(await clipboard.selection.readText()).length});
    await clipboard.selection.clear(); }
  // Markiertes Feld, Fokus per Mausklick woanders (Kästchen), dann Strg+C: Kopie über die Brücke mit KDE-Hinweis, nicht Chromium selbst (Pass-Audit Runde 4)
  { await fill('lock-pass',PP); await click('#unlock-btn'); await until(visible('screen-app'));
    await click('button[data-action="newEntry"]'); await sleep(400);
    const V='kopie-'+process.pid;
    await js(`(()=>{ const u=document.getElementById('f-title'); u.value=${JSON.stringify(V)}; u.focus(); u.select(); return true; })()`); await sleep(200);
    await realClick('#f-fav'); await sleep(100);
    const ae=await js(`document.activeElement&&document.activeElement.id`);
    await clipboard.clear(); win.webContents.copy(); await sleep(500);
    R('Feld markiert, Klick aufs Kästchen, Strg+C: Kopie über die Brücke (KDE-Hinweis, echter Wert)', ae==='f-fav'&&await clipboard.has(KDE_HINT)&&(await clipboard.readText())===V, {ae,hint:await clipboard.has(KDE_HINT),len:(await clipboard.readText()).length});
    await js(`AlienDesktop.clip.clear()`); await sleep(200); await clipboard.clear(); await clipboard.selection.clear();
    await js(`App.doneEditor()`).catch(()=>{}); await sleep(500);   // deterministisch: es bleibt immer genau die Notiz „kopie-PID“ (Release-Audit v1.7 A-3)
    await js(`App.lockNow(); true`); await sleep(600); }
  // Gehaltenes Tab (Pass-Audit Runde 2): keyDown wiederholt sich, der Fokus wandert über cp1 weiter auf dessen Auge, keyup kommt erst auf dem Knopf an
  { await unlock(); const V='halte-tab-'+process.pid; await prepTab(V);
    await clipboard.selection.writeText('vorher-halt-'+process.pid);
    win.webContents.sendInputEvent({type:'keyDown',keyCode:'Tab'}); await sleep(120); win.webContents.sendInputEvent({type:'keyDown',keyCode:'Tab'}); await sleep(120);
    const ae=await js(`(document.activeElement&&(document.activeElement.className||document.activeElement.id))`);
    win.webContents.sendInputEvent({type:'keyUp',keyCode:'Tab'}); await sleep(400);
    R('Tab gehalten: Fokus über cp1 hinaus auf das Auge, Wert in PRIMARY (Messung)', /pw-eye/.test(ae)&&(await clipboard.selection.readText())===V, {ae});
    await js(`App.lockNow(); true`); await sleep(600);
    R('Tab gehalten: nach dem Sperren nicht mehr in PRIMARY', (await clipboard.selection.readText())==='');
    await clipboard.selection.clear(); }
  // Varianten ohne Pause (Pass-Audit Runde 3): zwei Tab-keyDowns direkt hintereinander bzw. Tab + sofort ein Zeichen, je vor dem Loslassen
  for(const [name,seq] of [['zwei Tabs ohne Pause',['Tab','Tab']],['Tab + sofort getippt',['Tab','char']]]){
    await unlock(); const V='schnell-'+seq.join('')+'-'+process.pid; await prepTab(V);
    await clipboard.selection.writeText('vorher-schnell-'+process.pid);
    for(const k of seq) if(k==='char') win.webContents.sendInputEvent({type:'char',keyCode:'x'}); else win.webContents.sendInputEvent({type:'keyDown',keyCode:'Tab'});
    win.webContents.sendInputEvent({type:'keyUp',keyCode:'Tab'}); await sleep(400);
    const inP=(await clipboard.selection.readText())===V;
    await js(`App.lockNow(); true`); await sleep(600);
    R('Schnell ('+name+'): Wert war in PRIMARY und ist nach dem Sperren weg', inP&&(await clipboard.selection.readText())==='', {inP});
    await clipboard.selection.clear(); }
  // Nur der Capture-keydown meldet (Release-Audit v1.7 A-2): Strg+A als keyDown OHNE keyUp (kein keyup-Melder, kein focusin, kein mouseup), dann eine echte Taste
  { await unlock(); const V='keydown-'+process.pid; if((await cur()).t!=='password') await eye();
    await js(`(()=>{ const p=document.getElementById('cp1'); p.value=${JSON.stringify(V)}; p.scrollIntoView({block:'center'}); p.focus(); p.setSelectionRange(p.value.length,p.value.length); return true; })()`); await sleep(200);
    await clipboard.selection.writeText('vorher-keydown-'+process.pid);
    win.webContents.sendInputEvent({type:'keyDown',keyCode:'A',modifiers:['control']}); await sleep(300);
    const inP=(await clipboard.selection.readText())===V;
    win.webContents.sendInputEvent({type:'keyDown',keyCode:'X'}); win.webContents.sendInputEvent({type:'char',keyCode:'x'}); win.webContents.sendInputEvent({type:'keyUp',keyCode:'X'}); await sleep(300);
    await js(`App.lockNow(); true`); await sleep(600);
    R('Strg+A ohne Loslassen, dann getippt: Capture-keydown meldet, nach dem Sperren nicht mehr in PRIMARY', inP&&(await clipboard.selection.readText())==='', {inP});
    await clipboard.selection.clear(); }
  // Markieren und SOFORT per Klick sperren (Release-Audit v1.7 B-N2): mouseup meldet, derselbe Klick sperrt — die Frist muss schon vor der IPC-Antwort stehen
  { await unlock(); const V='sofort-'+process.pid; if((await cur()).t!=='password') await eye();
    await js(`(()=>{ const p=document.getElementById('cp1'); p.value=${JSON.stringify(V)}; p.scrollIntoView({block:'center'}); p.focus(); p.setSelectionRange(p.value.length,p.value.length); return true; })()`); await sleep(200);
    await clipboard.selection.writeText('vorher-sofort-'+process.pid);
    win.webContents.sendInputEvent({type:'keyDown',keyCode:'A',modifiers:['control']}); await sleep(300);
    const inP=(await clipboard.selection.readText())===V;
    await realClick('button[data-action="lockNow"]'); await sleep(600);
    R('Markiert, dann sofort Klick auf „Jetzt sperren“: beim Sperren aus PRIMARY (nicht erst nach der Frist)', inP&&(await js(visible('screen-lock')))&&(await clipboard.selection.readText())==='', {inP,prim:(await clipboard.selection.readText()).length});
    await clipboard.selection.clear(); }
  // Lange Notiz über der alten Brücken-Grenze 20.000 (Release-Audit v1.7 B-M1): Markierung wird gemeldet und beim Sperren gelöscht, „Notiz kopieren“ geht über die Brücke
  { await unlock(); await click('button[data-action="newEntry"]'); await sleep(400);
    const L='lang-'+process.pid+'-'+'x'.repeat(60000);
    await js(`(()=>{ const n=document.getElementById('f-body'); n.value=${JSON.stringify(L)}; n.dispatchEvent(new Event('input',{bubbles:true})); n.focus(); n.setSelectionRange(0,0); return true; })()`); await sleep(200);
    await clipboard.selection.writeText('vorher-lang-'+process.pid);
    win.webContents.sendInputEvent({type:'keyDown',keyCode:'A',modifiers:['control']}); win.webContents.sendInputEvent({type:'keyUp',keyCode:'A',modifiers:['control']}); await sleep(500);
    const inP=(await clipboard.selection.readText())===L;
    await clipboard.clear(); await js(`App.copyCurrent(); true`); await sleep(600);
    R('Lange Notiz (60.000 Zeichen): „Notiz kopieren“ über die Brücke (KDE-Hinweis, ganzer Text)', await clipboard.has(KDE_HINT)&&(await clipboard.readText())===L, {hint:await clipboard.has(KDE_HINT),len:(await clipboard.readText()).length});
    await js(`App.lockNow(); true`); await sleep(1000);
    R('Lange Notiz markiert (Strg+A): Wert war in PRIMARY und ist nach dem Sperren weg', inP&&(await clipboard.selection.readText())==='', {inP,prim:(await clipboard.selection.readText()).length});
    R('Lange Notiz: Kopie nach dem Sperren gelöscht', (await clipboard.readText())==='');   // leer, nicht nur „anders“ (Release-Audit v1.7 R2-N3)
    await clipboard.clear(); await clipboard.selection.clear(); }
  // Lange, MEHRZEILIGE Notiz mit Umlauten (Release-Audit v1.8 A-3): spiegelt Klipper sie unverändert in PRIMARY (Hash passt), und ist sie nach dem Sperren dort weg?
  // Geprüft wird auf die Marke, nicht auf Gleichheit — ein verändert gespiegelter Text bliebe sonst unbemerkt liegen
  { await unlock(); await click('button[data-action="newEntry"]'); await sleep(400);
    const MK='langmehr-'+process.pid, L=Array.from({length:1500},(_,i)=>MK+' Zeile '+i+' Grüße äöü ß — „x“').join('\n');
    await js(`(()=>{ const n=document.getElementById('f-body'); n.value=${JSON.stringify(L)}; n.dispatchEvent(new Event('input',{bubbles:true})); return true; })()`); await sleep(300);
    await clipboard.clear(); await clipboard.selection.clear(); await js(`App.copyCurrent(); true`); await sleep(1200);
    const kop=await clipboard.readText(), gesp=await prim();
    R('Messung: lange mehrzeilige Kopie von Klipper in PRIMARY gespiegelt: '+(gesp===kop?'unverändert':(gesp.includes(MK)?'VERÄNDERT':'nein')), true, {kopLen:kop.length,primLen:gesp.length});
    await js(`App.lockNow(); true`); await until(visible('screen-lock'),5000); await sleep(1000);
    R('lange mehrzeilige Kopie: nach dem Sperren weder in CLIPBOARD noch in PRIMARY', kop.includes(MK)&&!(await clipboard.readText()).includes(MK)&&!(await prim()).includes(MK), {kop:kop.includes(MK),clip:(await clipboard.readText()).includes(MK),prim:(await prim()).includes(MK)});
    await clipboard.clear(); await clipboard.selection.clear(); }
  // Wie gemessen (R2-N2, 04.10.2026: 29 von 48 Klickpunkten): Feld mit alter interner Markierung, der eigentliche Wert per Strg+A markiert, dann echter Klick
  // LINKS neben das alte Feld — die leere Range zeigt auf dieses Feld, selText meldet dessen alten Wert; der Wert liegt weiter in PRIMARY und muss beim Sperren weg
  for(const [name,open,alt,ziel] of [['Editor: Titel alt, Notiztext markiert',`App.newEntry(); true`,'f-title','f-body'],['Einstellungen: aktuelle Passphrase alt, neue markiert',`App.tab('settings'); true`,'cp-cur','cp1']]){
    await unlock(); await js(open); await sleep(400); const V='ring-'+ziel+'-'+process.pid;
    await js(`(()=>{ const u=document.getElementById(${JSON.stringify(alt)}); u.value='ring-alt-'+${JSON.stringify(String(process.pid))}; u.scrollIntoView({block:'center'}); u.setSelectionRange(0,u.value.length);
      const z=document.getElementById(${JSON.stringify(ziel)}); z.value=${JSON.stringify(V)}; z.dispatchEvent(new Event('input',{bubbles:true})); z.focus(); return true; })()`); await sleep(200);
    await clipboard.selection.writeText('vorher-ring-'+process.pid);
    win.webContents.sendInputEvent({type:'keyDown',keyCode:'A',modifiers:['control']}); win.webContents.sendInputEvent({type:'keyUp',keyCode:'A',modifiers:['control']}); await sleep(300);
    const inP=(await prim())===V;
    const r=await js(`(()=>{ const q=document.getElementById(${JSON.stringify(alt)}).getBoundingClientRect(); return {x:Math.round(q.left-6),y:Math.round(q.top+q.height/2)}; })()`);
    win.webContents.sendInputEvent({type:'mouseDown',x:r.x,y:r.y,button:'left',clickCount:1}); win.webContents.sendInputEvent({type:'mouseUp',x:r.x,y:r.y,button:'left',clickCount:1}); await sleep(400);
    const still=(await prim())===V;
    // Vorbedingung (Release-Audit v1.8 C-3): der Klick hat die falsche Meldung wirklich ausgelöst — leere Range zeigt auf das alte, markierte Feld
    const falsch=r.x>=0&&await js(`(()=>{ const g=getSelection(); if(!g||!g.rangeCount) return false; const q=g.getRangeAt(0); if(!q.collapsed) return false;
      const n=q.startContainer&&q.startContainer.childNodes?q.startContainer.childNodes[q.startOffset]:null; return !!n&&n.id===${JSON.stringify(alt)}&&n.selectionStart!==n.selectionEnd; })()`);
    await js(`App.lockNow(); true`); await until(visible('screen-lock'),5000); await sleep(600);
    R('Klick links neben ein Feld mit alter Markierung (R2-N2, '+name+'): Wert war in PRIMARY und ist nach dem Sperren weg', inP&&still&&falsch&&(await prim())==='', {inP,still,falsch,prim:(await prim()).length});
    await clipboard.clear(); await clipboard.selection.clear(); }
  // Entsperrt, Passphrase-Wechsel: neue Passphrase per Strg+A markiert, Fensterwechsel → Feld leer UND PRIMARY geräumt (Release-Audit v1.8 B-1 in der echten Hülle, R2-A5)
  { await unlock(); const V='einst-blur-'+process.pid;
    await js(`(()=>{ const p=document.getElementById('cp1'); p.value=${JSON.stringify(V)}; p.dispatchEvent(new Event('input',{bubbles:true})); p.scrollIntoView({block:'center'}); p.focus(); return true; })()`); await sleep(200);
    win.webContents.sendInputEvent({type:'keyDown',keyCode:'A',modifiers:['control']}); win.webContents.sendInputEvent({type:'keyUp',keyCode:'A',modifiers:['control']}); await sleep(400);
    const inP=(await prim())===V;
    win.webContents.send('bg','blur'); await sleep(600);
    R('entsperrt, Strg+A in der neuen Passphrase, Fensterwechsel: Feld leer und PRIMARY geräumt (B-1)', inP&&(await js(`document.getElementById('cp1').value===''`))&&(await prim())==='', {inP,prim:(await prim()).length});
    await clipboard.selection.clear(); }
  // Sofort-Sperre als reines Hüllen-Ereignis 'verborgen' OHNE blur, markierter NOTIZTEXT (kein Gate-Feld): nur so trennt der Test R2-N1 (Sofort-Sperre schont nur
  // echte Kopien) von B-1/B-3 — beim echten Minimieren kommt auch blur, und das löscht ein Gate-Feld oder gesperrt ohnehin (Release-Audit v1.8 R2-A2)
  { await unlock(); await js(`App.setBgLock('0')`); await sleep(400); await click('button[data-action="newEntry"]'); await sleep(400); const V='sofort-notiz-'+process.pid;
    await js(`(()=>{ const n=document.getElementById('f-body'); n.value=${JSON.stringify(V)}; n.dispatchEvent(new Event('input',{bubbles:true})); n.focus(); return true; })()`); await sleep(200);
    win.webContents.sendInputEvent({type:'keyDown',keyCode:'A',modifiers:['control']}); win.webContents.sendInputEvent({type:'keyUp',keyCode:'A',modifiers:['control']}); await sleep(400);
    const inP=(await prim())===V;
    win.webContents.send('bg',true); const locked=await until(visible('screen-lock'),5000); await sleep(600); const pr=await prim(); win.webContents.send('bg',false); await sleep(300);
    R('Sofort-Sperre (Hüllen-Ereignis ohne Fensterwechsel), markierter Notiztext: sofort aus PRIMARY (R2-N1 trennscharf)', inP&&locked&&pr==='', {inP,locked,prim:pr.length});
    await js(`App.setBgLock('1800')`).catch(()=>{}); await clipboard.selection.clear(); }
  // Sofort-Sperre (bgLock=0) beim Minimieren lässt nur eine echte Kopie bis zur Frist stehen, keine bloße Markierung (Release-Audit v1.7 R2-N1; Ende-zu-Ende —
  // trennscharf für R2-N1 ist die Prüfung davor, hier löschen auch blur/B-1/B-3 mit)
  { await unlock(); await js(`App.setBgLock('0')`); await sleep(400); const V='sofortsperre-'+process.pid; await prepTab(V);
    await clipboard.selection.writeText('vorher-sofortsperre-'+process.pid);
    press('Tab'); await sleep(500);
    const inP=(await clipboard.selection.readText())===V;
    win.minimize(); const locked=await until(visible('screen-lock'),5000); await sleep(400); const primMin=await prim(); const fo=await restoreFocused(); await sleep(400);
    R('Sofort-Sperre beim Minimieren: per Tab markierte Passphrase sofort aus PRIMARY (noch minimiert geprüft)', inP&&locked&&primMin==='', {inP,locked,prim:primMin.length,fo});
    await clipboard.selection.clear();
    // Gegenprobe: eine echte Kopie bleibt bei der Sofort-Sperre bis zur Frist stehen (UI-INVARIANTEN „Sofort-Sperre lässt Kopiertes stehen“)
    await unlock(); await click('button[data-action="newEntry"]'); await sleep(400);
    const K='kopie-bleibt-'+process.pid; await js(`(()=>{ const n=document.getElementById('f-body'); n.value=${JSON.stringify(K)}; n.dispatchEvent(new Event('input',{bubbles:true})); return true; })()`); await sleep(200);
    await clipboard.clear(); await js(`App.copyCurrent(); true`); await sleep(500);
    const kop=(await clipboard.readText())===K;
    win.minimize(); const l2=await until(visible('screen-lock'),5000); await sleep(400); const cMin=await clipboard.readText(); const fo2=await restoreFocused(); await sleep(400);
    R('Sofort-Sperre: echte Kopie bleibt bis zur Frist stehen (Gegenprobe, noch minimiert geprüft)', kop&&l2&&cMin===K, {kop,l2,len:cMin.length,fo2});
    await unlock(); await js(`AlienDesktop.clip.clear(); App.setBgLock('1800')`); await sleep(400); await clipboard.clear(); await clipboard.selection.clear(); }
  await unlock();
  await js(`document.getElementById('cp1').value=''; App.tab('list')`).catch(()=>{}); await sleep(300);
}
// Beenden (Querfund Tresor v3.7 M-1 + Pass R2-1): before-quit läuft über die Kette und löscht die eigene Kopie auch aus PRIMARY (Klipper-Spiegelung).
// Variante 'quit': die Kopie ist beim Beenden noch UNTERWEGS (clipboard.write hängt 1 s) — v1.7 beendete dann sofort ohne Löschen (Hash noch frei);
// zweimal app.quit (Pass A-3). Variante 'quithang': zwei Schreibvorgänge hängen für immer VOR dem Löschen — Beenden spätestens nach ~2 s direkt (Pass R2-3).
// Variante 'quitslow' (Pass N-4): das PRIMARY-Lesen beim Beenden braucht 2,3 s — das Kettenglied läuft in seine Frist, der direkte Durchgang
// muss die Hashes des laufenden Glieds mitnehmen und löschen
async function quitSlow(){
  R('Beenden: Sperrbildschirm', await until(visible('screen-lock'),15000));
  const M='an-harness-'+process.pid+'-quitslow';
  await js(`AlienDesktop.clip.write({text:${JSON.stringify(M)}})`); await sleep(300); await clipboard.selection.writeText(M);
  const sr=clipboard.selection.readText; let einmal=true;
  clipboard.selection.readText=function(...a){ if(einmal){ einmal=false; return new Promise(r=>setTimeout(()=>r(sr.apply(clipboard.selection,a)),2300)); } return sr.apply(this,a); };
  const t0=Date.now();
  app.on('will-quit',ev=>{ ev.preventDefault(); const ms=Date.now()-t0; (async()=>{ const c=await clipboard.readText(), p=await sr.call(clipboard.selection);
    R('Beenden mit langsamem PRIMARY-Lesen: direkter Durchgang löscht auch die Hashes des laufenden Glieds', !einmal&&ms>=1900&&c!==M&&p==='', {ms,clip:c===M,prim:p.length,langsam:!einmal});
    try{ await clipboard.clear(); }catch(_){} R('Schritt vollständig',true); app.exit(0); })(); });
  app.quit();
}
// Variante 'quitreject' (Release-Audit Notes v1.8 A-1): das Glied läuft rechtzeitig durch, aber das PRIMARY-Lesen lehnt einmal ab — die Kopie steht
// (Klipper-Spiegel) noch in PRIMARY; vorher galt das als erledigt, es gab keinen direkten Durchgang, und die Kopie überlebte das Beenden
async function quitReject(){
  R('Beenden: Sperrbildschirm', await until(visible('screen-lock'),15000));
  const M='an-harness-'+process.pid+'-quitreject';
  await js(`AlienDesktop.clip.write({text:${JSON.stringify(M)}})`); await sleep(300); await clipboard.selection.writeText(M);
  const vor=(await prim())===M;
  const sr=clipboard.selection.readText; let einmal=true;
  clipboard.selection.readText=function(...a){ if(einmal){ einmal=false; return Promise.reject(new Error('X11')); } return sr.apply(this,a); };
  const t0=Date.now();
  app.on('will-quit',ev=>{ ev.preventDefault(); const ms=Date.now()-t0; (async()=>{ const c=await clipboard.readText(), p=await sr.call(clipboard.selection);
    R('Beenden mit einmal abgelehntem PRIMARY-Lesen: Kopie trotzdem aus CLIPBOARD und PRIMARY gelöscht', vor&&!einmal&&c!==M&&p==='', {vor,abgelehnt:!einmal,ms,clip:c===M,prim:p.length});
    R('Beenden bleibt unter ~5 s', ms<5500, ms);
    try{ await clipboard.clear(); }catch(_){} R('Schritt vollständig',true); app.exit(0); })(); });
  app.quit();
}
// Variante 'quitlate' (Release-Audit v1.8 R2-H2): clip:write hängt 2,5 s — die App bekommt nach 2 s die Ablehnung, gleich danach wird beendet; die Kopie landet
// erst WÄHREND des Beendens (Klipper spiegelt 300 ms danach). Vorher stand sie noch nicht in `pending`, das Beenden war nach 1 ms fertig, der Spiegel blieb
async function quitLate(){
  R('Beenden: Sperrbildschirm', await until(visible('screen-lock'),15000));
  const M='an-harness-'+process.pid+'-quitlate', ow=clipboard.write; let gelandet=0;
  clipboard.write=async function(...a){ await sleep(2500); const r=await ow.apply(this,a); gelandet=Date.now(); setTimeout(()=>{ clipboard.selection.writeText(M); },300); return r; };
  const r=await js(`AlienDesktop.clip.write({text:${JSON.stringify(M)}}).then(()=>'ok',()=>'abgelehnt')`);
  const t0=Date.now();
  // Sofort bei will-quit prüfen, ohne zu warten: in echt endet der Prozess hier — eine Wartezeit im Test ließe die normalen Nachfass-Zeitgeber aufräumen
  // und machte den Test gegen die Hülle ohne R2-H2-Fix grün. Vorbedingung: die Kopie ist bis zum Ende des Beendens gelandet (das Beenden hat auf sie gewartet)
  // Vorbedingung auch: will-quit erst NACH dem nachgestellten Spiegel (Landung + 300 ms) — sonst wäre PRIMARY nur „noch leer“ (Nachprüfung N-1)
  app.on('will-quit',ev=>{ ev.preventDefault(); const ms=Date.now()-t0, gel=gelandet>0&&Date.now()-gelandet>=400; (async()=>{ const c=await clipboard.readText(), p=await prim();
    R('Beenden während ein spätes Schreiben noch unterwegs ist: auf die Kopie und ihren Spiegel gewartet, beide beim Prozessende aus CLIPBOARD und PRIMARY weg', r==='abgelehnt'&&gel&&c!==M&&p==='', {r,gel,nachLandung:gelandet?Date.now()-gelandet:0,ms,clip:c===M,prim:p.length});
    R('Beenden bleibt unter ~5 s', ms<5500, ms);
    clipboard.write=ow; try{ await clipboard.clear(); await clipboard.selection.clear(); }catch(_){} R('Schritt vollständig',true); app.exit(0); })(); });
  app.quit();
}
async function quitStep(hang){
  R('Beenden: Sperrbildschirm', await until(visible('screen-lock'),15000));
  const M='an-harness-'+process.pid+'-quit';
  let drin=false, t0=0;
  if(hang){ await js(`AlienDesktop.clip.write({text:${JSON.stringify(M)}})`); await sleep(300); await clipboard.selection.writeText(M);
    clipboard.write=()=>new Promise(()=>{});
    js(`AlienDesktop.clip.write({text:'haengt-1'}).catch(()=>{}); AlienDesktop.clip.write({text:'haengt-2'}).catch(()=>{}); true`).catch(()=>{}); await sleep(200); }
  else { const ow=clipboard.write; clipboard.write=async function(...a){ drin=true; await sleep(1000); return ow.apply(this,a); };
    js(`AlienDesktop.clip.write({text:${JSON.stringify(M)}})`).catch(()=>{});
    for(let i=0;i<50&&!drin;i++) await sleep(20);
    await clipboard.selection.writeText(M); }   // Klipper-Spiegelung nachstellen
  // quithang: während des Beendens abtasten — der direkte Durchgang an der stehenden Kette vorbei muss nach ~2 s löschen, nicht erst das Kettenglied
  // bei ~3,8 s (seit R2-H2 hält `lateN` das Beenden ohnehin bis zum Deckel offen, die Endprüfung allein trennt den Durchgang nicht mehr — Nachprüfung N-2)
  let leerAb=0; const tast=hang?setInterval(async()=>{ if(leerAb||!t0) return; try{ if((await clipboard.readText())!==M&&(await prim())==='') leerAb=Date.now()-t0; }catch(_){} },50):null;
  app.on('will-quit',ev=>{ ev.preventDefault(); const ms=Date.now()-t0; if(tast) clearInterval(tast); (async()=>{
    if(hang){ const c=await clipboard.readText(), s=await prim();
      R('Beenden hinter einer stehenden Kette: direkter Durchgang löscht nach ~2 s (≤ 2,7 s), nicht erst das Kettenglied', leerAb>0&&leerAb<=2700, {leerAb});
      // ≤ ~5 s statt ~2 s: die beiden nie landenden Schreibvorgänge zählen seit R2-H2 als „spät, noch nicht gelandet“, das Beenden wartet bis zum Deckel `end`
      R('Beenden hinter einer stehenden Kette: direkt gelöscht (CLIPBOARD + PRIMARY), unter dem Deckel ~5 s', ms<5500&&c!==M&&s==='', {ms,clip:c===M,prim:s.length}); }
    else { const c=await clipboard.readText(), s=await prim();
      R('Beenden während die Kopie noch geschrieben wird (zweimal quit): Kopie aus CLIPBOARD und PRIMARY gelöscht, auf das Schreiben gewartet (≥ 0,9 s)', drin&&ms>=900&&c!==M&&s==='', {drin,clip:c===M,prim:s.length,ms}); }
    try{ await clipboard.clear(); }catch(_){} R('Schritt vollständig',true); app.exit(0); })(); });
  t0=Date.now(); app.quit(); if(!hang){ await sleep(50); app.quit(); }
}
async function background(){
  R('Hintergrund: Sperrbildschirm', await until(visible('screen-lock'),15000));
  await fill('lock-pass',PP); await click('#unlock-btn'); R('Hintergrund: entsperrt', await until(visible('screen-app')));
  await js(`App.setAutolock('0')`); await js(`App.setBgLock('0')`); await sleep(600);
  win.minimize(); const locked=await until(visible('screen-lock'),5000);
  R('Minimieren sperrt bei „sofort“ (Inaktivität aus)', locked);
  await restoreFocused(); await sleep(400);
  await fill('lock-pass',PP); await click('#unlock-btn'); await until(visible('screen-app'));
  await js(`App.setBgLock('60')`); await sleep(600);
  win.minimize(); await sleep(1200); await restoreFocused(); await sleep(600);
  R('kurz minimiert bei 1 min: bleibt entsperrt', await js(visible('screen-app')));
  await fill('lock-pass','x'); win.hide(); await sleep(600); win.show(); await sleep(400);
  R('Verstecken leert getippte Eingaben', await js(`document.getElementById('lock-pass').value===''`));
  R('Hülle verdrahtet blur', fs.readFileSync(path.join(__dirname,'main.js'),'utf8').includes("win.on('blur',bg('blur'))"));
  await js(`App.tab('settings')`); await fill('cp-cur','halb-getippt'); win.webContents.send('bg','blur'); await sleep(400);
  R('Fensterwechsel leert getippte Passphrase, sperrt nicht', await js(`document.getElementById('cp-cur').value===''`)&&await js(visible('screen-app')));
  await js(`App.tab('list')`);
  await fill('lock-pass',PP); await click('#unlock-btn'); await until(visible('screen-app'));
  await js(`App.setBgLock('0')`); await sleep(600); await js(`App.lockNow()`); await until(visible('screen-lock'),5000);
  await fill('lock-pass',PP); await click('#unlock-btn'); win.minimize(); await sleep(4000); await restoreFocused(); await sleep(600);
  R('während des Entsperrens minimiert: bleibt gesperrt', await js(visible('screen-lock'))&&!(await js(visible('screen-app'))));
  await fill('lock-pass',PP); await click('#unlock-btn'); await until(visible('screen-app'));
  // Editor-Stand wird vor der Hintergrund-Sperre gesichert (Autosave, Alien Notes)
  await js(`App.setBgLock('60')`); await sleep(400);
  await click('button[data-action="newEntry"]'); await sleep(300); await fill('f-body','hintergrund-gesichert-'+process.pid);
  win.minimize(); await sleep(800); await restoreFocused(); await sleep(800);
  R('Editor-Stand vor dem Minimieren gespeichert', await until(`(()=>{ try{ return true; }catch(_){ return false; } })()`)&&fs.readFileSync(VAULT,'utf8').length>0);
  await js(`App.doneEditor()`); await sleep(600);
  R('Notiz aus dem Hintergrund-Autosave in der Liste', await js(`[...document.querySelectorAll('#entry-list .entry .t')].some(n=>n.textContent.startsWith('hintergrund-gesichert'))`));
  await js(`App.setBgLock('1800')`); await js(`App.setAutolock('0')`); await sleep(600);
}
// Markierungen AUSSERHALB von Feldern (a2-1, Release-Audit v1.10 run-8, gemessen 10.10.2026 in der echten Hülle; Regel wie Alien Pass v1.21): Strg+A ohne
// Textfeld-Fokus markierte die ganze Seite (Titel und Vorschau aller Notizen samt offener Notiz), und Chromium legt in PRIMARY einen anderen Text, als die App
// meldet (U+FFFC je Knopf/Feld, NBSP als Leerzeichen) — Frist und Sperre löschten nie. Seit v1.11 übernimmt Strg+A in der Hülle immer die App: gefülltes
// Textfeld → select(), offene Notiz in der Markdown-Ansicht bei Fokus außerhalb von Textfeldern → nur die Ansicht, sonst nichts. Tasten, Klicks und Ziehen per
// sendInputEvent auf Koordinaten; Fokus und Feldwerte zur Vorbereitung teils per Skript. Ein keydown-Haken am window (Bubble, also nach deskKey) zählt je
// Strg+A, ob die Taste ankam und gesperrt wurde. Negativprobe gegen den alten Stand und die Mutanten (Liste in `UI-INVARIANTEN.md` „Markierungen AUSSERHALB von Feldern“).
async function markierung(){
  const wc=win.webContents, NB=String.fromCharCode(0xa0), FC=String.fromCharCode(0xfffc), V='mk-geheim-'+process.pid, TAIL='Leerzeichen-'+process.pid, ZWEI='zweite-notiz-'+process.pid;
  const mclick=async(p,n=1)=>{ for(let i=1;i<=n;i++){ wc.sendInputEvent({type:'mouseDown',x:p.x,y:p.y,button:'left',clickCount:i}); wc.sendInputEvent({type:'mouseUp',x:p.x,y:p.y,button:'left',clickCount:i}); } await sleep(500); };
  const at=sel=>js(`(()=>{const n=document.querySelector(${JSON.stringify(sel)}); if(!n) return null; n.scrollIntoView({block:'nearest'}); const b=n.getBoundingClientRect(); return {x:Math.round(b.x+Math.min(b.width/2,30)),y:Math.round(b.y+b.height/2)};})()`);
  const atText=(root,needle)=>js(`(()=>{ const w=document.createTreeWalker(document.querySelector(${JSON.stringify(root)}),NodeFilter.SHOW_TEXT); let n;
    while((n=w.nextNode())){ const i=n.data.indexOf(${JSON.stringify(needle)}); if(i>=0){ n.parentElement.scrollIntoView({block:'nearest'}); const r=document.createRange(); r.setStart(n,i+1); r.setEnd(n,i+2); const b=r.getBoundingClientRect(); return {x:Math.round(b.x+b.width/2),y:Math.round(b.y+b.height/2)}; } } return null; })()`);
  const ctrl=k=>{ wc.sendInputEvent({type:'keyDown',keyCode:k,modifiers:['control']}); wc.sendInputEvent({type:'keyUp',keyCode:k,modifiers:['control']}); };
  const sel=()=>js(`String(getSelection())`);
  // Markierung liegt nur in der Ansicht (gemeinsamer Vorfahr der Range in #md-view)
  const inAnsicht=()=>js(`(()=>{ const g=getSelection(); if(!g.rangeCount||g.isCollapsed) return false; const v=document.getElementById('md-view'), c=g.getRangeAt(0).commonAncestorContainer; return v===c||v.contains(c); })()`);
  const leer=async(ms=3000)=>{ const t0=Date.now(); let ok=false; while(Date.now()-t0<ms&&!(ok=(await prim())==='')) await sleep(100); return ok; };
  const ka=()=>js(`window.__ka.splice(0)`);
  let nr=0;
  // Strg+A ohne erwartete Markierung: Taste kam an und wurde gesperrt, keine Markierung, PRIMARY unverändert
  const nichts=async(titel,vorb,info)=>{ await js(`getSelection().removeAllRanges(); true`); await ka(); const M='mk-vorher-'+(++nr)+'-'+process.pid;
    await clipboard.selection.writeText(M); const foc=await ensureFocus(); ctrl('A'); await sleep(500);
    const k=await ka(), gesperrt=k.length===1&&k[0]===true, unv=(await prim())===M, s=await sel();
    R(titel, vorb&&foc&&gesperrt&&unv&&s==='', {...info,foc,k,unv,selLen:s.length}); };
  // Strg+A bei offener Ansicht: gesperrt, NUR die Ansicht markiert (mit dem Geheimnis, ohne die Liste), in PRIMARY ebenso, gemeldet → Löschen leert PRIMARY
  const ansicht=async(titel,vorb,info)=>{ await js(`getSelection().removeAllRanges(); true`); await ka(); const M='mk-vorher-'+(++nr)+'-'+process.pid;
    await clipboard.selection.writeText(M); const foc=await ensureFocus(); ctrl('A'); await sleep(500);
    const k=await ka(), gesperrt=k.length===1&&k[0]===true, s=await sel(), nurAnsicht=await inAnsicht()&&s.includes(V)&&!s.includes(ZWEI), P=await prim(), inP=P!==M&&P.includes(V)&&!P.includes(ZWEI);
    await js('AlienDesktop.clip.clear()'); const weg=await leer();
    R(titel, vorb&&foc&&gesperrt&&nurAnsicht&&inP&&weg, {...info,foc,k,nurAnsicht,inP,weg,selLen:s.length,primLen:P.length});
    await js(`getSelection().removeAllRanges(); true`); };
  const openIt=async(t,md)=>{ const p=await js(`(()=>{const n=[...document.querySelectorAll('#entry-list .entry .t')].find(n=>n.textContent===${JSON.stringify(t)}); if(!n) return null; n.scrollIntoView({block:'center'}); const b=n.getBoundingClientRect(); return {x:Math.round(b.x+b.width/2),y:Math.round(b.y+b.height/2)};})()`);
    if(!p) return false; await ensureFocus(); await mclick(p); return until(md?visible('md-view'):`${visible('f-body')}&&document.getElementById('f-body').value.length>0`,5000); };
  R('Markierung: Sperrbildschirm', await until(visible('screen-lock'),15000));
  await ensureFocus(); await fill('lock-pass',PP); await click('#unlock-btn'); R('Markierung: entsperrt', await until(visible('screen-app')));
  await js(`window.__ka=[]; window.addEventListener('keydown',e=>{ if(e.ctrlKey&&e.keyCode===65) window.__ka.push(e.defaultPrevented); }); true`);
  for(const [t,b,md] of [['Markierung','# Markierung\n\nGeheim '+V+'\n\nNotiz:'+NB+'mit'+NB+TAIL+'\n\n- Punkt eins\n- [x] Punkt zwei\n\n```\ncode-zeile\n```\n\n---',true],['Zweite',ZWEI,false]]){
    await click('button[data-action="newEntry"]'); await sleep(300); await fill('f-title',t); await fill('f-body',b);
    if(md) await click('#f-md'); await sleep(200); await click('button[data-action="doneEditor"]'); await sleep(600); }
  R('Markierung: Notizen gespeichert', await until(`['Markierung','Zweite'].every(t=>[...document.querySelectorAll('#entry-list .entry .t')].some(n=>n.textContent===t))`,10000));
  // (1) Notiz in der Ansicht, Klick in den Text (Fokus nirgends): nur die Ansicht wird markiert (Entscheidung Nutzer 10.10.2026) — NBSP darin, Hash über nsel()
  { const offen=await openIt('Markierung',true); await mclick(await atText('#md-view','Geheim')); const nirgends=await js(`document.activeElement===document.body`);
    await ansicht('Strg+A in der Ansicht (Fokus nirgends): nur die Ansicht markiert und in PRIMARY, gemeldet und gelöscht (a2-1)', offen&&nirgends, {offen,nirgends}); }
  // (1b) Ansicht offen, Fokus auf einem Kästchen (Favorit) — kein Textfeld (Mutant „jedes INPUT als Textfeld“ markierte hier nichts)
  // Vorher ein echter Klick in den Text: dieselbe Markierung wie in (1) schreibt Chromium sonst nicht neu nach PRIMARY — removeAllRanges() per Skript reicht
  // dafür nicht (gemessen 10.10.2026; mit Klick davor landet die Ansicht auch bei Fokus auf Kästchen/Knopf sofort in PRIMARY, run-9 `ansicht-ergebnis.txt`)
  { await mclick(await atText('#md-view','Geheim')); await js(`document.getElementById('f-fav').focus(); true`); const kast=await js(`document.activeElement.id==='f-fav'`);
    await ansicht('Strg+A in der Ansicht, Fokus auf einem Kästchen: nur die Ansicht markiert (a2-1)', kast, {kast}); }
  // (1c) Ansicht, nur keyDown (A und Strg noch gedrückt, kein keyup): die App meldet schon im keydown — clip.clear() leert PRIMARY (Sofort-Meldung wie Pass e-3)
  { await mclick(await atText('#md-view','Geheim')); await js(`getSelection().removeAllRanges(); true`); await ka(); const M='mk-vorher-c-'+process.pid; await clipboard.selection.writeText(M);
    const foc=await ensureFocus(); wc.sendInputEvent({type:'keyDown',keyCode:'A',modifiers:['control']}); await sleep(500);
    const k=await ka(), P=await prim(), inP=P!==M&&P.includes(V); await js('AlienDesktop.clip.clear()'); const weg=await leer();
    wc.sendInputEvent({type:'keyUp',keyCode:'A',modifiers:['control']}); wc.sendInputEvent({type:'keyUp',keyCode:'Control'}); await sleep(300);
    R('Strg+A in der Ansicht, Taste noch gedrückt: schon im keydown gemeldet — Löschen leert PRIMARY', foc&&k.length===1&&k[0]===true&&inP&&weg, {foc,k,inP,weg});
    await js(`getSelection().removeAllRanges(); true`); }
  // (2) Rückfrage über der Ansicht (Löschen), Fokus auf einem Dialogknopf: nichts — weder die Seite (Mutant „Sperre hinter der Rückfrage-Weiche“) noch die Ansicht dahinter
  { await click('#ed-del'); const dlg=await until(visible('dlg'),3000); const knopf=await js(`['dlg-ok','dlg-cancel'].includes(document.activeElement.id)`);
    await nichts('Strg+A bei offener Rückfrage über der Ansicht (Fokus auf Dialogknopf): gesperrt, nichts markiert (a2-1)', dlg&&knopf, {dlg,knopf});
    await ensureFocus(); wc.sendInputEvent({type:'keyDown',keyCode:'Escape'}); wc.sendInputEvent({type:'keyUp',keyCode:'Escape'});
    const zu=await until(`document.getElementById('dlg').classList.contains('hidden')`,3000), da=await js(`[...document.querySelectorAll('#entry-list .entry .t')].some(n=>n.textContent==='Markierung')`)&&await js(visible('md-view'));
    R('Markierung: Rückfrage per Escape abgebrochen, Notiz bleibt in der Ansicht', zu&&da, {zu,da}); }
  // (2b) Handbuch über der Ansicht: nichts (die Ansicht liegt verdeckt dahinter)
  { const offen=await js(visible('md-view')); await click('button[data-action="openHelp"]'); const hilfe=await until(visible('help-overlay'),3000)&&offen; await mclick(await at('#help-overlay h2')); const nirgends=await js(`!document.activeElement||document.activeElement===document.body||!/^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)`);
    await nichts('Strg+A bei offenem Handbuch über der Ansicht: gesperrt, nichts markiert (a2-1)', hilfe&&nirgends, {hilfe,nirgends});
    await js(`(()=>{ const q=document.getElementById('search'); q.value='mk-hinter-hilfe'; q.focus(); return true; })()`); const feld=await js(`document.activeElement.id==='search'`);
    // ein gefülltes Feld wird auch hinter dem offenen Handbuch markiert und gemeldet (wie Alien Pass; eine Sperre dort sperrte auch das Feld einer Rückfrage
    // ÜBER dem Handbuch, Audit run-9 c-1)
    await js(`getSelection().removeAllRanges(); document.getElementById('search').setSelectionRange(3,3); true`); await ka(); const M='mk-vorher-h-'+process.pid; await clipboard.selection.writeText(M);
    const foc=await ensureFocus(), hilfeNoch=await js(visible('help-overlay')); ctrl('A'); await sleep(500); const k=await ka(), inP=(await prim())==='mk-hinter-hilfe';
    await js(`(()=>{ const q=document.getElementById('search'); q.value=''; q.blur(); return true; })()`); await js('AlienDesktop.clip.clear()'); const weg=await leer();
    R('Strg+A bei offenem Handbuch, gefülltes Suchfeld dahinter: Feld markiert (PRIMARY), gemeldet und gelöscht (Audit run-9 c-1)', hilfe&&hilfeNoch&&feld&&foc&&k.length===1&&k[0]===true&&inP&&weg, {hilfe,hilfeNoch,feld,foc,k,inP,weg});
    await click('#help-overlay [data-action="closeHelp"]'); await sleep(300); }
  // (2c) LEERES Suchfeld bei offener Ansicht: nichts, auch nicht die Ansicht (ohne Range im Feld markierte Chromium dort die ganze Seite — Lauf `app` in mutanten*.log)
  { const offen=await js(visible('md-view')); await js(`(()=>{ const q=document.getElementById('search'); q.value=''; q.focus(); return true; })()`);
    const leerFeld=await js(`document.activeElement.id==='search'&&document.getElementById('search').value===''`);
    await nichts('Strg+A im LEEREN Suchfeld, Notiz in der Ansicht offen: gesperrt, nichts markiert (a2-1)', offen&&leerFeld, {offen,leerFeld});
    await js(`document.getElementById('search').blur(); true`); }
  // (2d) Notiz im TEXT-Modus offen (keine Ansicht), Fokus auf einem Kästchen: nichts (alter Stand: ganze Seite samt Notiztext)
  { const offen=await openIt('Zweite',false); await js(`document.getElementById('f-pinned').focus(); true`); const kast=await js(`document.activeElement.id==='f-pinned'`);
    await nichts('Strg+A im Text-Modus mit Fokus auf einem Kästchen: gesperrt, nichts markiert (a2-1)', offen&&kast, {offen,kast}); }
  // (2e) Keine Notiz offen, Klick auf den Untertitel (Fokus nirgends) und Fokus auf einem Knopf: nichts (alter Stand: Titel und Vorschau ALLER Notizen)
  { await click('button[data-action="doneEditor"]'); await sleep(500); const zu=await js(`!${visible('md-view')}&&!document.querySelector('#tab-add:not(.hidden) #f-body:not(.hidden)')`);
    await mclick(await at('.tagline')); const nirgends=await js(`document.activeElement===document.body`);
    await nichts('Strg+A ohne offene Notiz, Fokus nirgends: gesperrt, nichts markiert (a2-1)', zu&&nirgends, {zu,nirgends});
    await js(`document.getElementById('sel-btn').focus(); true`); const knopf=await js(`document.activeElement.id==='sel-btn'`);
    await nichts('Strg+A ohne offene Notiz, Fokus auf einem Knopf: gesperrt, nichts markiert (a2-1)', knopf, {knopf}); }
  // (3) Gefülltes Textfeld (Suche): die App sperrt Chromiums „Alles markieren“ und markiert das Feld selbst (select() im keydown → PRIMARY wie bisher)
  { await js(`(()=>{ const q=document.getElementById('search'); q.value='mk-suche'; q.focus(); return true; })()`); await ka();
    const M='mk-vorher-s-'+process.pid; await clipboard.selection.writeText(M); const foc=await ensureFocus(); ctrl('A'); await sleep(500);
    const k=await ka(), selbst=k.length===1&&k[0]===true;
    const ganz=await js(`(()=>{ const q=document.getElementById('search'); return q.selectionStart===0&&q.selectionEnd===q.value.length; })()`), inP=(await prim())==='mk-suche';
    R('Strg+A im gefüllten Textfeld: App markiert das Feld (Suchfeld ganz markiert und in PRIMARY)', foc&&selbst&&ganz&&inP, {foc,k,ganz,inP});
    await js(`(()=>{ const q=document.getElementById('search'); q.value=''; q.blur(); return true; })()`); await js('AlienDesktop.clip.clear()');
    R('Strg+A im gefüllten Suchfeld: die von der App gesetzte Markierung ist gemeldet und wird gelöscht', inP&&await leer()); }
  // (3d) Strg ZUERST losgelassen (keyup von A ohne Strg): gemeldet (sofort im keydown, dazu selAllUp aus v1.9) — Feldwert lag sonst ungemeldet in PRIMARY
  { const W='mk-suche-zwei-'+process.pid; await js(`(()=>{ const q=document.getElementById('search'); q.value=${JSON.stringify(W)}; q.focus(); return true; })()`); await ka();
    const foc=await ensureFocus();
    wc.sendInputEvent({type:'keyDown',keyCode:'A',modifiers:['control']}); wc.sendInputEvent({type:'keyUp',keyCode:'Control'}); wc.sendInputEvent({type:'keyUp',keyCode:'A'}); await sleep(500);
    const k=await ka(), inP=(await prim())===W;
    await js(`(()=>{ const q=document.getElementById('search'); q.value=''; q.blur(); return true; })()`); await js('AlienDesktop.clip.clear()'); const weg=await leer();
    R('Strg+A, Strg zuerst losgelassen: Feld markiert (PRIMARY) und gemeldet — Löschen leert PRIMARY', foc&&k.length===1&&k[0]===true&&inP&&weg, {foc,k,inP,weg}); }
  // (3e) Gefülltes Feld, nur keyDown (Taste noch gedrückt, kein keyup): schon im keydown gemeldet — Löschen leert PRIMARY (Audit run-9 b-2)
  { const W='mk-suche-drei-'+process.pid; await js(`(()=>{ const q=document.getElementById('search'); q.value=${JSON.stringify(W)}; q.focus(); q.setSelectionRange(2,2); return true; })()`); await ka();
    const foc=await ensureFocus(); wc.sendInputEvent({type:'keyDown',keyCode:'A',modifiers:['control']}); await sleep(500);
    const k=await ka(), inP=(await prim())===W; await js('AlienDesktop.clip.clear()'); const weg=await leer();
    wc.sendInputEvent({type:'keyUp',keyCode:'A',modifiers:['control']}); wc.sendInputEvent({type:'keyUp',keyCode:'Control'}); await sleep(300);
    await js(`(()=>{ const q=document.getElementById('search'); q.value=''; q.blur(); return true; })()`);
    R('Strg+A im gefüllten Feld, Taste noch gedrückt: schon im keydown gemeldet — Löschen leert PRIMARY', foc&&k.length===1&&k[0]===true&&inP&&weg, {foc,k,inP,weg}); }
  // (3b) TEXTAREA (Notiztext einer neuen Notiz): leer → gesperrt, nichts markiert; gefüllt → die App markiert das Feld. Danach leeren und schließen (verworfen)
  { await click('button[data-action="newEntry"]'); await sleep(400); const T='mk-text-'+process.pid;
    await js(`(()=>{ const n=document.getElementById('f-body'); n.value=''; n.focus(); return true; })()`);
    const leerFeld=await js(`document.activeElement.id==='f-body'&&document.getElementById('f-body').value===''`);
    await nichts('Strg+A im LEEREN Notiztext (TEXTAREA): gesperrt, nichts markiert (a2-1)', leerFeld, {leerFeld});
    await js(`(()=>{ const n=document.getElementById('f-body'); n.value=${JSON.stringify(T)}; n.focus(); n.setSelectionRange(2,2); return true; })()`); await ka();
    const M='mk-vorher-t-'+process.pid; await clipboard.selection.writeText(M); const foc=await ensureFocus(); ctrl('A'); await sleep(500);
    const k=await ka(), selbst=k.length===1&&k[0]===true;
    const ganz=await js(`(()=>{ const n=document.getElementById('f-body'); return n.selectionStart===0&&n.selectionEnd===n.value.length; })()`), inP=(await prim())===T;
    R('Strg+A im gefüllten Notiztext (TEXTAREA): App markiert das Feld (ganz markiert und in PRIMARY)', foc&&selbst&&ganz&&inP, {foc,k,ganz,inP});
    await js(`(()=>{ const n=document.getElementById('f-body'); n.value=''; n.dispatchEvent(new Event('input',{bubbles:true})); return true; })()`); await click('button[data-action="doneEditor"]'); await sleep(500);
    await js('AlienDesktop.clip.clear()');
    R('Strg+A im gefüllten Notiztext: die von der App gesetzte Markierung ist gemeldet und wird gelöscht', inP&&await leer()); }
  R('Markierung: Notiz wieder in der Ansicht', await openIt('Markierung',true));
  // (4) Dreifachklick auf den NBSP-Absatz in der Ansicht: App meldet NBSP, PRIMARY hat Leerzeichen — das Löschen muss trotzdem greifen (Frist-Weg: clip.clear)
  { const M='mk-vorher-4-'+process.pid; await clipboard.selection.writeText(M); await ensureFocus(); await mclick(await atText('#md-view','mit'),3);
    const hatNb=(await sel()).includes(NB), P=await prim(), vorb=P!==M&&!P.includes(NB)&&P.includes(TAIL);
    await js('AlienDesktop.clip.clear()'); const weg=await leer();
    R('NBSP-Absatz per Dreifachklick: Meldung mit NBSP, PRIMARY mit Leerzeichen — Löschen leert PRIMARY (a2-1)', hatNb&&vorb&&weg, {hatNb,vorb,weg}); }
  // (5) Ziehen von der Notizliste in die Ansicht (Knöpfe/Felder dazwischen → U+FFFC in PRIMARY), dann echtes Strg+L: auf dem Sperrbildschirm ist PRIMARY leer
  { const M='mk-vorher-5-'+process.pid; await clipboard.selection.writeText(M); await js(`getSelection().removeAllRanges(); true`);
    const p1=await atText('#entry-list','Zweite'), p2=await atText('#md-view',TAIL); await ensureFocus();
    wc.sendInputEvent({type:'mouseDown',x:p1.x,y:p1.y,button:'left',clickCount:1});
    for(let i=1;i<=12;i++) { wc.sendInputEvent({type:'mouseMove',x:Math.round(p1.x+(p2.x-p1.x)*i/12),y:Math.round(p1.y+(p2.y-p1.y)*i/12),button:'left',modifiers:['leftButtonDown']}); await sleep(40); }
    wc.sendInputEvent({type:'mouseUp',x:p2.x,y:p2.y,button:'left',clickCount:1}); await sleep(500);
    const P=await prim(), ffc=P.includes(FC), drin=P.includes(V), vorb=P!==M&&ffc&&drin;
    await ensureFocus(); ctrl('L'); const gesperrt=await until(visible('screen-lock'),5000); const weg=await leer();
    R('Ziehen von der Liste in die Ansicht (U+FFFC in PRIMARY), dann Strg+L: PRIMARY leer (a2-1)', vorb&&gesperrt&&weg, {ffc,drin,len:P.length,gesperrt,weg}); }
  // (6) Gesperrt: boot() setzt den Fokus per 100-ms-Zeitgeber ins LEERE Passphrase-Feld (Pass run-11 c-2/d-1) — abwarten, dann Strg+A
  { const leerFeld=await until(`document.activeElement&&document.activeElement.id==='lock-pass'&&document.getElementById('lock-pass').value===''`,3000);
    await nichts('Gesperrt, Strg+A im leeren Passphrase-Feld: gesperrt, nichts markiert (a2-1)', leerFeld, {leerFeld}); }
  // (6b) Gesperrt, Klick auf den Untertitel nach dem Zeitgeber: Fokus nirgends (alter Stand: ganze Sperrseite)
  { await sleep(300); await mclick(await at('#screen-lock .tagline, .tagline')); const nirgends=await js(`document.activeElement===document.body`);
    await nichts('Gesperrt, Strg+A ohne Feld-Fokus: gesperrt, nichts markiert (a2-1)', nirgends, {nirgends}); }
  // (6c) Gesperrt, gefülltes Passphrase-Feld: die App markiert das Feld und meldet es (Gate-Feld) — Feld danach leeren
  { await js(`(()=>{ const n=document.getElementById('lock-pass'); n.value='mk-sperr-'+${JSON.stringify(String(process.pid))}; n.focus(); n.setSelectionRange(1,1); return true; })()`); await ka();
    const M='mk-vorher-6-'+process.pid; await clipboard.selection.writeText(M); const foc=await ensureFocus(); ctrl('A'); await sleep(500);
    const k=await ka(), ganz=await js(`(()=>{ const n=document.getElementById('lock-pass'); return n.selectionStart===0&&n.selectionEnd===n.value.length; })()`), inP=(await prim())==='mk-sperr-'+process.pid;
    await js(`(()=>{ const n=document.getElementById('lock-pass'); n.value=''; n.blur(); return true; })()`); await js('AlienDesktop.clip.clear()'); const weg=await leer();
    R('Gesperrt, Strg+A im gefüllten Passphrase-Feld: App markiert das Feld, gemeldet und gelöscht', foc&&k.length===1&&k[0]===true&&ganz&&inP&&weg, {foc,k,ganz,inP,weg}); }
  // (9) v1.12, Querfund Sachwert-Tresor v3.10 (dort: Ziehen bis GENAU an den Anfang des nächsten Blocks → getSelection() mit „\n“ am Rand, PRIMARY
  // layoutabhängig ohne → Hash passte nicht, Markierung blieb stehen; Fix dort trim in nsel). HIER GEMESSEN 13.10.2026 in der echten Hülle (Electron 44.7.0):
  // Absatz→Absatz (P@0), Text, Absatz→Liste (LI@0), Liste→Code (PRE@0), Notizliste — Meldung und PRIMARY enden jedes Mal GLEICH (auch „\n\n“), alles
  // gelöscht. trim darum NICHT übernommen (Regel „vorher messen“); die Proben bleiben als Wächter für spätere Engine-Versionen (DIAG=1 zeigt die Werte).
  { const drag=async(p1,p2)=>{ await ensureFocus(); wc.sendInputEvent({type:'mouseDown',x:p1.x,y:p1.y,button:'left',clickCount:1});
      for(let i=1;i<=12;i++){ wc.sendInputEvent({type:'mouseMove',x:Math.round(p1.x+(p2.x-p1.x)*i/12),y:Math.round(p1.y+(p2.y-p1.y)*i/12),button:'left',modifiers:['leftButtonDown']}); await sleep(40); }
      wc.sendInputEvent({type:'mouseUp',x:p2.x,y:p2.y,button:'left',clickCount:1}); await sleep(500); };
    // der Schritt davor endet gesperrt (Passphrase-Feld) → erst entsperren
    if(await js(visible('screen-lock'))){ await ensureFocus(); await fill('lock-pass',PP); await click('#unlock-btn'); await until(visible('screen-app')); }
    const offen=await openIt('Markierung',true);
    // Ziele: Anfang des nächsten Absatzes (P@0), Gegenprobe im Text, Anfang des ersten Listenpunkts (Absatz → Liste), Anfang des Codeblocks (Liste → Code)
    // Jede Probe nennt das erwartete Range-Ende (Vorbedingung, run-10 e2-6) — sonst liefe sie still ins Leere. 'kasten': Anfang eines Checklisten-Punkts
    // mit Kästchen (span.box inline-block), 'ende': über das Ende der Ansicht hinaus in den Block darunter.
    const ZIELE=[['anfang','Geheim','Notiz:',0,/^P@0$/],['text','Geheim','Notiz:',4,/^#text@[1-9]/],['liste','mit','Punkt eins',0,/^LI@0$/],['code','zwei','code-zeile',0,/^PRE@0$/],
      ['kasten','eins','Punkt zwei','box',/^LI@0$|^SPAN@0$/],['ende','code-zeile',null,'unter',/^BUTTON@0$/]];   // Soll je Probe = gemessener Blockrand (f3-4)
    for(const [ziel,von,bis,dx,endeSoll] of ZIELE){ await mclick(await at('.tagline')); const M='mk-vorher-9-'+process.pid; await clipboard.selection.writeText(M);
      // erst das Ziel (darf rollen), dann der Start — sonst stimmte die Startkoordinate nach dem Rollen nicht mehr
      const p2=await js(`(()=>{ const v=document.getElementById('md-view'), d=${JSON.stringify(dx)};
        if(d==='unter'){ const l=v.lastElementChild||v; l.scrollIntoView({block:'center'}); const c=v.getBoundingClientRect(); return {x:Math.round(c.left+20),y:Math.round(c.bottom+10)}; }
        const w=document.createTreeWalker(v,NodeFilter.SHOW_TEXT); let n;
        while((n=w.nextNode())&&!n.data.startsWith(${JSON.stringify(bis)})); if(!n) return null;
        if(d==='box'){ const li=n.parentElement.closest('li'), bx=li&&li.firstElementChild; if(!bx) return null; const c=bx.getBoundingClientRect(); return {x:Math.round(c.left+1),y:Math.round(c.top+c.height/2)}; }
        const r=document.createRange(); r.setStart(n,0); r.setEnd(n,1); const c=r.getBoundingClientRect();
        return {x:Math.round(c.left+(d?c.width*d:1)),y:Math.round(c.top+c.height/2)}; })()`);
      const p1=await atText('#md-view',von);
      if(!p1||!p2){ R('v1.12: Ziehen '+ziel+' — Ziel nicht gefunden', false, {p1,p2}); continue; }
      await drag(p1,p2); const s=await sel(), P=await prim();
      const ende=await js(`(()=>{ const g=getSelection(); if(!g.rangeCount) return ''; const r=g.getRangeAt(0); return r.endContainer.nodeName+'@'+r.endOffset; })()`);
      const vorb=offen&&P!==M&&s.length>0&&endeSoll.test(ende)&&(ziel!=='anfang'||s.endsWith('\n'))&&(ziel!=='ende'||s.includes('ode-zeile'));
      await js('AlienDesktop.clip.clear()'); const weg=await leer();
      R('v1.12: Ziehen in der Ansicht ('+ziel+'): Markierung nach dem Löschen nicht mehr in PRIMARY', vorb&&weg, {ende,vorb,weg,gleich:s===P,sEnde:JSON.stringify(s.slice(-4)),pEnde:JSON.stringify(P.slice(-4)),sAnf:JSON.stringify(s.slice(0,4)),pAnf:JSON.stringify(P.slice(0,4)),sLen:s.length,pLen:P.length}); }
    // Notizliste: Ziehen vom Titel einer Notiz bis an den Anfang der nächsten Zeile (Knöpfe dazwischen → U+FFFC in PRIMARY, nsel gleicht an)
    { await click('button[data-action="doneEditor"]'); await sleep(500); await mclick(await at('.tagline')); const M='mk-vorher-9l-'+process.pid; await clipboard.selection.writeText(M);
      const ts=await js(`[...document.querySelectorAll('#entry-list .entry .t')].map(n=>n.textContent)`);
      const p1=await atText('#entry-list',ts[0]||'x'), p2=await js(`(()=>{ const n=[...document.querySelectorAll('#entry-list .entry .t')][1]; if(!n||!n.firstChild) return null; const r=document.createRange(); r.setStart(n.firstChild,0); r.setEnd(n.firstChild,1); const c=r.getBoundingClientRect(); return {x:Math.round(c.left+1),y:Math.round(c.top+c.height/2)}; })()`);
      if(p1&&p2){ await drag(p1,p2); const s=await sel(), P=await prim(), zweite=ts[1]||'?'; await js('AlienDesktop.clip.clear()'); const weg=await leer();
        const vorb=P!==M&&s.includes((ts[0]||'').slice(1))&&!s.includes(zweite.slice(1,4))&&s.endsWith('\n');   // Ende genau vor der zweiten Notiz (Vorbedingung)
        R('v1.12: Ziehen in der Notizliste bis an den Anfang der nächsten Notiz: gelöscht', vorb&&weg, {vorb,weg,gleich:s===P,sEnde:JSON.stringify(s.slice(-4)),pEnde:JSON.stringify(P.slice(-4)),sLen:s.length,pLen:P.length,ts:ts.slice(0,2)}); }
      else R('v1.12: Ziehen in der Notizliste — Ziel nicht gefunden', false, {p1,p2,ts}); }
  // (9c) v1.14, offene Desktop-Querfunde aus run-11: Ziehen vom Etikett „Aktuelle Passphrase“ (CSS uppercase) ÜBER das aufgedeckte Feld bis zum nächsten
  // Etikett. GEMESSEN 16.10.2026 (Electron 44.7.2): den Feldwert legt Chromium NICHT nach PRIMARY (an seiner Stelle U+FFFC), die Großschrift steht in
  // Meldung und PRIMARY gleich. Der Umfang kann abweichen (Range-Ende in einem Formularfeld: die Meldung nahm das nächste Etikett „WIEDERHOLEN“ mit,
  // PRIMARY nicht) — dann bleibt reiner Etikett-Text ohne Geheimnis stehen (Hinweis, kein Fix: Zwischenablage nur auf Befund). Geprüft wird darum die
  // Sicherheitseigenschaft: der aufgedeckte Feldwert nie in PRIMARY; Löschen und Gleichheit stehen als Messwerte daneben (DIAG=1).
    { await js(`App.tab('settings'); true`); await sleep(300); const SP='mk-feld-geheim-'+process.pid;
      await js(`(()=>{ const f=document.getElementById('cp-cur'); f.value=${JSON.stringify(SP)}; f.scrollIntoView({block:'center'}); return true; })()`); await sleep(200);
      const eye=await at('button.pw-eye[data-showpass="cp-cur"]'); if(eye) await mclick(eye); const offen=await js(`document.getElementById('cp-cur').type==='text'`);
      await mclick(await at('.tagline')); const M='mk-vorher-9c-'+process.pid; await clipboard.selection.writeText(M);
      const p2=await atText('#tab-settings','Neue Passphrase'), p1=await atText('#tab-settings','Aktuelle');   // erst das Ziel (darf rollen), dann der Start
      if(p1&&p2){ await drag(p1,p2); const s=await sel(), P=await prim(); await js('AlienDesktop.clip.clear()'); const weg=await leer();
        const info={offen,weg,feldInP:P.includes(SP),feldInSel:s.includes(SP),grossP:/PASSPHRASE/.test(P),grossSel:/PASSPHRASE/.test(s),gleich:s===P,pLen:P.length,sLen:s.length,s:s.includes(SP)?'(Feld)':JSON.stringify(s),p:P.includes(SP)?'(Feld)':JSON.stringify(P)};
        R('v1.14: Ziehen über das aufgedeckte Passphrase-Feld: Feldwert nicht in PRIMARY, Großschrift in Meldung und PRIMARY gleich', offen&&P!==M&&s.length>0&&!info.feldInP&&info.grossP===info.grossSel, info); }
      else R('v1.14: Ziehen über das aufgedeckte Feld — Ziel nicht gefunden', false, {p1,p2});
      await js(`(()=>{ const f=document.getElementById('cp-cur'); f.value=''; return true; })()`); if(eye) await mclick(eye); }
  // (10) v1.14, Querfund Alien Pass v1.22 (run-12 c-2): .secret-box{user-select:all} (TOTP-Schlüssel der Hürden-Einrichtung) markiert schon beim Drücken
  // alles; Bewegen startet in Chromium ein Ziehen-und-Ablegen OHNE mouseup — der Schlüssel lag ungemeldet in PRIMARY, auch nach Frist und Sperre. Seit
  // v1.14 meldet dragstart. ALS LETZTES im Schritt: nach dem Ziehen nimmt die Seite in Pass keine Klicks mehr an (eigener Prozess je Schritt).
    { await js(`window.__ds=0; window.__mu=0; window.__de=0; document.addEventListener('dragstart',()=>{ window.__ds++; },true); document.addEventListener('mouseup',()=>{ window.__mu++; },true); document.addEventListener('dragend',()=>{ window.__de++; },true); App.tab('settings'); true`); await sleep(300);
      await click('[data-action="totpStart"]'); await sleep(500);
      await js(`document.getElementById('totp-secret').scrollIntoView({block:'center'}); true`); await sleep(300);
      const sec=await js(`document.getElementById('totp-secret').textContent`), p1=sec?await atText('#totp-secret',sec.slice(2,6)):null;
      const p2=await js(`(()=>{ const n=document.querySelector('#totp-setup p.muted[data-i18n="set.totpSetup3"]'); if(!n) return null; const b=n.getBoundingClientRect(); return {x:Math.round(b.left+40),y:Math.round(b.top+b.height/2)}; })()`);
      const M='mk-vorher-10-'+process.pid; await clipboard.selection.writeText(M);
      if(p1&&p2){ await js(`window.__mu=0; true`); await drag(p1,p2); const P=await prim(), ds=await js(`window.__ds`), mu=await js(`window.__mu`), de=await js(`window.__de`), s=await sel(); const inP=sec.length>=16&&P.includes(sec.slice(0,16));
        await js('AlienDesktop.clip.clear()'); const weg=await leer();
        R('v1.14: Ziehen aus dem TOTP-Schlüssel (user-select:all → Ziehen-und-Ablegen): gemeldet, nach dem Löschen nicht mehr in PRIMARY', inP&&ds>0&&weg, {inP,ds,mu,de,weg,pLen:P.length,sLen:sec.length,selLen:s.length,gleich:s===P}); }
      else R('v1.14: Ziehen aus dem TOTP-Schlüssel — Ziel nicht gefunden', false, {p1,p2,sLen:(sec||'').length});
      await js(`App.totpCancel(); true`); } }
  await clipboard.selection.clear();
}
// v1.12: eine Notiz als Markdown-Datei — Knopf „Als Datei“ → Rückfrage → Speichern-Dialog (gestubbt) → erst dann der Text (zweistufig, run-10 b-1) → Datei
// mit genau dem Text von „Kopieren“ plus Zeilenende; neutraler Name ohne Titel, nur .md, Abbruch an beiden Stellen schreibt nichts, Sperre während des
// Dialogs schreibt nichts, die Brücke weist Fremdes vor dem Dialog ab, Kennungen gelten einmal. Dazu das Backup positiv über denselben Speicherweg (run-10 b-2).
// v1.14: Skizze in der echten Hülle — echte Mausereignisse (sendInputEvent): Zeichnen markiert nichts (PRIMARY unverändert, kein dragstart), nimmt dem
// Titel den Fokus, ein Mittelklick auf die Fläche fügt nichts ein (Linux-Mittelklick-Auswahl), Sperren leert die Fläche (Puffer 0×0)
async function skizze(){
  const wc=win.webContents, M='mk-skizze-'+process.pid;
  const at=sel=>js(`(()=>{const n=document.querySelector(${JSON.stringify(sel)}); if(!n) return null; n.scrollIntoView({block:'center'}); const b=n.getBoundingClientRect(); return {x:Math.round(b.left),y:Math.round(b.top),w:Math.round(b.width),h:Math.round(b.height)};})()`);
  R('Skizze: Sperrbildschirm', await until(visible('screen-lock'),15000));
  await ensureFocus(); await fill('lock-pass',PP); await click('#unlock-btn'); R('Skizze: entsperrt', await until(visible('screen-app')));
  await js(`window.__ds=0; document.addEventListener('dragstart',()=>{ window.__ds++; },true); true`);
  await click('button[data-action="newEntry"]'); await sleep(300); await fill('f-title','Huellen-Skizze'); await click('#ft-sketch'); await sleep(400);
  const typ=await js(`!document.getElementById('grp-sketch').classList.contains('hidden')&&document.getElementById('sk-canvas').width>0`);
  // Fokus in den Titel (echter Klick), Marke in PRIMARY, dann von der Fläche über den Titel hinaus ziehen
  const t=await at('#f-title'); await ensureFocus(); wc.sendInputEvent({type:'mouseDown',x:t.x+20,y:t.y+t.h/2,button:'left',clickCount:1}); wc.sendInputEvent({type:'mouseUp',x:t.x+20,y:t.y+t.h/2,button:'left',clickCount:1}); await sleep(300);
  const imTitel=await js(`document.activeElement.id==='f-title'`); await clipboard.selection.writeText(M);
  const c=await at('#sk-canvas'), t2=await js(`(()=>{const b=document.getElementById('f-title').getBoundingClientRect(); return {x:Math.round(b.left+20),y:Math.round(b.top+b.height/2)};})()`);
  const p1={x:c.x+Math.round(c.w*0.2),y:c.y+Math.round(c.h*0.3)};
  wc.sendInputEvent({type:'mouseDown',x:p1.x,y:p1.y,button:'left',clickCount:1});
  for(let i=1;i<=16;i++){ const x=Math.round(p1.x+(t2.x-p1.x)*i/16), y=Math.round(p1.y+(t2.y-p1.y)*i/16); wc.sendInputEvent({type:'mouseMove',x,y,button:'left',modifiers:['leftButtonDown']}); await sleep(30); }
  wc.sendInputEvent({type:'mouseUp',x:t2.x,y:t2.y,button:'left',clickCount:1}); await sleep(500);
  const r={typ,imTitel,P:(await prim())===M, sel:await js(`String(getSelection())`), ds:await js(`window.__ds`), akt:await js(`document.activeElement.id||document.activeElement.tagName`), cnt:await js(`document.getElementById('ed-count').textContent`)};
  R('Skizze: Ziehen mit der Maus zeichnet, markiert nichts (PRIMARY unverändert, kein dragstart), Titel verliert den Fokus', typ&&imTitel&&r.P&&r.sel===''&&r.ds===0&&r.akt!=='f-title'&&r.cnt==='1 Strich', r);
  // Mittelklick auf die Fläche bei fokussiertem Titel: nichts eingefügt, kein Strich
  await js(`document.getElementById('f-title').focus(); true`); const vor=await js(`document.getElementById('f-title').value`); await clipboard.selection.writeText('mk-mitte-'+process.pid);
  const p2={x:c.x+Math.round(c.w*0.6),y:c.y+Math.round(c.h*0.6)}; wc.sendInputEvent({type:'mouseDown',x:p2.x,y:p2.y,button:'middle',clickCount:1}); wc.sendInputEvent({type:'mouseUp',x:p2.x,y:p2.y,button:'middle',clickCount:1}); await sleep(400);
  const nach=await js(`document.getElementById('f-title').value`), cnt2=await js(`document.getElementById('ed-count').textContent`);
  R('Skizze: Mittelklick auf die Fläche fügt nichts ein und zeichnet nicht', vor===nach&&cnt2==='1 Strich', {vor,nach,cnt2});
  await click('button[data-action="doneEditor"]'); await sleep(500);
  R('Skizze: gespeichert, Liste zeigt die Stift-Maske (sym-pen)', await until(`[...document.querySelectorAll('#entry-list .entry')].some(e=>e.textContent.includes('Huellen-Skizze')&&e.querySelector('.av').textContent===''&&e.querySelector('.av').classList.contains('sym-pen'))`,5000));
  // wieder öffnen, dann sperren: Puffer frei
  await js(`(()=>{ const e=[...document.querySelectorAll('#entry-list .entry')].find(e=>e.textContent.includes('Huellen-Skizze')); e.click(); return true; })()`); await sleep(500);
  const offen=await js(`document.getElementById('sk-canvas').width>0`); await js(`App.lock(); true`); await sleep(400);
  const w=await js(`document.getElementById('sk-canvas').width+'x'+document.getElementById('sk-canvas').height`);
  R('Skizze: Sperren gibt den Puffer frei (0×0)', offen&&w==='0x0'&&await js(visible('screen-lock')), {offen,w});
  await clipboard.selection.clear();
}
// v1.14 (Release-Audit run-12 b-1 MITTEL, Probe von Prüfer B übernommen): Markieren bis an den unteren Rand des Notizfelds, Maus ruht — Chromium rollt nach und
// lässt die Markierung ohne Eingabeereignis wachsen; PRIMARY behielt den Stand der letzten Mausbewegung, die Meldung den Endstand, nichts wurde gelöscht.
// Seit v1.14 setzt die App im mouseup die Markierung neu (reselect) → PRIMARY = Endstand, Frist und Sperre löschen ihn.
async function nachrollen(){
  const wc=win.webContents, G='GEHEIM-'+process.pid, M='mk-nachrollen-'+process.pid, REST=40;
  const mouse=(type,x,y,o={})=>wc.sendInputEvent({type,x:Math.round(x),y:Math.round(y),button:o.button||'left',clickCount:o.cc||1,...(o.mod?{modifiers:o.mod}:{})});
  const cnt=t=>(t.match(new RegExp(G,'g'))||[]).length;
  const leer=async(ms=2500)=>{ const t0=Date.now(); let ok=false; while(Date.now()-t0<ms&&!(ok=(await prim())==='')) await sleep(100); return ok; };
  R('Nachrollen: Sperrbildschirm', await until(visible('screen-lock'),15000));
  await ensureFocus(); await fill('lock-pass',PP); await click('#unlock-btn'); R('Nachrollen: entsperrt', await until(visible('screen-app')));
  await js(`App.setAutolock('0'); true`); await sleep(300);
  const lines=Array.from({length:150},(_,i)=>'Zeile '+i+' '+G+' text').join('\n');
  await click('button[data-action="newEntry"]'); await sleep(300); await fill('f-title','Lang-Feld'); await fill('f-body',lines); await sleep(300); await click('button[data-action="doneEditor"]'); await sleep(600);
  for(const [off,hold] of [[1,3000],[3,3000]]){
    await js(`(()=>{ const e=[...document.querySelectorAll('#entry-list .entry')].find(e=>e.textContent.includes('Lang-Feld')); e.click(); return true; })()`); await sleep(400);
    // Markierung des vorigen Durchgangs aufheben: Drücken IN markierten Text und Bewegen startet in Chromium ein Ziehen-und-Ablegen statt einer neuen Markierung
    // (ohne Fix sperrte der Test dazwischen, das räumte sie weg). Klick OHNE Bewegung prüft der Schritt markklick (run-12 b2-1).
    const f=await js(`(()=>{ const t=document.getElementById('f-body'); t.setSelectionRange(0,0); t.scrollIntoView({block:'nearest'}); t.scrollTop=t.scrollHeight-t.clientHeight-${REST}; const b=t.getBoundingClientRect(); return {x:b.left,y:b.top,w:b.width,h:b.height,top:t.scrollTop,leer:t.selectionStart===t.selectionEnd}; })()`);
    await clipboard.selection.writeText(M); await ensureFocus();
    const a={x:f.x+30,y:f.y+40}, z={x:f.x+f.w/2,y:f.y+f.h-off};
    mouse('mouseDown',a.x,a.y); for(let i=1;i<=14;i++){ mouse('mouseMove',a.x+(z.x-a.x)*i/14,a.y+(z.y-a.y)*i/14,{mod:['leftButtonDown']}); await sleep(30); }
    await sleep(120); const y0=await js(`document.getElementById('f-body').scrollTop`); await sleep(hold); const y1=await js(`document.getElementById('f-body').scrollTop`);
    mouse('mouseUp',z.x,z.y); await sleep(700);
    const p=await prim(), sel=await js(`(()=>{ const t=document.getElementById('f-body'); return t.value.substring(t.selectionStart,t.selectionEnd); })()`);
    // Vorbedingung: markiert und nachgerollt — gemessen am Rollstand VOR dem Drücken (f.top); y0 kommt 120 ms nach dem Ziehen, bis dahin ist das Feld oft schon unten
    const vorb=f.leer&&p!==M&&cnt(sel)>0&&y1>f.top;
    await js('AlienDesktop.clip.clear()'); const weg=await leer();
    R(`Nachrollen im Notizfeld (Rand-${off}, Maus ruht ${hold} ms): PRIMARY = Endstand, nach dem Löschen leer`, vorb&&p===sel&&weg, {vorb,gleich:p===sel,weg,scroll:[f.top,y0,y1],primLen:p.length,selLen:sel.length,primMarker:cnt(p),selMarker:cnt(sel)});
    if(!weg){ await js('App.lock(); true'); await sleep(1000); await ensureFocus(); await fill('lock-pass',PP); await click('#unlock-btn'); await until(visible('screen-app'),60000); await sleep(300); }
    await clipboard.selection.clear(); }
}
// v1.14 (Release-Audit run-12 b2-1, Rückschritt aus dem Fix b-1; Proben von Prüfer B2 übernommen): ein Klick IN eine Markierung hebt sie auf (Cursor an die
// Klickstelle), ein danach getipptes Zeichen überschreibt nichts — Notizfeld (gezogen, Doppelklick), Titel, Markdown-Ansicht. reselect nur nach einem Ziehen.
const mouseOf2=wc=>(type,x,y,o={})=>wc.sendInputEvent({type,x:Math.round(x),y:Math.round(y),button:o.button||'left',clickCount:o.cc||1,...(o.mod?{modifiers:o.mod}:{})});
const key2=(wc,k,mod)=>{ wc.sendInputEvent({type:'keyDown',keyCode:k,...(mod?{modifiers:mod}:{})}); if(!mod||!mod.includes('control')) wc.sendInputEvent({type:'char',keyCode:k,...(mod?{modifiers:mod}:{})}); wc.sendInputEvent({type:'keyUp',keyCode:k,...(mod?{modifiers:mod}:{})}); };
const openByTitle=t=>js(`(()=>{ const e=[...document.querySelectorAll('#entry-list .entry')].find(e=>e.textContent.includes(${JSON.stringify(t)})); if(!e) return false; e.click(); return true; })()`);
const fsel=id=>js(`(()=>{ const t=document.getElementById(${JSON.stringify(id)}); return {s:t.selectionStart,e:t.selectionEnd,d:t.selectionDirection,akt:document.activeElement&&document.activeElement.id,v:t.value}; })()`);
const caretXY=(id,pos)=>js(`(()=>{ const n=document.getElementById(${JSON.stringify(id)}), cs=getComputedStyle(n), d=document.createElement('div');
  ['fontFamily','fontSize','fontWeight','letterSpacing','lineHeight','wordBreak','overflowWrap','tabSize','paddingTop','paddingLeft','paddingRight','borderTopWidth','borderLeftWidth'].forEach(k=>d.style[k]=cs[k]);
  Object.assign(d.style,{position:'absolute',visibility:'hidden',whiteSpace:n.tagName==='TEXTAREA'?'pre-wrap':'pre',boxSizing:'content-box',width:(n.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight))+'px',left:'0',top:'0'});
  d.textContent=n.value.slice(0,${pos}); const m=document.createElement('span'); m.textContent=n.value.slice(${pos},${pos}+1)||'.'; d.appendChild(m); document.body.appendChild(d);
  const b=n.getBoundingClientRect(), x=b.left+parseFloat(cs.borderLeftWidth)+m.offsetLeft+m.offsetWidth/2-n.scrollLeft, y=b.top+parseFloat(cs.borderTopWidth)+m.offsetTop+m.offsetHeight/2-n.scrollTop; d.remove(); return {x,y}; })()`);
async function markklick(){
  const wc=win.webContents, mouse=mouseOf2(wc), G='Klick-'+process.pid;
  R('Sperrbildschirm', await until(visible('screen-lock'),15000));
  await ensureFocus(); await fill('lock-pass',PP); await click('#unlock-btn'); if(!(await until(visible('screen-app')))){ R('entsperrt',false); return; }
  await js(`App.setAutolock('0'); true`); await sleep(300);
  const body='alpha beta gamma delta epsilon zeta eta theta iota kappa lambda my ny xi omikron '+G;
  await click('button[data-action="newEntry"]'); await sleep(300); await fill('f-title','Titel-alpha-beta-gamma-delta'); await fill('f-body',body); await sleep(300); await click('button[data-action="doneEditor"]'); await sleep(600);
  for(const [art,wie] of [['Ziehen','drag'],['Doppelklick','dbl']]){
    await openByTitle('Titel-alpha'); await sleep(400);
    await js(`(()=>{ const t=document.getElementById('f-body'); t.focus(); t.setSelectionRange(0,0); t.scrollTop=0; return true; })()`); await sleep(150);
    await clipboard.selection.clear(); await ensureFocus();
    const i0=body.indexOf('beta'), i1=body.indexOf('delta')+5;
    const a=await caretXY('f-body',i0), z=await caretXY('f-body',i1-1);
    if(wie==='drag'){ mouse('mouseDown',a.x-3,a.y); for(let i=1;i<=8;i++){ mouse('mouseMove',a.x-3+(z.x+4-(a.x-3))*i/8,a.y,{mod:['leftButtonDown']}); await sleep(30); } mouse('mouseUp',z.x+4,z.y); }
    else { mouse('mouseDown',a.x,a.y,{cc:1}); mouse('mouseUp',a.x,a.y,{cc:1}); mouse('mouseDown',a.x,a.y,{cc:2}); mouse('mouseUp',a.x,a.y,{cc:2}); }
    await sleep(400); const s1=await fsel('f-body'); const p1=await prim();
    // Klick mitten in die Markierung (andere Stelle als das Drücken eben, Abstand > Doppelklick-Zeit)
    await sleep(900); const mid=await caretXY('f-body',wie==='drag'?body.indexOf('gamma')+2:i0+2);
    mouse('mouseDown',mid.x,mid.y,{cc:1}); await sleep(60); mouse('mouseUp',mid.x,mid.y,{cc:1}); await sleep(400);
    const s2=await fsel('f-body');
    const collapsed=s2.s===s2.e;
    R(`Notizfeld, ${art} markiert, Klick hinein: Markierung aufgehoben`, s1.s<s1.e&&collapsed, {vorher:[s1.s,s1.e,s1.d,s1.akt], primGleich:p1===body.slice(s1.s,s1.e), nachher:[s2.s,s2.e,s2.d,s2.akt]});
    key2(wc,'X'); await sleep(300); const s3=await fsel('f-body');
    const lost=body.length-(s3.v.length-1);
    R(`  → ein Zeichen getippt: kein markierter Text überschrieben`, lost===0, {laengeVorher:body.length, laengeNachher:s3.v.length, verloren:lost, umgebung:JSON.stringify(s3.v.slice(Math.max(0,s2.s-6),s2.s+8))});
    await click('button[data-action="doneEditor"]'); await sleep(500);
    // Text zurücksetzen
    await openByTitle('Titel-alpha'); await sleep(300); await fill('f-body',body); await sleep(200); await click('button[data-action="doneEditor"]'); await sleep(500);
  }
  // Titel-Feld (einzeilig)
  { await openByTitle('Titel-alpha'); await sleep(400); const T=await js(`document.getElementById('f-title').value`);
    await clipboard.selection.clear(); await ensureFocus();
    const i0=T.indexOf('alpha'), i1=T.indexOf('gamma')+5; const a=await caretXY('f-title',i0), z=await caretXY('f-title',i1-1);
    mouse('mouseDown',a.x-3,a.y); for(let i=1;i<=8;i++){ mouse('mouseMove',a.x-3+(z.x+4-(a.x-3))*i/8,a.y,{mod:['leftButtonDown']}); await sleep(30); } mouse('mouseUp',z.x+4,z.y); await sleep(400);
    const s1=await fsel('f-title'); await sleep(900); const mid=await caretXY('f-title',T.indexOf('beta')+2);
    mouse('mouseDown',mid.x,mid.y,{cc:1}); await sleep(60); mouse('mouseUp',mid.x,mid.y,{cc:1}); await sleep(400); const s2=await fsel('f-title');
    R('Titelfeld, Ziehen markiert, Klick hinein: Markierung aufgehoben', s1.s<s1.e&&s2.s===s2.e, {vorher:[s1.s,s1.e], nachher:[s2.s,s2.e,s2.akt]});
    await click('button[data-action="doneEditor"]'); await sleep(500); }
  // Markdown-Ansicht (Seiten-Markierung)
  { await openByTitle('Titel-alpha'); await sleep(300); await click('#f-md'); await sleep(400);
    const pos=async needle=>js(`(()=>{ const w=document.createTreeWalker(document.getElementById('md-view'),NodeFilter.SHOW_TEXT); let n; while((n=w.nextNode())){ const i=n.data.indexOf(${JSON.stringify(needle)}); if(i>=0){ const r=document.createRange(); r.setStart(n,i); r.setEnd(n,i+1); const b=r.getBoundingClientRect(); return {x:b.x+b.width/2,y:b.y+b.height/2}; } } return null; })()`);
    const a=await pos('beta'), z=await pos('delta'); await clipboard.selection.clear(); await ensureFocus();
    mouse('mouseDown',a.x-3,a.y); for(let i=1;i<=8;i++){ mouse('mouseMove',a.x-3+(z.x+30-(a.x-3))*i/8,a.y,{mod:['leftButtonDown']}); await sleep(30); } mouse('mouseUp',z.x+30,z.y); await sleep(400);
    const g1=await js(`String(getSelection())`); await sleep(900); const mid=await pos('gamma');
    mouse('mouseDown',mid.x,mid.y,{cc:1}); await sleep(60); mouse('mouseUp',mid.x,mid.y,{cc:1}); await sleep(400);
    const g2=await js(`({c:getSelection().isCollapsed,t:String(getSelection())})`);
    R('Markdown-Ansicht, Ziehen markiert, Klick hinein: Markierung aufgehoben', g1.length>0&&g2.c, {vorher:g1.length, nachher:g2});
    await js(`getSelection().removeAllRanges(); true`); await click('#f-md'); await sleep(300); await click('button[data-action="doneEditor"]'); await sleep(500); }
  await clipboard.selection.clear();
}

// v1.14 (run-12 b2-2): Sperre bei GEHALTENER Maustaste nach dem Nachrollen — per Strg+L, Zeitgeber (auch ohne Nachrollen) und Minimieren bei „sofort“; Gegenprobe
// erst loslassen, dann sperren. Nach der Sperre darf kein Notiztext in PRIMARY stehen (lock() meldet die offene Markierung, die Hülle merkt den älteren Stand).
async function sperrziehen(){
  const wc=win.webContents, mouse=mouseOf2(wc), G='GEHEIM-'+process.pid, M='mk-b2-'+process.pid, REST=40;
  const cnt=t=>(t.match(new RegExp(G,'g'))||[]).length;
  R('Sperrbildschirm', await until(visible('screen-lock'),15000));
  await ensureFocus(); await fill('lock-pass',PP); await click('#unlock-btn'); if(!(await until(visible('screen-app')))){ R('entsperrt',false); return; }
  await js(`App.setAutolock('0'); true`); await sleep(300);
  const lines=Array.from({length:150},(_,i)=>'Zeile '+i+' '+G+' text').join('\n');
  await click('button[data-action="newEntry"]'); await sleep(300); await fill('f-title','Lang-Feld'); await fill('f-body',lines); await sleep(300); await click('button[data-action="doneEditor"]'); await sleep(600);
  for(const wie of (process.env.AP_WIE||'strgL,timer,timerOhne,minimize,mouseup').split(',')){
    await openByTitle('Lang-Feld'); await sleep(400);
    const f=await js(`(()=>{ const t=document.getElementById('f-body'); t.setSelectionRange(0,0); t.scrollIntoView({block:'nearest'}); t.scrollTop=t.scrollHeight-t.clientHeight-${REST}; const b=t.getBoundingClientRect(); return {x:b.left,y:b.top,w:b.width,h:b.height,top:t.scrollTop}; })()`);
    await clipboard.selection.writeText(M); await ensureFocus();
    const a={x:f.x+30,y:f.y+40}, z={x:f.x+f.w/2,y:wie==='timerOhne'?f.y+f.h/2:f.y+f.h-1};
    if(wie==='minimize') await js(`App.setBgLock('0'); true`);
    mouse('mouseDown',a.x,a.y); for(let i=1;i<=14;i++){ mouse('mouseMove',a.x+(z.x-a.x)*i/14,a.y+(z.y-a.y)*i/14,{mod:['leftButtonDown']}); await sleep(30); }
    await sleep(120); const pDrag=await prim(); await sleep(2500); const sel=await js(`(()=>{ const t=document.getElementById('f-body'); return t.value.substring(t.selectionStart,t.selectionEnd); })()`);
    const pHold=await prim();
    if(wie==='strgL'){ wc.sendInputEvent({type:'keyDown',keyCode:'Control'}); wc.sendInputEvent({type:'keyDown',keyCode:'L',modifiers:['control']}); wc.sendInputEvent({type:'keyUp',keyCode:'L',modifiers:['control']}); wc.sendInputEvent({type:'keyUp',keyCode:'Control'}); }
    else if(wie==='timer'||wie==='timerOhne') await js(`setTimeout(()=>App.lock(),0); true`);
    else if(wie==='minimize'){ win.minimize(); await sleep(1500); win.restore(); await sleep(800); }
    else mouse('mouseUp',z.x,z.y);
    await sleep(1500);
    if(wie!=='mouseup') mouse('mouseUp',z.x,z.y,{});
    await sleep(800);
    const gesperrt=await js(visible('screen-lock'));
    if(wie==='mouseup'){ await js('App.lock(); true'); await sleep(1200); }
    const pEnd=await prim(); const weg=pEnd===''||pEnd===M;
    if(wie==='minimize') await js(`App.setBgLock('1800'); true`).catch(()=>{});
    R(`${wie==='timerOhne'?'OHNE Nachrollen (Mitte), ':'Nachrollen, '}dann ${wie==='strgL'?'Strg+L bei ruhender Maus':wie==='timer'||wie==='timerOhne'?'Sperre per Zeitgeber bei ruhender Maus':wie==='minimize'?'Minimieren (Hintergrund „sofort“) bei ruhender Maus':'Loslassen, dann Sperre (Gegenprobe)'}: nach der Sperre kein Notiztext in PRIMARY`, weg,
      {gesperrt, primNachZug:pDrag.length, selBeiRuhe:sel.length, selMarker:cnt(sel), primBeiRuhe:pHold.length, primMarkerBeiRuhe:cnt(pHold), primNachSperre:pEnd.length, markerNachSperre:cnt(pEnd)});
    await clipboard.selection.clear();
    if(await js(visible('screen-lock'))){ await ensureFocus(); await fill('lock-pass',PP); await click('#unlock-btn'); await until(visible('screen-app'),60000); await sleep(400); }
  }
}

// v1.14 (Release-Audit run-12 b3-1/b3-2, Proben von Prüfer B3 übernommen): die Hülle liest PRIMARY nur bei eigenem Ziehen (peek).
// fremdanfang: eine FREMDE Auswahl, die Anfang/Ende/Wort/Zeichen der stehenden Markierung ist, bleibt nach einer Meldung (Taste) und Löschen bzw. Strg+L stehen.
// spiegel: ein zweiter Prozess (desktop/test/fremd-app) hält PRIMARY und wird per SIGSTOP angehalten; nach Strg+C spiegelt ein ansprechbarer fremder Prozess die
// Kopie nach PRIMARY (wie Klipper) — Frist, Strg+L und Beenden löschen sie trotzdem. PRIMARY wird dabei von AUSSEN gelesen (Lesungen im eigenen Prozess hängen mit).
const {spawn:spawn3}=require('child_process');
const keyNC3=(wc,k,mod)=>{ wc.sendInputEvent({type:'keyDown',keyCode:k,...(mod?{modifiers:mod}:{})}); wc.sendInputEvent({type:'keyUp',keyCode:k,...(mod?{modifiers:mod}:{})}); };
const strgL3=wc=>{ wc.sendInputEvent({type:'keyDown',keyCode:'Control'}); wc.sendInputEvent({type:'keyDown',keyCode:'L',modifiers:['control']}); wc.sendInputEvent({type:'keyUp',keyCode:'L',modifiers:['control']}); wc.sendInputEvent({type:'keyUp',keyCode:'Control'}); };
async function relock3(){ if(await js(visible('screen-lock'))){ await ensureFocus(); await fill('lock-pass',PP); await click('#unlock-btn'); await until(visible('screen-app'),60000); await sleep(400); } }
const leer3=async(ms=3000)=>{ const t0=Date.now(); let ok=false; while(Date.now()-t0<ms&&!(ok=(await prim())==='')) await sleep(100); return ok; };
const mdPos=needle=>js(`(()=>{ const w=document.createTreeWalker(document.getElementById('md-view'),NodeFilter.SHOW_TEXT); let n; while((n=w.nextNode())){ const i=n.data.indexOf(${JSON.stringify(needle)}); if(i>=0){ const r=document.createRange(); r.setStart(n,i); r.setEnd(n,i+1); const b=r.getBoundingClientRect(); return {x:b.x+b.width/2,y:b.y+b.height/2}; } } return null; })()`);
async function fremdanfang(){
  const wc=win.webContents, mouse=mouseOf2(wc), G='GEHEIM-'+process.pid;
  R('Sperrbildschirm', await until(visible('screen-lock'),15000));
  await ensureFocus(); await fill('lock-pass',PP); await click('#unlock-btn'); if(!(await until(visible('screen-app')))){ R('entsperrt',false); return; }
  await js(`App.setAutolock('0'); true`); await sleep(300);
  const lines=Array.from({length:12},(_,i)=>'Zeile '+i+' '+G+' text').join('\n');
  await click('button[data-action="newEntry"]'); await sleep(300); await fill('f-title','Peek'); await fill('f-body',lines); await sleep(300); await click('button[data-action="doneEditor"]'); await sleep(600);
  for(const v of (process.env.AP_V||'wort:frist,zeichen:frist,ende:frist,zeile:frist,wort:sperre,unbezogen:frist').split(',')){ const [art,wann]=v.split(':');
    await openByTitle('Peek'); await sleep(400);
    await js(`(()=>{ const t=document.getElementById('f-body'); t.focus(); t.setSelectionRange(0,0); t.scrollTop=0; return true; })()`); await sleep(150);
    await clipboard.selection.clear(); await ensureFocus();
    const i0=lines.indexOf('Zeile 1 '), i1=lines.indexOf('Zeile 3 ')+9;
    const a=await caretXY('f-body',i0), z=await caretXY('f-body',i1);
    mouse('mouseDown',a.x-2,a.y); for(let i=1;i<=8;i++){ mouse('mouseMove',a.x-2+(z.x-(a.x-2))*i/8,a.y+(z.y-a.y)*i/8,{mod:['leftButtonDown']}); await sleep(30); } mouse('mouseUp',z.x,z.y); await sleep(600);
    const s=await fsel('f-body'); const S=s.v.slice(s.s,s.e); const pS=(await prim())===S;
    const F=art==='wort'?S.split(' ')[0]:art==='zeichen'?S[0]:art==='ende'?S.slice(-3):art==='zeile'?S.split('\n')[0]:'fremd-'+process.pid;
    await clipboard.selection.writeText(F); await sleep(200); const vorF=(await prim())===F;
    // Meldung auslösen ohne die Markierung zu ändern: Umschalt drücken/loslassen (keydown + keyup melden)
    keyNC3(wc,'Shift'); await sleep(600);
    let gesperrt=false;
    if(wann==='frist'){ await js('AlienDesktop.clip.clear()'); await sleep(800); }
    else { strgL3(wc); await sleep(1500); gesperrt=await js(visible('screen-lock')); }
    const pEnd=await prim();
    R(`fremde Auswahl = ${art} der Markierung, dann ${wann==='frist'?'Löschen (wie Frist)':'Strg+L'}: fremde Auswahl bleibt stehen`, pEnd===F, {F:JSON.stringify(F.length>12?F.slice(0,12)+'…':F), selLen:S.length, pS, vorF, gesperrt, primNachher:pEnd===F?'fremd':pEnd===''?'leer':'anders'});
    await clipboard.selection.clear();
    if(gesperrt) await relock3();
    else { await js(`(()=>{ const t=document.getElementById('f-body'); t.setSelectionRange(0,0); return true; })()`); await click('button[data-action="doneEditor"]'); await sleep(400); }
  }
}
let fremdPid=0;
const fremdAlle=[];
async function fremdStart(F,buf,name){
  const dir=path.join(__dirname,'fremd-app'), cfg=path.join(process.env.XDG_CONFIG_HOME||__dirname,'fremd'+(name||'')); fs.mkdirSync(cfg,{recursive:true});
  const pr=spawn3(process.execPath,['--no-sandbox',dir],{env:{...process.env,XDG_CONFIG_HOME:cfg,FREMD_TEXT:F,FREMD_BUF:buf||'selection',AP_STEP:''},stdio:['ignore','pipe','ignore']});
  fremdAlle.push(pr.pid); if(!name) fremdPid=pr.pid; let own=false; pr.stdout.on('data',d=>{ if(String(d).includes('OWN')) own=true; });
  for(let i=0;i<100&&!own;i++) await sleep(100);
  return own; }
function fremdStop(){ try{ process.kill(fremdPid,'SIGSTOP'); return true; }catch(_){ return false; } }
function fremdEnde(){ for(const p of fremdAlle.splice(0)){ try{ process.kill(p,'SIGCONT'); }catch(_){} try{ process.kill(p,'SIGTERM'); }catch(_){} } fremdPid=0; }
process.on('exit',fremdEnde);
function lies(G){ return new Promise(res=>{ const dir=path.join(__dirname,'fremd-app'), cfg=path.join(process.env.XDG_CONFIG_HOME||__dirname,'fremdR'); fs.mkdirSync(cfg,{recursive:true});
  const pr=spawn3(process.execPath,['--no-sandbox',dir],{env:{...process.env,XDG_CONFIG_HOME:cfg,FREMD_MODE:'read',FREMD_MARK:G,AP_STEP:''},stdio:['ignore','pipe','ignore']});
  let out=''; pr.stdout.on('data',d=>out+=d); const k=setTimeout(()=>{ try{ pr.kill('SIGKILL'); }catch(_){} },8000);
  pr.on('exit',()=>{ clearTimeout(k); const m=out.match(/READ (\{.*\})/); res(m?JSON.parse(m[1]):{fehler:true}); }); }); }
async function spiegel(){
  const wc=win.webContents, mouse=mouseOf2(wc), G='GEHEIM-'+process.pid, F='fremd-haengt-'+process.pid, N=Number(process.env.AP_N||3);
  R('Sperrbildschirm', await until(visible('screen-lock'),15000));
  await ensureFocus(); await fill('lock-pass',PP); await click('#unlock-btn'); if(!(await until(visible('screen-app')))){ R('entsperrt',false); return; }
  await js(`App.setAutolock('0'); true`); await sleep(300);
  const body=Array.from({length:10},(_,i)=>'Absatz '+i+' '+G+' text.').join('\n\n');
  // Titel je Prozess eindeutig (v1.15, Pass run-13 Punkt 9): [2p] und [2q] laufen auf derselben Datei — openByTitle fand sonst die Notiz des vorigen Prozesses
  // (fremder Marker → „Vorbedingungen“ rot, sah aus wie Wackeln)
  const TS='Spiegel-'+process.pid;
  await click('button[data-action="newEntry"]'); await sleep(300); await fill('f-title',TS); await fill('f-body',body); await sleep(200); await click('#f-md'); await sleep(300); await click('button[data-action="doneEditor"]'); await sleep(600);
  await openByTitle(TS); await sleep(500); await ensureFocus();
  { const a=await mdPos('Absatz 1 '), z=await mdPos('Absatz 2 '); mouse('mouseDown',a.x-4,a.y); for(let i=1;i<=8;i++){ mouse('mouseMove',a.x-4+(z.x+60-(a.x-4))*i/8,a.y+(z.y-a.y)*i/8,{mod:['leftButtonDown']}); await sleep(30); } mouse('mouseUp',z.x+60,z.y); }
  await sleep(500); const S=await js(`String(getSelection())`); const pS=(await prim())===S;
  const own=await fremdStart(F,'selection'); await sleep(300); const vorF=(await prim())===F; fremdStop(); await sleep(200);
  if(process.env.AP_VOR==='clear'){ await Promise.race([js('AlienDesktop.clip.clear()'),sleep(3000)]); }   // Gegenprobe: ein LÖSCHEN (Frist) während des Hängens statt Meldungen
  // run-12 r4-1: statt Tasten ein Klick mit 1 px Zittern IN die Markierung (ändert sie nicht → kein PRIMARY-Lesen beim hängenden Besitzer)
  else if(process.env.AP_VOR==='zitter'){ const m=await mdPos('Absatz 1 '); mouse('mouseDown',m.x+20,m.y); await sleep(40); mouse('mouseMove',m.x+21,m.y,{mod:['leftButtonDown']}); await sleep(40); mouse('mouseUp',m.x+21,m.y); }
  else for(let i=0;i<N;i++){ keyNC3(wc,'Down'); await sleep(40); }
  await sleep(400);
  // Kopieren (Strg+C auf der Markierung → Brücke → CLIPBOARD, eigener Besitz)
  wc.sendInputEvent({type:'keyDown',keyCode:'Control'}); wc.sendInputEvent({type:'keyDown',keyCode:'C',modifiers:['control']}); wc.sendInputEvent({type:'keyUp',keyCode:'C',modifiers:['control']}); wc.sendInputEvent({type:'keyUp',keyCode:'Control'});
  await sleep(600); const rc=()=>Promise.race([clipboard.readText(),sleep(3000).then(()=>'HAENGT')]); const kop0=await rc(); const kop=kop0===S;
  // Klipper-Spiegel nachstellen: ein ANSPRECHBARER fremder Prozess übernimmt PRIMARY mit dem kopierten Text
  const okQ=await fremdStart(S,'selection','Q'); await sleep(500);
  const r0=await lies(G);
  const tc=Date.now(); await Promise.race([js('AlienDesktop.clip.clear()'),sleep(6000)]); const clearMs=Date.now()-tc; await sleep(2500);
  const r1=await lies(G); const c1r=await rc(); const c1=c1r===S;
  strgL3(wc); await sleep(3000); const r2=await lies(G); const gesperrt=await js(visible('screen-lock'));
  R('Vorbedingungen', own&&vorF&&pS&&kop&&okQ&&r0.mark>0, {own,vorF,pS,kop,kopHaengt:kop0==='HAENGT',okQ,spiegelVorher:r0});
  R('Kopie aus CLIPBOARD gelöscht (Frist)', !c1, {c1, eigenesClipboardLesenHaengt:c1r==='HAENGT'});
  R('gespiegelte Kopie in PRIMARY nach dem Löschen (Frist) weg', r1.mark===0, {r1,clearMs});
  R('gespiegelte Kopie in PRIMARY nach Strg+L weg', r2.mark===0, {r2,gesperrt});
  const t0=Date.now();
  app.on('will-quit',ev=>{ ev.preventDefault(); const ms=Date.now()-t0; (async()=>{ const r3=await lies(G);
    R('gespiegelte Kopie in PRIMARY beim Prozessende weg', r3.mark===0, {r3,ms});
    await fremdEndeWartM(); R('Schritt vollständig',true); app.exit(0); })(); });   // v1.15: auf das Ende der fremd-app warten (sonst blieben Reste)
  app.quit();
}

// v1.15 (Querfunde Alien Pass v1.23 run-13 a-1/r2a-1/r2a-2/na-1/na-2 = Notes-Tabelle run-13 P12/P19/P20/P26/P27): die Pass-Hüllen-Proben fokusklick, spiegelfeld,
// fremdknopf, gleichfeld, zurueck, zurnach, haltweg (Pass desktop/test/harness.cjs, dort verify-desktop [2t]–[2z]), an die Notes-Oberfläche angepasst: das lange
// einzeilige Feld (Pass #f-pass) ist hier #f-title, das Notizfeld (Pass #f-notes) #f-body, die Detailansicht (Pass #d-notes, Seitentext) die Markdown-Ansicht
// #md-view in der Editor-Spalte. #f-body hat am Desktop min-height 50vh — für die Pass-Höhen (120/200 px) wird sie im Test aufgehoben. Notizen je Prozess
// eindeutig benannt (Pass run-13 Punkt 9). Jede Probe meldet rot, wenn ihre Geste die Lage nicht herstellt (vorb im Ergebnis). Gegen v1.14 (selKey ohne
// Fokus-Abgleich, kein selLast, clearGateInputs vor der Meldung) rot, gegen v1.15 grün. Pass-Hilfsfunktionen mit Suffix M nur, wo Notes keine gleichwertige hat
// (mouseOf2, fsel, caretXY, leer3, relock3, strgL3, keyNC3, mdPos, fremdStart/fremdStop/fremdEnde/lies sind die Notes-Fassungen).
const strgCM=wc=>{ wc.sendInputEvent({type:'keyDown',keyCode:'Control'}); wc.sendInputEvent({type:'keyDown',keyCode:'C',modifiers:['control']}); wc.sendInputEvent({type:'keyUp',keyCode:'C',modifiers:['control']}); wc.sendInputEvent({type:'keyUp',keyCode:'Control'}); };
// Innenkante eines Feldes (l/r ohne Polster und Rahmen), Außenkante R, Zeilenmitte y
const boxM=id=>js(`(()=>{ const t=document.getElementById(${JSON.stringify(id)}); const b=t.getBoundingClientRect(), cs=getComputedStyle(t);
  const l=b.left+parseFloat(cs.paddingLeft)+parseFloat(cs.borderLeftWidth), r=b.right-parseFloat(cs.paddingRight)-parseFloat(cs.borderRightWidth);
  const y=t.tagName==='TEXTAREA'?b.top+parseFloat(cs.borderTopWidth)+parseFloat(cs.paddingTop)+8:b.top+b.height/2;
  return {l,r,R:b.right,y,w:b.width,ih:innerHeight,iw:innerWidth,sicht:b.width>0&&b.top>=0&&b.bottom<=innerHeight}; })()`);
const posM=(sel,zeigen)=>js(`(()=>{ const n=document.querySelector(${JSON.stringify(sel)}); if(!n) return null; ${zeigen?"n.scrollIntoView({block:'center'});":''} const b=n.getBoundingClientRect(); return {x:b.x+b.width/2,y:b.y+b.height/2}; })()`);
const lageM=feld=>js(`(()=>{ const g=getSelection(), t=document.getElementById(${JSON.stringify(feld)}); return {akt:document.activeElement&&(document.activeElement.id||document.activeElement.tagName), coll:g.rangeCount?g.getRangeAt(0).collapsed:null, f:[t.selectionStart,t.selectionEnd]}; })()`);
const ziehM=async(mouse,a,z,n,ms)=>{ mouse('mouseDown',a.x,a.y); for(let i=1;i<=n;i++){ mouse('mouseMove',a.x+(z.x-a.x)*i/n,a.y+(z.y-a.y)*i/n,{mod:['leftButtonDown']}); await sleep(ms); } };
// Klick mit 1 px Zittern (Drücken, 1 px Bewegung mit gehaltener Taste, Loslassen) bzw. ohne Bewegung
const klickM=async(mouse,k,zitter)=>{ mouse('mouseDown',k.x,k.y); await sleep(zitter?40:80); if(zitter){ mouse('mouseMove',k.x+1,k.y,{mod:['leftButtonDown']}); await sleep(40); } mouse('mouseUp',k.x+(zitter?1:0),k.y); };
// Ereigniszähler im Fenster: wie viele mousedown/mouseup/dragstart/mousemove mit Taste wirklich ankamen (Gesten-Nachweis für vorb); liefert die Zähler seit dem
// letzten Aufruf und setzt sie zurück
const instM=()=>js(`(()=>{ if(!window.__evM){ window.__evM={ds:0,md:0,mu:0,mmb:0}; document.addEventListener('dragstart',()=>{window.__evM.ds++;},true);
  document.addEventListener('mousedown',()=>{window.__evM.md++;},true); document.addEventListener('mouseup',()=>{window.__evM.mu++;},true);
  document.addEventListener('mousemove',e=>{ if(e.buttons&1) window.__evM.mmb++; },true); }
  const r=Object.assign({},window.__evM); window.__evM.ds=0; window.__evM.md=0; window.__evM.mu=0; window.__evM.mmb=0; return r; })()`);
// Vor app.exit auf das ENDE der fremd-app-Prozesse warten (Frist 3 s, Pass run-13 r2a-4): Mitglieder der eigenen Prozessgruppe (verify-desktop startet jeden
// Schritt per setsid) aus /proc, Feld pgrp, ohne Zombies, deren Befehlszeile auf /fremd-app endet. Ein Rest nach der Frist ist rot.
const pgrpM=d=>{ try{ const s=fs.readFileSync('/proc/'+d+'/stat','utf8'), f=s.slice(s.lastIndexOf(')')+2).split(' '); return f[0]==='Z'?-1:Number(f[2]); }catch(_){ return -1; } };
const fremdRestM=()=>{ const pg=pgrpM('self'), r=[]; if(pg<=0) return r;
  for(const d of fs.readdirSync('/proc')){ if(!/^[0-9]+$/.test(d)||Number(d)===process.pid||pgrpM(d)!==pg) continue;
    try{ if(fs.readFileSync('/proc/'+d+'/cmdline','utf8').split(String.fromCharCode(0)).some(x=>x.endsWith(path.sep+'fremd-app'))) r.push(Number(d)); }catch(_){} } return r; };
async function fremdEndeWartM(ms=3000){ fremdEnde(); const t0=Date.now(); let rest=fremdRestM(); while(rest.length&&Date.now()-t0<ms){ await sleep(100); rest=fremdRestM(); }
  R('fremd-app-Prozesse vor dem Ende des Prüfprogramms beendet (Pass run-13 r2a-4)', rest.length===0, {rest:rest.length,ms:Date.now()-t0}); }
async function unlockN(){ R('Sperrbildschirm', await until(visible('screen-lock'),15000)); await ensureFocus(); await fill('lock-pass',PP); await click('#unlock-btn');
  const ok=await until(visible('screen-app')); if(ok){ await js(`App.setAutolock('0'); true`); await sleep(300); } return ok; }
// neue Notiz im Editor (rechte Spalte) mit Titel und Text, ohne „Fertig“ (Autosave legt sie an)
async function formN(title,body){ await click('button[data-action="newEntry"]'); await sleep(400); await fill('f-title',title); await fill('f-body',body); await sleep(250); }
// Notiz mit Markdown-Ansicht anlegen (öffnet danach in #md-view) und in der Liste abwarten
async function saveMdN(title,body){ await formN(title,body); await click('#f-md'); await sleep(300); await click('button[data-action="doneEditor"]'); await sleep(300);
  return until(`[...document.querySelectorAll('#entry-list .entry .t')].some(n=>n.textContent===${JSON.stringify(title)})`,10000); }
async function openMdN(t){ if(!(await openByTitle(t))) return false; await sleep(400); return until(`${visible('md-view')}&&document.getElementById('md-view').textContent.length>0`,5000); }

// [2t] a-1 (c): Feld per Ziehen markiert → Klick auf ein Kästchen (Fokus dort, die Feld-Markierung bleibt, Seiten-Range zusammengeklappt) → Frist löscht PRIMARY →
// Klick mit 1 px Zittern IN die alte Markierung. v1.14 verglich die Seiten-Range (Drücken) mit [feld,s,e] (Loslassen) → „geändert“ → reselect schrieb die schon
// gelöschte Markierung wieder nach PRIMARY. Notes: #f-title (einzeilig, statt Pass f-pass/f-title) und #f-body; Kästchen #f-fav (in .ed-opts, nicht in .ed-head).
async function fokusklick(){
  const wc=win.webContents, mouse=mouseOf2(wc), PW='PWgeheim'+process.pid+'abcdefghijklmnopqrstuvwxyz0123456789', KN=process.env.AP_KNOPF||'#f-fav';
  if(!(await unlockN())){ R('entsperrt',false); return; }
  for(const feld of (process.env.AP_FELDER||'f-title,f-body').split(',')){
    await formN('Fokus-'+feld+'-'+process.pid,''); await fill(feld,PW); await sleep(150);
    await js(`(()=>{ const t=document.getElementById('${feld}'); t.scrollIntoView({block:'center'}); t.focus(); t.setSelectionRange(0,0); return true; })()`); await sleep(200);
    await clipboard.selection.clear(); await ensureFocus();
    let b=await boxM(feld); await ziehM(mouse,{x:b.l+2,y:b.y},{x:b.l+92,y:b.y},8,30); mouse('mouseUp',b.l+92,b.y); await sleep(500);
    const s1=await fsel(feld), T=s1.v.slice(s1.s,s1.e), p1=await prim();
    const k=await posM(KN,true); await sleep(150); mouse('mouseDown',k.x,k.y); mouse('mouseUp',k.x,k.y); await sleep(400);
    const nachKnopf=await lageM(feld);
    // wie Fristablauf
    await js('AlienDesktop.clip.clear()'); const weg=await leer3(); await sleep(400);
    await js(`document.getElementById('${feld}').scrollIntoView({block:'center'}); true`); await sleep(150);
    // Mitte der alten Markierung (l+2 … l+92)
    b=await boxM(feld); const m={x:b.l+2+45,y:b.y};
    const vorK=await lageM(feld);
    await klickM(mouse,m,true); await sleep(700);
    const p2=await prim(), s2=await fsel(feld);
    // Lage: Markierung stand in PRIMARY, Fokus auf dem Kästchen, das Feld behielt [s,e], PRIMARY nach der Frist leer, Markierung vor dem Zitter-Klick noch da
    const vorb=T.length>=8&&p1===T&&nachKnopf.akt===KN.slice(1)&&nachKnopf.f[0]===s1.s&&nachKnopf.f[1]===s1.e&&weg&&vorK.f[0]<vorK.f[1];
    R(`${feld}: markiert, Klick auf ${KN}, Frist, Klick mit 1 px Zittern IN die alte Markierung: die gelöschte Markierung kommt NICHT wieder nach PRIMARY`, vorb&&!p2.includes(T),
      {vorb,tLen:T.length,p1GleichT:p1===T,nachKnopf,weg,vorK:vorK.f,p2Len:p2.length,p2HatT:p2.includes(T),s2:[s2.s,s2.e,s2.akt]});
    { await js('App.lock(); true'); await sleep(1500); const pL=await prim();
      R(`  ${feld}: danach Sperre: PRIMARY leer`, pL==='', {nachLen:pL.length}); await relock3(); }
    await clipboard.selection.clear();
  }
}

// [2u] a-1 (a): wie [2p] spiegel, aber Markierung im Notizfeld (#f-body, Textfeld) und als Geste ein Klick mit 1 px Zittern auf ein Kästchen (Fokus wandert, die
// Feld-Markierung bleibt). v1.14: peek → die Hülle las PRIMARY am hängenden fremden Besitzer, die gespiegelte Kopie blieb nach Frist, Strg+L und Beenden.
// AP_FVOR=knopf (Vorgabe) | knopfstill | shift (Kontrollen). Nach fremdStop() liest dieser Prozess PRIMARY nicht mehr selbst (hinge), nur über lies().
async function spiegelfeld(){
  const wc=win.webContents, mouse=mouseOf2(wc), G='GEHEIM-'+process.pid, F='fremd-haengt-'+process.pid, KN=process.env.AP_KNOPF||'#f-fav', VOR=process.env.AP_FVOR||'knopf';
  if(!(await unlockN())){ R('entsperrt',false); fremdEnde(); R('Schritt vollständig',true); app.exit(0); return; }
  const body=Array.from({length:10},(_,i)=>'Absatz '+i+' '+G+' text.').join('\n');
  await formN('SpiegelFeld-'+process.pid,body);
  await js(`(()=>{ const t=document.getElementById('f-body'); t.style.minHeight='0'; t.style.height='200px'; t.scrollIntoView({block:'center'}); t.focus(); t.setSelectionRange(0,0); t.scrollTop=0; return true; })()`); await sleep(200);
  await clipboard.selection.clear(); await ensureFocus();
  const i0=body.indexOf('Absatz 1 '), i1=body.indexOf('Absatz 2 ')+9; const a=await caretXY('f-body',i0), z=await caretXY('f-body',i1);
  await ziehM(mouse,{x:a.x-2,y:a.y},z,8,30); mouse('mouseUp',z.x,z.y); await sleep(600);
  const s=await fsel('f-body'); const S=s.v.slice(s.s,s.e); const pS=(await prim())===S;
  const k=await posM(KN,false), kSicht=await js(`innerHeight`);
  const own=await fremdStart(F,'selection'); await sleep(300); const vorF=(await prim())===F; fremdStop(); await sleep(200);
  if(VOR==='knopf'||VOR==='knopfstill') await klickM(mouse,k,VOR==='knopf'); else keyNC3(wc,'Shift');
  await sleep(400);
  const nachVor=await lageM('f-body');
  strgCM(wc);
  await sleep(600); const rc=()=>Promise.race([clipboard.readText(),sleep(3000).then(()=>'HAENGT')]); const kop0=await rc(); const kop=kop0===S;
  const okQ=await fremdStart(S,'selection','Q'); await sleep(500);
  const r0=await lies(G);
  const tc=Date.now(); await Promise.race([js('AlienDesktop.clip.clear()'),sleep(6000)]); const clearMs=Date.now()-tc; await sleep(2500);
  const r1=await lies(G); const c1r=await rc(); const c1=c1r===S;
  strgL3(wc); await sleep(3000); const r2=await lies(G); const gesperrt=await js(visible('screen-lock'));
  // Lage (a-1): Fokus nach der Geste auf dem Kästchen, die Feld-Markierung steht noch (bei shift bleibt der Fokus im Feld)
  const lage=VOR==='shift'?nachVor.akt==='f-body':nachVor.akt===KN.slice(1)&&nachVor.f[0]===s.s&&nachVor.f[1]===s.e;
  R('Vorbedingungen ('+VOR+')', own&&vorF&&pS&&lage&&kop&&okQ&&r0.mark>0, {own,vorF,pS,lage,kop,kopHaengt:kop0==="HAENGT",okQ,spiegelVorher:r0,nachVor,knopf:[Math.round(k.x),Math.round(k.y),kSicht],kopLen:String(kop0).length,sLen:S.length});
  R('Kopie aus CLIPBOARD gelöscht (Frist)', !c1, {c1, eigenesClipboardLesenHaengt:c1r==='HAENGT'});
  R('gespiegelte Kopie in PRIMARY nach dem Löschen (Frist) weg', r1.mark===0, {r1,clearMs});
  R('gespiegelte Kopie in PRIMARY nach Strg+L weg', r2.mark===0, {r2,gesperrt});
  const t0=Date.now();
  app.on('will-quit',ev=>{ ev.preventDefault(); const ms=Date.now()-t0; (async()=>{ const r3=await lies(G);
    R('gespiegelte Kopie in PRIMARY beim Prozessende weg', r3.mark===0, {r3,ms});
    await fremdEndeWartM(); R('Schritt vollständig',true); app.exit(0); })(); });
  app.quit();
}

// [2v] a-1 (b): wie [2o] fremdanfang (fremde Auswahl = erstes Wort der Feld-Markierung in #f-body), Geste = Klick auf ein Kästchen mit/ohne 1 px Zittern, dann
// Löschen (wie Frist). v1.14: peek beim Zitter-Klick → die Hülle merkte den Hash der fremden Auswahl und löschte sie. AP_KV=knopf,knopfstill,knopf (Vorgabe)
async function fremdknopf(){
  const wc=win.webContents, mouse=mouseOf2(wc), G='GEHEIM-'+process.pid, KN=process.env.AP_KNOPF||'#f-fav';
  if(!(await unlockN())){ R('entsperrt',false); return; }
  const lines=Array.from({length:12},(_,i)=>'Zeile '+i+' '+G+' text').join('\n');
  let nr=0;
  for(const v of (process.env.AP_KV||'knopf,knopfstill,knopf').split(',')){
    await formN('FremdKnopf-'+(++nr)+'-'+process.pid,lines);
    await js(`(()=>{ const t=document.getElementById('f-body'); t.style.minHeight='0'; t.style.height='200px'; t.scrollIntoView({block:'center'}); t.focus(); t.setSelectionRange(0,0); t.scrollTop=0; return true; })()`); await sleep(150);
    await clipboard.selection.clear(); await ensureFocus();
    const i0=lines.indexOf('Zeile 1 '), i1=lines.indexOf('Zeile 3 ')+9; const a=await caretXY('f-body',i0), z=await caretXY('f-body',i1);
    await ziehM(mouse,{x:a.x-2,y:a.y},z,8,30); mouse('mouseUp',z.x,z.y); await sleep(600);
    const s=await fsel('f-body'); const S=s.v.slice(s.s,s.e); const pS=(await prim())===S; const F=S.split(' ')[0];
    await clipboard.selection.writeText(F); await sleep(200); const vorF=(await prim())===F;
    const k=await posM(KN,false); await klickM(mouse,k,v==='knopf');
    await sleep(600); const nach=await lageM('f-body');
    await js('AlienDesktop.clip.clear()'); await sleep(800); const pEnd=await prim();
    // Lage: Fokus auf dem Kästchen, Feld-Markierung steht noch
    const vorb=pS&&vorF&&F.length>0&&nach.akt===KN.slice(1)&&nach.f[0]===s.s&&nach.f[1]===s.e;
    R(`fremde Auswahl = erstes Wort der Feld-Markierung, Klick auf ${KN} ${v==='knopf'?'mit 1 px Zittern':'ohne Bewegung'}, Löschen: fremde Auswahl bleibt stehen`, vorb&&pEnd===F,
      {vorb,pS,vorF,nach,Flen:F.length,primNachher:pEnd===F?'fremd':pEnd===''?'leer':'anders'});
    await clipboard.selection.clear();
  }
}

// [2w] Pass run-13 r2a-1 (Rückschritt durch den a-1-Fix allein): Feld B hat eine VERDECKTE Vollmarkierung [0,len] (focus()+select() wie Tab-Fokus/Strg+A), danach
// liegt der Fokus in Feld A (Klick). PRIMARY gelöscht (wie Frist). Dann in B vom Anfang in Stufen bis hinter den Rand ziehen, Maus ruht, Chromium rollt bis ans
// Ende: der Endstand ist wieder [0,len] = der BEIM DRÜCKEN gemerkte Stand von B → ohne Neu-Merken beim ersten mousemove „nicht geändert“, kein reselect, kein peek,
// PRIMARY hinkte hinterher (Pass: 135 von 157 Zeichen Passwort-Klartext nach Frist UND Sperre). v1.14 (selKey: Seiten-Range beim Drücken gegen [feld,s,e]) sah
// zufällig „geändert“ — gegen v1.14 bleibt diese Probe darum grün; sie ist der Wächter gegen den Rückbau des Nachdrucks (Mutant), nicht gegen v1.14.
// AP_GLV=titel:feld,body:feld (Vorgabe; B=#f-title mit A=#f-body bzw. B=#f-body mit A=#f-title, AP_GLA setzt A fest); titel:knopf/titel:tab sind Kontrollen.
async function gleichfeld(){
  const wc=win.webContents, mouse=mouseOf2(wc), G='E'+process.pid, M='mk-gl-'+process.pid;
  const cnt=t=>(t.match(new RegExp(G,'g'))||[]).length;
  if(!(await unlockN())){ R('entsperrt',false); return; }
  await instM();
  for(const v of (process.env.AP_GLV||'titel:feld,body:feld').split(',')){ const [wo,wie]=v.split(':');
    const feld=wo==='titel'?'f-title':'f-body', T=`document.getElementById('${feld}')`, A=process.env.AP_GLA||(wo==='titel'?'f-body':'f-title');
    const n=Number(process.env.AP_GLN||(wo==='titel'?14:30));
    const val=wo==='titel'?Array.from({length:n},(_,i)=>G+'x'+i).join('-'):Array.from({length:n},(_,i)=>'Zeile '+i+' '+G+' text').join('\n');
    await formN('Gleich-'+wo+'-'+wie+'-'+process.pid,wo==='body'?val:''); if(wo==='titel') await fill('f-title',val); await sleep(200);
    // PRIMARY vorher leeren (seit v1.16, Querfund Sachwert-Tresor v3.12 Phase 1b Punkt 3): das select() per Skript schreibt PRIMARY nicht immer — eine fremde
    // Auswahl (z. B. im Terminal) bliebe stehen, weg0 wäre falsch rot bzw. die Vorbedingung schwankte (Grundlauf run-14: vorb:false in [2w])
    await clipboard.selection.clear(); await sleep(150);
    // (1) B ganz markieren (wie Fokus per Tab bzw. Strg+A im Feld)
    await js(`(()=>{ const t=${T}; ${wo==='body'?"t.style.minHeight='0'; t.style.height='120px';":''} t.scrollIntoView({block:'center'}); t.focus(); t.select(); return true; })()`); await sleep(400);
    const s0=await fsel(feld);
    await ensureFocus();
    // (2) Fokus woandershin: Klick in Feld A bzw. auf das Kästchen, oder Tab
    if(wie==='feld'||wie==='knopf'){ const k=await posM(wie==='feld'?'#'+A:'#f-fav',true); await sleep(200); mouse('mouseDown',k.x,k.y); await sleep(60); mouse('mouseUp',k.x,k.y); }
    else if(wie==='tab') keyNC3(wc,'Tab');
    await sleep(500);
    const nach=await lageM(feld);
    // (3) wie Fristablauf: löschen, dann eigener Marker in PRIMARY
    await js('AlienDesktop.clip.clear()'); const weg0=await leer3(); await clipboard.selection.writeText(M); await sleep(200);
    await js(`(()=>{ const t=${T}; t.scrollIntoView({block:'center'}); t.scrollLeft=0; t.scrollTop=0; return true; })()`); await sleep(250);
    await ensureFocus(); await instM();
    const b=await boxM(feld), bb=await js(`(()=>{ const r=${T}.getBoundingClientRect(); return {bottom:r.bottom,top:r.top}; })()`);
    const a={x:b.l+1,y:b.y};
    // (4) von der linken Innenkante (Position 0) in Stufen bis hinter den Rand ziehen, je bis die Markierung gewachsen ist (1-Hz-Bildtakt), Maus ruht bis [0,len]
    let stufen=0, rollt=false, z;
    mouse('mouseDown',a.x,a.y); await sleep(60);
    const nachDruck=await fsel(feld);
    if(wo==='titel'){ z={x:Math.min(b.R+40,b.iw-12),y:b.y};
      for(let i=1;i<=6;i++){ const e0=await js(`${T}.selectionEnd`); mouse('mouseMove',a.x+(b.r-8-a.x)*i/6,a.y,{mod:['leftButtonDown']}); if(await until(`${T}.selectionEnd>${e0}&&${T}.selectionStart===0`,2000)) stufen++; }
      mouse('mouseMove',z.x,a.y,{mod:['leftButtonDown']}); rollt=await until(`${T}.scrollLeft>0`,3000);
      for(let i=1;i<=6;i++){ mouse('mouseMove',Math.min(z.x+i*2,b.iw-2),a.y+(i%2),{mod:['leftButtonDown']}); await sleep(40); } z={x:Math.min(z.x+12,b.iw-2),y:a.y}; }
    else { z={x:b.l+60,y:Math.min(bb.bottom+25,b.ih-4)};
      for(let i=1;i<=5;i++){ const e0=await js(`${T}.selectionEnd`); mouse('mouseMove',a.x+(b.l+60-a.x)*i/5,a.y+(bb.bottom-10-a.y)*i/5,{mod:['leftButtonDown']}); if(await until(`${T}.selectionEnd>${e0}&&${T}.selectionStart===0`,2000)) stufen++; }
      mouse('mouseMove',z.x,z.y,{mod:['leftButtonDown']}); rollt=await until(`${T}.scrollTop>0`,3000);
      for(let i=1;i<=6;i++){ mouse('mouseMove',z.x+i,z.y+(i%2),{mod:['leftButtonDown']}); await sleep(40); } z={x:z.x+6,y:z.y}; }
    const ende=await until(`${T}.selectionStart===0&&${T}.selectionEnd===${T}.value.length`,Number(process.env.AP_GLWAIT||30000)); await sleep(400);
    const pR=await prim(), sR=await fsel(feld), selR=sR.v.slice(sR.s,sR.e);
    // (5) loslassen, (6) Frist, (7) Strg+L
    mouse('mouseUp',z.x,z.y); await sleep(800);
    const ev=await instM();
    const p=await prim(), s=await fsel(feld), sel=s.v.slice(s.s,s.e);
    await js('AlienDesktop.clip.clear()'); const weg=await leer3(); const pW=await prim();
    strgL3(wc); await sleep(1500); const gesperrt=await js(visible('screen-lock')); const pL=await prim();
    // Lage (r2a-1): B war ganz markiert und behielt [0,len] verdeckt, der Fokus lag woanders, PRIMARY war nach der Frist leer; das Drücken setzte einen Cursor
    // (kein Ziehen-und-Ablegen), das Ziehen schrieb PRIMARY (Marker weg, Text drin), der Endstand ist wieder [0,len], und PRIMARY hinkte bei ruhender Maus hinterher
    const len=s0.v.length;
    const vorb=s0.s===0&&s0.e===len&&nach.akt!==feld&&nach.f[0]===0&&nach.f[1]===len&&weg0&&nachDruck.s===nachDruck.e&&ev.ds===0&&ev.md===1&&ev.mu===1&&ev.mmb>=1
      &&cnt(pR)>0&&pR!==M&&ende&&selR.length===len&&cnt(selR)>cnt(pR)&&s.s===0&&s.e===len;
    R(`${feld}: verdeckt ganz markiert, Fokus per ${wie} weg, Frist, erneut vom Anfang bis zum Ende gezogen (Nachrollen bis ans Ende): PRIMARY = Endstand, nach Frist und Sperre leer`,
      vorb&&p===sel&&weg&&cnt(pL)===0,
      {vorb,s0:[s0.s,s0.e,len],nach,weg0,nachDruck:[nachDruck.s,nachDruck.e,nachDruck.akt],box:[Math.round(b.l),Math.round(b.R),b.iw],stufen,rollt,ende,ev,ruhe:{pLen:pR.length,pMarker:cnt(pR),selLen:selR.length,selMarker:cnt(selR)},
       pLen:p.length,pMarker:cnt(p),selLen:sel.length,gleich:p===sel,weg,nachFristMarker:cnt(pW),gesperrt,nachSperreLen:pL.length,nachSperreMarker:cnt(pL)});
    await clipboard.selection.clear(); await relock3();
  }
}

// [2x] Pass run-13 r2a-2 (in Notes seit v1.14 wie Pass v1.22): Markieren per Ziehen und — noch bei gedrückter Taste — zurück bis zur leeren Markierung
// (Abbrechen-Geste). Chromium legt jede nicht leere Markierung in PRIMARY und leert PRIMARY nicht, wenn sie zusammenklappt; v1.14 meldete beim Loslassen nur den
// leeren Endstand (report bricht bei '' ab) → der letzte nicht leere Stand blieb nach Frist UND Sperre stehen. Gesten wie im Pass-Fundbericht: Cursor auf 0 + Marker,
// in 4 Stufen ziehen bis PRIMARY Text hat, zurück (in einem Zug zum Anfangspunkt, vor den Feldanfang, oder in 12 Schritten je bis die Markierung geschrumpft
// ist), warten bis leer, loslassen, Frist, Strg+L. Kriterium: jeder Rest aus dem Feld-/Notiztext, auch 1 Zeichen.
// AP_ZV=<wo>:<wie>,… (wo: titel = #f-title, body = #f-body, md = #md-view, mdquer, search; wie: punkt, aussen, gebunden)
// mdquer (Pass „dquer“): in der Markdown-Ansicht von „Zeile 1“ nach oben in die Überschrift ziehen (Markierung über die Blockgrenze h2/p, die Überschrift in
// Großschrift per CSS), dann in einem Zug zurück. Eigene Lage: Selection- und Range-Text verschieden lang, PRIMARY vor dem Loslassen so lang wie der Selection-Text
// (lastText muss String(getSelection()) merken, nicht String(Range)).
async function zurueck(){
  const wc=win.webContents, mouse=mouseOf2(wc), G='Z'+process.pid, M='mk-zu-'+process.pid, TD='Zurueck-'+process.pid, TQ='ZurueckQuer-'+process.pid;
  const cnt=t=>(t.match(new RegExp(G,'g'))||[]).length;
  if(!(await unlockN())){ R('entsperrt',false); return; }
  await instM();
  // #f-title hat maxlength 200: der Titel-Wert bleibt darunter (18 Teile), die Suche nimmt den langen Wert wie Pass
  const lang=Array.from({length:40},(_,i)=>G+'x'+i).join('-'), kurz=Array.from({length:18},(_,i)=>G+'x'+i).join('-'), lines=Array.from({length:12},(_,i)=>'Zeile '+i+' '+G+' text').join('\n');
  const quer='# Kopf '+G+'\n\n'+lines;
  let gespeichert=false, gespQ=false;
  for(const v of (process.env.AP_ZV||'titel:punkt,titel:aussen,titel:gebunden,body:punkt,body:gebunden,md:punkt,md:gebunden,mdquer:punkt,search:aussen,search:gebunden').split(',')){ const [wo,wie]=v.split(':');
    let a, z, back, T=null, info={};
    if(wo==='mdquer'){ if(!gespQ){ R('Notiz mit Überschrift gespeichert ('+TQ+')', await saveMdN(TQ,quer)); gespQ=true; }
      if(!(await openMdN(TQ))){ R('Markdown-Ansicht offen',false); continue; }
      await js(`(()=>{ document.getElementById('md-view').scrollIntoView({block:'center'}); getSelection().removeAllRanges(); return true; })()`); await sleep(200);
      const q=await mdPos('Zeile 1 '), k=await mdPos('Kopf '); if(!q||!k){ R('mdquer: Zeile 1 und Überschrift gefunden',false); continue; } a={x:q.x+40,y:q.y}; z={x:k.x+20,y:k.y}; }
    else if(wo==='md'){ if(!gespeichert){ R('Notiz gespeichert ('+TD+')', await saveMdN(TD,lines)); gespeichert=true; }
      if(!(await openMdN(TD))){ R('Markdown-Ansicht offen',false); continue; }
      await js(`(()=>{ document.getElementById('md-view').scrollIntoView({block:'center'}); getSelection().removeAllRanges(); return true; })()`); await sleep(200);
      const q=await mdPos('Zeile 2 '), q2=await mdPos('Zeile 4 '); a={x:q.x-4,y:q.y}; z={x:q2.x+80,y:q2.y}; }
    else { const feld=wo==='titel'?'f-title':wo==='body'?'f-body':'search'; T=`document.getElementById('${feld}')`;
      if(wo==='search'){ await js(`App.tab('list'); true`); await sleep(300); await fill('search',lang); await sleep(200); }
      else { await formN('Zurueck-'+v+'-'+process.pid,wo==='body'?lines:''); if(wo==='titel') await fill('f-title',kurz); await sleep(200); }
      await js(`(()=>{ const t=${T}; ${wo==='body'?"t.style.minHeight='0'; t.style.height='200px';":''} t.scrollIntoView({block:'center'}); t.focus(); t.setSelectionRange(0,0); t.scrollLeft=0; t.scrollTop=0; return true; })()`); await sleep(250);
      const b=await boxM(feld); a={x:b.l+1,y:b.y};
      if(wo==='body'){ const c=await caretXY('f-body',lines.indexOf('Zeile 3 ')+4); z={x:c.x,y:c.y}; } else z={x:b.l+150,y:b.y};
      info.box=[Math.round(b.l),Math.round(b.r)]; }
    back=wie==='aussen'?{x:a.x-30,y:a.y}:{x:a.x,y:a.y};
    await clipboard.selection.writeText(M); await ensureFocus(); await instM();
    const L=T?`(${T}.selectionEnd-${T}.selectionStart)`:'String(getSelection()).length';
    // mdquer: Länge und Umbrüche von Selection- und Range-Text der letzten nicht leeren Markierung mitschreiben (nur Zahlen, kein Inhalt)
    if(wo==='mdquer') await js(`(()=>{ window.__qM={}; if(!window.__qOnM){ window.__qOnM=1; document.addEventListener('mousemove',e=>{ const g=getSelection(); if((e.buttons&1)&&g.rangeCount&&!g.isCollapsed){ const s=String(g), r=String(g.getRangeAt(0)); window.__qM={sel:s.length,rng:r.length,nlSel:s.split(String.fromCharCode(10)).length-1,nlRng:r.split(String.fromCharCode(10)).length-1,gleich:s===r}; } },true); } return true; })()`);
    mouse('mouseDown',a.x,a.y); await sleep(60); let stufen=0;
    for(let i=1;i<=4;i++){ const l=await js(L); mouse('mouseMove',a.x+(z.x-a.x)*i/4,a.y+(z.y-a.y)*i/4,{mod:['leftButtonDown']}); if(await until(`${L}>${l}`,2000)) stufen++; }
    const geschrieben=await (async()=>{ const t0=Date.now(); while(Date.now()-t0<3000){ const p=await prim(); if(cnt(p)>0) return p; await sleep(100); } return await prim(); })();
    const selMitte=await js(L);
    if(wie==='gebunden'){ for(let i=1;i<=12;i++){ const l=await js(L); mouse('mouseMove',z.x+(back.x-z.x)*i/12,z.y+(back.y-z.y)*i/12,{mod:['leftButtonDown']}); await until(`${L}<${l}`,1500); } }
    else mouse('mouseMove',back.x,back.y,{mod:['leftButtonDown']});
    const leer=await until(`${L}===0`,3000); await sleep(300);
    const pVorLos=await prim();
    mouse('mouseUp',back.x,back.y); await sleep(800);
    const ev=await instM();
    const p1=await prim(), l1=await js(L);
    await js('AlienDesktop.clip.clear()'); await sleep(1500); const p2=await prim();
    strgL3(wc); await sleep(1800); const gesperrt=await js(visible('screen-lock')); const p3=await prim();
    // jeder Rest aus dem Feld-/Notiztext, auch 1 Zeichen; mdquer: jeder Rest mit Marker, „Zeile“ oder Überschrift (Selection-Text ist kein Teilstring der Notiz)
    const quelle=wo==='md'||wo==='body'?lines:wo==='titel'?kurz:lang, rest=wo==='mdquer'?(p=>p.length>0&&(cnt(p)>0||/Zeile|KOPF|Kopf/.test(p))):(p=>p.length>0&&quelle.includes(p));
    if(wo==='mdquer') info.q=await js('window.__qM');
    // Lage (r2a-2): das Ziehen schrieb PRIMARY, die Markierung klappte bei gedrückter Taste zusammen, Chromium ließ dabei einen Rest des Textes in PRIMARY
    // (leerte Chromium PRIMARY selbst, entstünde die Lage nicht), kein Ziehen-und-Ablegen, je ein Drücken und Loslassen, danach wirklich gesperrt;
    // mdquer zusätzlich: die letzte nicht leere Markierung lag über der Blockgrenze (Selection- ≠ Range-Text) und PRIMARY hielt den Selection-Text
    const q=info.q||{}, querOk=wo!=='mdquer'||(q.sel>0&&q.rng>0&&q.sel!==q.rng&&pVorLos.length===q.sel);
    const vorb=cnt(geschrieben)>0&&selMitte>0&&leer&&l1===0&&rest(pVorLos)&&ev.ds===0&&ev.md===1&&ev.mu===1&&gesperrt&&querOk;
    R(`${wo==='mdquer'?'Markdown-Ansicht über die Blockgrenze (Überschrift + Absatz)':wo==='md'?'Markdown-Ansicht':wo==='titel'?'#f-title':wo==='body'?'#f-body':'#search'}: per Ziehen markiert (PRIMARY geschrieben), ${wie==='aussen'?'zurück bis vor den Feldanfang':wie==='gebunden'?'in 12 Schritten zurück, je bis die Markierung geschrumpft ist':'in einem Zug zurück zum Anfangspunkt'}, losgelassen: nach Frist und Sperre kein Markierungstext in PRIMARY`,
      vorb&&!rest(p2)&&!rest(p3),
      {vorb,...info,stufen,mitte:{selLen:selMitte,pLen:geschrieben.length,pMarker:cnt(geschrieben)},leer,ev,vorLos:{len:pVorLos.length,marker:cnt(pVorLos),rest:rest(pVorLos)},nachLos:{len:p1.length,marker:cnt(p1),sel:l1},
       nachFrist:{len:p2.length,marker:cnt(p2),rest:rest(p2)},gesperrt,nachSperre:{len:p3.length,marker:cnt(p3),rest:rest(p3)}});
    await clipboard.selection.clear(); await relock3();
    if(wo==='search') await fill('search','');
  }
}

// [2y] Pass run-13 na-1 (Rest des r2a-2-Fixes): vom Anfang in Stufen bis hinter den Rand ziehen, Maus ruht → Chromium rollt nach, PRIMARY hinkt hinterher (Lage
// wie [2w]). Dann bei gedrückter Taste in EINEM Zug vor den Feldanfang (#f-title 30 px links daneben, #f-body 25 px über das Feld) → Chromium setzt das Ende auf
// das erste sichtbare Zeichen, schreibt diesen Stand nach PRIMARY und rollt bei ruhender Maus ohne Eingabeereignis zurück bis zur leeren Markierung. selLast
// stammt aus dem mousemove-Capture DIESER Bewegung = der nachgerollte Stand, der nie in PRIMARY stand — eine Meldung ohne peek passte nie (Pass: 45 Zeichen
// Passwort-Klartext, 473 Zeichen Notiztext nach Frist UND Sperre). Lage (vorb): ein eigenes Capture spiegelt selLast (letzte nicht leere Feld-Markierung bei
// gehaltener Taste, registriert NACH dem der App) — dieser gemerkte Stand muss vom PRIMARY-Stand vor dem Loslassen VERSCHIEDEN sein (sonst ein [2x]-Fall).
// Gegen v1.14 (kein selLast) ebenfalls rot. Nur Längen, Marker und Wahrheitswerte in der Ausgabe. AP_NZV=titel:aussen,body:oben (Vorgabe), AP_NZWAIT (ms).
async function zurnach(){
  const wc=win.webContents, mouse=mouseOf2(wc), G='N'+process.pid, M='mk-zn-'+process.pid;
  const cnt=t=>(t.match(new RegExp(G,'g'))||[]).length;
  if(!(await unlockN())){ R('entsperrt',false); return; }
  await instM();
  // Spiegel von selLast (nur Indizes und Feld-ID): mousedown leert, mousemove ohne Taste beendet das Halten, mousemove mit Taste merkt eine nicht leere Feld-Markierung
  await js(`(()=>{ window.__znM=null; if(!window.__znOnM){ window.__znOnM=1; let h=false;
    document.addEventListener('mousedown',e=>{ if(e.button===0){ h=true; window.__znM=null; } },true);
    document.addEventListener('mousemove',e=>{ if(!(e.buttons&1)){ h=false; return; } if(!h) return; const a=document.activeElement;
      if(a&&(a.tagName==='INPUT'||a.tagName==='TEXTAREA')&&typeof a.selectionStart==='number'&&a.selectionStart!==a.selectionEnd) window.__znM={s:a.selectionStart,e:a.selectionEnd,id:a.id}; },true);
    document.addEventListener('mouseup',e=>{ if(e.button===0) h=false; },true); } return true; })()`);
  for(const v of (process.env.AP_NZV||'titel:aussen,body:oben').split(',')){ const [wo,wie]=v.split(':');
    const feld=wo==='titel'?'f-title':'f-body', T=`document.getElementById('${feld}')`;
    const val=wo==='titel'?Array.from({length:14},(_,i)=>G+'x'+i).join('-'):Array.from({length:30},(_,i)=>'Zeile '+i+' '+G+' text').join('\n');
    await formN('Zurnach-'+v+'-'+process.pid,wo==='body'?val:''); if(wo==='titel') await fill('f-title',val); await sleep(200);
    await js(`(()=>{ const t=${T}; ${wo==='body'?"t.style.minHeight='0'; t.style.height='120px';":''} t.scrollIntoView({block:'center'}); t.focus(); t.setSelectionRange(0,0); t.scrollLeft=0; t.scrollTop=0; return true; })()`); await sleep(300);
    await clipboard.selection.writeText(M); await sleep(150); await ensureFocus(); await instM();
    const b=await boxM(feld), bb=await js(`(()=>{ const r=${T}.getBoundingClientRect(); return {bottom:r.bottom,top:r.top}; })()`);
    const a={x:b.l+1,y:b.y}; let stufen=0, rollt=false, z;
    mouse('mouseDown',a.x,a.y); await sleep(60);
    if(wo==='titel'){ z={x:Math.min(b.R+40,b.iw-12),y:b.y};
      for(let i=1;i<=6;i++){ const e0=await js(`${T}.selectionEnd`); mouse('mouseMove',a.x+(b.r-8-a.x)*i/6,a.y,{mod:['leftButtonDown']}); if(await until(`${T}.selectionEnd>${e0}&&${T}.selectionStart===0`,2000)) stufen++; }
      mouse('mouseMove',z.x,a.y,{mod:['leftButtonDown']}); rollt=await until(`${T}.scrollLeft>0`,3000);
      for(let i=1;i<=6;i++){ mouse('mouseMove',Math.min(z.x+i*2,b.iw-2),a.y+(i%2),{mod:['leftButtonDown']}); await sleep(40); } z={x:Math.min(z.x+12,b.iw-2),y:a.y}; }
    else { z={x:b.l+60,y:Math.min(bb.bottom+25,b.ih-4)};
      for(let i=1;i<=5;i++){ const e0=await js(`${T}.selectionEnd`); mouse('mouseMove',a.x+(b.l+60-a.x)*i/5,a.y+(bb.bottom-10-a.y)*i/5,{mod:['leftButtonDown']}); if(await until(`${T}.selectionEnd>${e0}&&${T}.selectionStart===0`,2000)) stufen++; }
      mouse('mouseMove',z.x,z.y,{mod:['leftButtonDown']}); rollt=await until(`${T}.scrollTop>0`,3000);
      for(let i=1;i<=6;i++){ mouse('mouseMove',z.x+i,z.y+(i%2),{mod:['leftButtonDown']}); await sleep(40); } z={x:z.x+6,y:z.y}; }
    // Maus ruht, Chromium rollt nach (wie [2w] bis ans Ende, höchstens 30 s)
    const ende=await until(`${T}.selectionStart===0&&${T}.selectionEnd===${T}.value.length`,Number(process.env.AP_NZWAIT||30000)); await sleep(400);
    const pR=await prim(), sR=await fsel(feld), selR=sR.v.slice(sR.s,sR.e);
    // in EINEM Zug vor den Feldanfang
    const back=wo==='titel'?{x:b.l-30,y:a.y}:{x:a.x,y:Math.max(2,bb.top-25)};
    mouse('mouseMove',back.x,back.y,{mod:['leftButtonDown']}); await sleep(300);
    const sB=await fsel(feld), pB=await prim();
    const leer=await until(`${T}.selectionStart===${T}.selectionEnd`,Number(process.env.AP_NZWAIT||30000)); await sleep(400);
    const pVorLos=await prim(), gm=await js('window.__znM'), gem=gm&&gm.id===feld?sR.v.slice(gm.s,gm.e):'';
    mouse('mouseUp',back.x,back.y); await sleep(800);
    const ev=await instM();
    const p1=await prim(), s1=await fsel(feld);
    await js('AlienDesktop.clip.clear()'); await sleep(1500); const p2=await prim();
    strgL3(wc); await sleep(1800); const gesperrt=await js(visible('screen-lock')); const p3=await prim();
    const rest=p=>p.length>0&&val.includes(p);
    // Lage: Nachrollen mit Hinterherhinken, das Zurückziehen in einem Zug schrieb einen kürzeren Stand nach PRIMARY, danach rollte Chromium bis zur leeren
    // Markierung zurück, PRIMARY hielt dabei einen Rest des Feldtextes, der gemerkte Stand (Spiegel von selLast) ist ein ANDERER als dieser PRIMARY-Stand, kein
    // Ziehen-und-Ablegen, je ein Drücken/Loslassen, danach gesperrt
    const vorb=ende&&cnt(pR)>0&&pR!==M&&cnt(selR)>cnt(pR)&&sB.e>sB.s&&leer&&rest(pVorLos)&&gem.length>0&&gem!==pVorLos&&s1.s===s1.e&&ev.ds===0&&ev.md===1&&ev.mu===1&&gesperrt;
    R(`${feld}: nachgerollt (PRIMARY hinkt), in einem Zug ${wie==='aussen'?'links vor das Feld':'über das Feld'} zurück, Chromium rollt bis zur leeren Markierung, losgelassen: nach Frist und Sperre kein Feldtext in PRIMARY`,
      vorb&&!rest(p2)&&!rest(p3),
      {vorb,box:[Math.round(b.l),Math.round(b.R),b.iw],stufen,rollt,ende,ruhe:{pLen:pR.length,pMarker:cnt(pR),selLen:selR.length,selMarker:cnt(selR)},nachZug:{s:sB.s,e:sB.e,pLen:pB.length,pMarker:cnt(pB)},leer,
       vorLos:{len:pVorLos.length,marker:cnt(pVorLos),rest:rest(pVorLos)},gemerkt:{len:gem.length,marker:cnt(gem),gleichPrim:gem===pVorLos,primAnfang:pVorLos.length>0&&gem.startsWith(pVorLos)},
       ev,nachLos:{len:p1.length,marker:cnt(p1)},nachFrist:{len:p2.length,marker:cnt(p2),rest:rest(p2)},gesperrt,nachSperre:{len:p3.length,marker:cnt(p3),rest:rest(p3)}});
    await clipboard.selection.clear(); await relock3();
  }
}

// [2z] Pass run-13 na-2 (in Notes seit v1.14 wie Pass v1.22): die Passphrase in einem Gate-Feld per Ziehen markieren (Chromium schreibt PRIMARY, gemeldet wird erst
// im mouseup), Taste HALTEN, dann Fensterwechsel (blur), Minimieren oder Verstecken. Der blur-Zweig von DESK.onBackground und onHidden leerten das Feld
// (clearGateInputs), bevor etwas gemeldet war — auch bei „sofort“ las lock() danach nur das leere Feld; beim Loslassen meldete onSel ''. Gesten wie im
// Pass-Fundbericht: Text mit Markern ins Feld, Cursor auf 0 + Marker, in 4 Stufen ziehen bis PRIMARY ihn hat, Taste halten + blur/minimieren/verstecken, Fenster
// zurück, loslassen, Frist, Entsperren. Varianten (AP_HWV=blur,min,ohne,cpmin0,hide,cphide0): #lock-pass (Sperrbildschirm, DEK null) blur/minimiert/versteckt,
// „ohne“ = Kontrolle (erst loslassen, dann blur), #cp-cur (Einstellungen, entsperrt) bei Sperre im Hintergrund „sofort“ minimiert/versteckt. Beim Minimieren kommt
// „blur“ VOR „minimize“ (der blur-Zweig meldet), beim Verstecken „hide“ VOR „blur“ (nur dort greift das reportSel() in onHidden zuerst). Lage (vorb): beim
// Wegwechseln war die Taste noch gedrückt (kein mouseup davor; „ohne“: genau eins), kein neues Drücken/Ziehen-und-Ablegen danach. Mitgeschrieben: Fenster-Ereignisse.
async function haltweg(){
  const wc=win.webContents, mouse=mouseOf2(wc), G='H'+process.pid, M='mk-hw-'+process.pid;
  const cnt=t=>(t.match(new RegExp(G,'g'))||[]).length;
  if(!(await unlockN())){ R('entsperrt',false); return; }
  await instM();
  const folge=[]; for(const n of ['blur','focus','minimize','restore','hide','show']) win.on(n,()=>folge.push(n));
  for(const wie of (process.env.AP_HWV||'blur,min,ohne,cpmin0,hide,cphide0').split(',')){
    const cp=wie.startsWith('cp'), fid=cp?'cp-cur':'lock-pass', F=`document.getElementById('${fid}')`, weg=/min/.test(wie)?'min':/hide/.test(wie)?'hide':'blur';
    if(cp){ await js(`App.setBgLock('0'); App.tab('settings'); true`); await sleep(500); await js(`document.getElementById('cp-cur').scrollIntoView({block:'center'}); true`); await sleep(300); }
    else { await js('App.lock(); true'); await until(visible('screen-lock'),5000); await sleep(500); }
    await ensureFocus();
    const val=Array.from({length:8},(_,i)=>G+'p'+i).join('-');
    await fill(fid,val);
    await js(`(()=>{ const t=${F}; t.focus(); t.setSelectionRange(0,0); t.scrollLeft=0; return true; })()`); await sleep(300);
    await clipboard.selection.writeText(M); await sleep(150); await ensureFocus(); await instM(); folge.length=0;
    const b=await boxM(fid), a={x:b.l+1,y:b.y}, z={x:a.x+Math.min(160,(b.r-b.l)*0.6),y:b.y};
    mouse('mouseDown',a.x,a.y); await sleep(60); let stufen=0;
    for(let i=1;i<=4;i++){ const e0=await js(`${F}.selectionEnd`); mouse('mouseMove',a.x+(z.x-a.x)*i/4,a.y,{mod:['leftButtonDown']}); if(await until(`${F}.selectionEnd>${e0}`,2000)) stufen++; }
    const geschrieben=await (async()=>{ const t0=Date.now(); while(Date.now()-t0<3000){ const p=await prim(); if(cnt(p)>0) return p; await sleep(100); } return await prim(); })();
    const selMitte=await js(`(()=>{ const t=${F}; return t.selectionEnd-t.selectionStart; })()`);
    if(wie==='ohne'){ mouse('mouseUp',z.x,z.y); await sleep(600); }
    const evVor=await instM();
    if(weg==='min'){ win.minimize(); await sleep(1200); }
    else if(weg==='hide'){ win.hide(); await sleep(1200); }
    else { win.blur(); await sleep(1200); }
    const geleert=await js(`${F}.value===''`), pWeg=await prim(), gesperrt=await js(visible('screen-lock'));
    if(weg==='min') await restoreFocused(); else if(weg==='hide'){ win.show(); await sleep(300); await ensureFocus(); } else { win.focus(); await ensureFocus(); }
    await sleep(400);
    if(wie!=='ohne'){ mouse('mouseUp',z.x,z.y); await sleep(800); }
    const evNach=await instM(), wf=folge.slice();
    const p1=await prim();
    await js('AlienDesktop.clip.clear()'); await sleep(1500); const p2=await prim();
    await relock3(); await sleep(600); const p3=await prim();
    if(cp){ await js(`App.setBgLock('1800'); App.tab('list'); true`); await sleep(300); }
    // Lage: das Ziehen schrieb die Passphrase nach PRIMARY, die Taste war beim Wegwechseln noch gedrückt (Kontrolle: schon losgelassen), das Gate-Feld wurde dabei
    // geleert (Handler lief), kein weiteres Drücken/Ziehen-und-Ablegen; cp… zusätzlich: wirklich gesperrt
    const gehalten=wie==='ohne'?evVor.mu===1:evVor.mu===0;
    const vorb=cnt(geschrieben)>0&&selMitte>0&&geleert&&(!cp||gesperrt)&&evVor.md===1&&evVor.ds===0&&gehalten&&evNach.md===0&&evNach.ds===0;
    const wegText=weg==='min'?(cp?'minimiert bei Sperre „sofort“':'Fenster minimiert'):weg==='hide'?(cp?'versteckt bei Sperre „sofort“':'Fenster versteckt'):'Fensterwechsel (blur)';
    R(`#${fid} per Ziehen markiert, ${wie==='ohne'?'losgelassen, dann Fensterwechsel (Kontrolle)':'Taste gehalten, '+wegText}: danach (Wegwechsel, Frist, Entsperren) keine Passphrase in PRIMARY`,
      vorb&&cnt(pWeg)===0&&cnt(p2)===0&&cnt(p3)===0,   // pWeg seit v1.16 (Tresor Phase 1b Punkt 1): schon direkt nach dem Wegwechsel keine Passphrase in PRIMARY
      {vorb,stufen,mitte:{sel:selMitte,pLen:geschrieben.length,pMarker:cnt(geschrieben)},evVor,evNach,folge:wf,geleert,gesperrt,nachWeg:{len:pWeg.length,marker:cnt(pWeg)},
       nachLos:{len:p1.length,marker:cnt(p1)},nachFrist:{len:p2.length,marker:cnt(p2)},nachEntsperren:{len:p3.length,marker:cnt(p3)}});
    await clipboard.selection.clear();
  }
}
async function exportStep(){
  const dir=fs.mkdtempSync(path.join(process.env.XDG_DATA_HOME,'export-')), T='Export-Titel-'+process.pid, B='# Kopf\n\nText mit Ümlaut und „Zeichen“ '+process.pid+'\n\n- [x] erledigt';
  const toastTxt=()=>js(`(()=>{ const n=document.getElementById('toast'); return n&&!n.classList.contains('hidden')?document.getElementById('toast-msg').textContent:''; })()`);
  const dlgZu=()=>until(`document.getElementById('dlg').classList.contains('hidden')`,3000);
  const exp=async()=>{ await click('button[data-action="saveCurrent"]'); await until(visible('dlg'),3000); await click('#dlg-ok'); };
  const warteDatei=async f=>{ let da=false; for(let i=0;i<50&&!(da=fs.existsSync(f));i++) await sleep(100); return da; };
  R('Export: Sperrbildschirm', await until(visible('screen-lock'),15000));
  await ensureFocus(); await fill('lock-pass',PP); await click('#unlock-btn'); R('Export: entsperrt', await until(visible('screen-app')));
  await click('button[data-action="newEntry"]'); await sleep(300); await fill('f-title',T); await fill('f-body',B); await sleep(300);
  // (1) Rückfrage abbrechen: kein Dialog, keine Datei
  dlgCalls.length=0; await click('button[data-action="saveCurrent"]'); const frage=await until(visible('dlg'),3000);
  const frageTxt=await js(`document.getElementById('dlg-msg').textContent`); await click('#dlg-cancel'); await dlgZu(); await sleep(300);
  R('Export: Rückfrage nennt „unverschlüsselt“, Abbrechen öffnet keinen Dialog', frage&&/unverschlüsselt/.test(frageTxt)&&dlgCalls.length===0, {frage,frageTxt,n:dlgCalls.length});
  // (2) Speichern: Name neutral (ohne Titel), nur .md, Überschreiben nur nach Rückfrage, Inhalt = noteText + "\n", Rechte 600, Meldung mit Dateiname, ohne Pfad
  const ziel=path.join(dir,'gewaehlt.md'); dlgNext={canceled:false,filePath:ziel}; dlgCalls.length=0; await exp();
  const da=await warteDatei(ziel), o=dlgCalls[0]||{}, name=String(o.defaultPath||''), inhalt=da?fs.readFileSync(ziel,'utf8'):'', soll=T+'\n\n'+B+'\n';
  R('Export: ein Dialog, Vorschlag neutral (notiz-JJJJ-MM-TT-HHMMSS.md, kein Titel), Filter nur .md, Überschreiben nur nach Rückfrage', dlgCalls.length===1&&/^notiz-\d{4}-\d{2}-\d{2}-\d{6}\.md$/.test(name)&&!name.includes('Export')&&JSON.stringify(o.filters)==='[{"name":"Markdown","extensions":["md"]}]'&&JSON.stringify(o.properties)==='["showOverwriteConfirmation"]', {n:dlgCalls.length,name,filters:o.filters,properties:o.properties});
  R('Export: Datei enthält genau den Text von „Kopieren“ plus Zeilenende (UTF-8)', da&&inhalt===soll, {da,len:inhalt.length,soll:soll.length});
  R('Export: Datei nur für den Nutzer lesbar (600)', da&&(fs.statSync(ziel).mode&0o777)===0o600, da?(fs.statSync(ziel).mode&0o777).toString(8):null);
  await sleep(300); { const t=await toastTxt(); R('Export: Meldung nennt den Dateinamen und „unverschlüsselt“, nie den Pfad', t.includes('gewaehlt.md')&&/unverschlüsselt/.test(t)&&!t.includes(dir), t); }
  // (3) Dialog abgebrochen: keine Datei, keine Meldung (auch nicht „Gespeichert: null“)
  dlgNext={canceled:true}; dlgCalls.length=0; await js(`App.hideToast(); true`); await exp(); await sleep(800);
  { const t=await toastTxt(); R('Export: Dialog abgebrochen → nichts geschrieben, keine Meldung', dlgCalls.length===1&&fs.readdirSync(dir).length===1&&t==='', {n:dlgCalls.length,files:fs.readdirSync(dir),t}); }
  // (4) Sperre, während der Dialog offen ist (run-10 b-1): die Wahl kommt nach der Sperre — die App schickt keinen Text, nichts wird geschrieben
  { const ziel4=path.join(dir,'nach-sperre.md'); let zu; dlgNext=()=>new Promise(r=>{ zu=r; }); dlgCalls.length=0; await exp(); await sleep(400);
    const offen=dlgCalls.length===1; await js(`App.lock(); true`); await sleep(300); zu({canceled:false,filePath:ziel4}); await sleep(1200);
    const t=await toastTxt(), gesperrt=await js(visible('screen-lock'));
    R('Export: Sperre während des Speichern-Dialogs → keine Datei, keine Meldung auf dem Sperrbildschirm', offen&&gesperrt&&!fs.existsSync(ziel4)&&t==='', {offen,gesperrt,datei:fs.existsSync(ziel4),t});
    await ensureFocus(); await fill('lock-pass',PP); await click('#unlock-btn'); await until(visible('screen-app'));
    const st=await js(`AlienDesktop.saveText.write('0'.repeat(32),'x').then(()=>'OK',e=>String(e&&e.message||e))`);
    R('Export: verfallene Wahl lässt sich nicht nachträglich beschreiben', /stale/.test(st)&&!fs.existsSync(ziel4), st); }
  // (5) Fehlerweg: Ziel in einem fehlenden Ordner → Meldung „fehlgeschlagen“ mit Code, ohne Pfad
  { const openNote=async()=>{ await js(`(()=>{ const n=[...document.querySelectorAll('#entry-list .entry .t')].find(n=>n.textContent===${JSON.stringify(T)}); if(n) n.click(); return !!n; })()`); await sleep(500); };
    await openNote(); dlgNext={canceled:false,filePath:path.join(dir,'fehlt','x.md')}; await js(`App.hideToast(); true`); await exp(); await sleep(800);
    const t=await toastTxt(); R('Export: Schreibfehler → „fehlgeschlagen“ mit Code, ohne Pfad', /fehlgeschlagen/.test(t)&&/ENOENT/.test(t)&&!t.includes(dir), t); }
  // (6) Rückfall-Zweig in writeTo (Portal ohne Temp-Datei daneben): Öffnen der Temp-Datei scheitert → atomar scheitert → neues Ziel per 'wx', Rechte 600
  // Erzwungen über fs.openSync (Hülle und Prüfprogramm teilen das fs-Modul): jedes Öffnen einer Temp-Datei scheitert wie im Portal — unabhängig davon,
  // wie atomic.js die Temp-Datei nennt (run-10 e2-3). tmpHits belegt, dass der Rückfall-Zweig wirklich lief.
  { const echtOpen=fs.openSync; let tmpHits=0; fs.openSync=function(p,...a){ if(String(p).includes('.tmp-')){ tmpHits++; const e=new Error('portal'); e.code='EACCES'; throw e; } return echtOpen.call(fs,p,...a); };
    try{
      const ziel6=path.join(dir,'rueckfall.md'); dlgNext={canceled:false,filePath:ziel6}; await exp(); const da6=await warteDatei(ziel6); await sleep(200);
      R('Export: Rückfall-Zweig (Temp-Datei unmöglich) schreibt ein neues Ziel vollständig, Rechte 600', tmpHits>0&&da6&&fs.readFileSync(ziel6,'utf8')===soll&&(fs.statSync(ziel6).mode&0o777)===0o600, {tmpHits,da6});
      // hängender Symlink als Ziel: existsSync sagt „neu“, 'wx' darf trotzdem nicht durch den Link schreiben (Mutant 'wx'→'w', run-10 b-3 M12)
      const ziel6b=path.join(dir,'link.md'), umgelenkt=path.join(dir,'umgelenkt.md'); fs.symlinkSync(umgelenkt,ziel6b); tmpHits=0; await js(`App.hideToast(); true`);
      dlgNext={canceled:false,filePath:ziel6b}; await exp(); await sleep(800); const t=await toastTxt();
      R('Export: Rückfall-Zweig schreibt nie durch einen hängenden Symlink (EEXIST, Meldung „fehlgeschlagen“)', tmpHits>0&&!fs.existsSync(umgelenkt)&&/fehlgeschlagen/.test(t)&&/EEXIST/.test(t), {tmpHits,umgelenkt:fs.existsSync(umgelenkt),t});
      fs.unlinkSync(ziel6b);
    } finally{ fs.openSync=echtOpen; } }
  // (7) Brücke aus der App: falscher Name (Endung, Pfad, Leerzeichen, > 80 Zeichen) VOR dem Dialog abgewiesen; write ohne/mit fremder/verbrauchter
  // Kennung abgewiesen; Inhalt leer/über CLIP_MAX abgewiesen; zwei Dialoge zugleich → der zweite „busy“
  dlgCalls.length=0;
  { const br=await js(`(async()=>{ const r=[]; for(const n of ['a.txt','../a.md','a.md.notes','a b.md','x'.repeat(81)+'.md','.md','ok.md']){ try{ await AlienDesktop.saveText.pick(n); r.push('OK'); }catch(e){ r.push('bad'); } } return r.join(','); })()`);
    R('Export-Brücke: falsche Namen ohne Dialog abgewiesen (Endung, Pfad, Leerzeichen, > 80 Zeichen)', br==='bad,bad,bad,bad,bad,bad,OK'&&dlgCalls.length===1, {br,n:dlgCalls.length}); }
  { const ziel7=path.join(dir,'brueck.md'); dlgNext={canceled:false,filePath:ziel7};
    const r=await js(`(async()=>{ const r=[]; const tok=await AlienDesktop.saveText.pick('b.md'); r.push(typeof tok==='string'&&/^[0-9a-f]{32}$/.test(tok)?'tok':'kein');
      const t=async(k,c)=>{ try{ await AlienDesktop.saveText.write(k,c); r.push('OK'); }catch(e){ r.push(/stale/.test(e.message)?'stale':/bad/.test(e.message)?'bad':'?'); } };
      await t('f'.repeat(32),'x'); await t(tok,'x');   // fremde Kennung verbraucht die Wahl — danach gilt auch die echte nicht mehr
      return r.join(','); })()`);
    R('Export-Brücke: fremde Kennung abgewiesen und verbraucht die Wahl, nichts geschrieben', r==='tok,stale,stale'&&!fs.existsSync(ziel7), {r,datei:fs.existsSync(ziel7)});
    dlgNext={canceled:false,filePath:ziel7};
    const r2=await js(`(async()=>{ const r=[]; const tok=await AlienDesktop.saveText.pick('b.md');
      const t=async(k,c)=>{ try{ r.push(await AlienDesktop.saveText.write(k,c)); }catch(e){ r.push(/stale/.test(e.message)?'stale':/bad/.test(e.message)?'bad':'?'); } };
      await t(tok,'x'.repeat(128*1024+1)); await t(tok,'y'); return r.join(','); })()`);
    R('Export-Brücke: Inhalt über CLIP_MAX abgewiesen, Kennung danach verbraucht', r2==='bad,stale'&&!fs.existsSync(ziel7), {r2});
    dlgNext={canceled:false,filePath:ziel7};
    const r3=await js(`(async()=>{ const tok=await AlienDesktop.saveText.pick('b.md'); const a=await AlienDesktop.saveText.write(tok,'z'.repeat(128*1024)); let b='?'; try{ await AlienDesktop.saveText.write(tok,'w'); b='OK'; }catch(e){ b=/stale/.test(e.message)?'stale':'?'; } return a+','+b; })()`);
    R('Export-Brücke: genau CLIP_MAX Zeichen geschrieben, dieselbe Kennung kein zweites Mal', r3==='brueck.md,stale'&&fs.statSync(ziel7).size===128*1024, {r3});
    // Ablaufzeit: die monotone Uhr der Hülle 61 s vorstellen (Hülle und Prüfprogramm teilen den Prozess) → Wahl verfallen
    const ziel8=path.join(dir,'abgelaufen.md'); dlgNext={canceled:false,filePath:ziel8}; const tok8=await js(`AlienDesktop.saveText.pick('e.md')`);
    const echt=performance.now; performance.now=()=>echt.call(performance)+61000; let r8; try{ r8=await js(`AlienDesktop.saveText.write(${JSON.stringify(tok8)},'x').then(()=>'OK',e=>/stale/.test(e.message)?'stale':e.message)`); } finally{ performance.now=echt; }
    R('Export-Brücke: Wahl nach mehr als 60 s verfallen, nichts geschrieben', r8==='stale'&&!fs.existsSync(ziel8), {r8});
    // ein neuer Dialog verwirft die alte Wahl, auch wenn er abgebrochen wird
    dlgNext={canceled:false,filePath:ziel8}; const tokA=await js(`AlienDesktop.saveText.pick('f.md')`); dlgNext={canceled:true}; await js(`AlienDesktop.saveText.pick('g.md')`);
    const r9=await js(`AlienDesktop.saveText.write(${JSON.stringify(tokA)},'x').then(()=>'OK',e=>/stale/.test(e.message)?'stale':e.message)`);
    R('Export-Brücke: neuer (abgebrochener) Dialog verwirft die alte Wahl', r9==='stale'&&!fs.existsSync(ziel8), {r9}); }
  { let zu; dlgNext=()=>new Promise(r=>{ zu=r; });
    const r=await js(`(async()=>{ const a=AlienDesktop.saveText.pick('c.md'); await new Promise(r=>setTimeout(r,300)); let b='?'; try{ await AlienDesktop.saveText.pick('d.md'); b='OK'; }catch(e){ b=/busy/.test(e.message)?'busy':'?'; } window.__a=a; return b; })()`);
    zu({canceled:true}); const a=await js(`window.__a.then(v=>String(v))`);
    R('Export-Brücke: ein Dialog zur Zeit (zweiter „busy“)', r==='busy'&&a==='null', {r,a}); }
  // (8) Backup über denselben Speicherweg, positiv (run-10 b-2): voller Inhalt auch über CLIP_MAX, Filter .notes, Rückfrage beim Überschreiben; .md/leer abgewiesen
  { const zb=path.join(dir,'sicherung.notes'), big='AINV1'+'q'.repeat(300*1024); dlgNext={canceled:false,filePath:zb}; dlgCalls.length=0;
    const n=await js(`AlienDesktop.saveBackup('alien-notes-2026-10-13.notes',${JSON.stringify(big)}).then(v=>String(v),e=>'ERR '+e.message)`); const o8=dlgCalls[0]||{};
    R('Backup: voller Inhalt (> CLIP_MAX), Filter .notes, Rückfrage beim Überschreiben, Rechte 600', n==='sicherung.notes'&&fs.readFileSync(zb,'utf8')===big&&JSON.stringify(o8.filters)==='[{"name":"Alien Notes Backup","extensions":["notes"]}]'&&JSON.stringify(o8.properties)==='["showOverwriteConfirmation"]'&&(fs.statSync(zb).mode&0o777)===0o600, {n,filters:o8.filters,properties:o8.properties});
    dlgCalls.length=0; const bb=await js(`(async()=>{ const r=[]; for(const [a,c] of [['x.md','AINV1'],['x.notes','']]){ try{ await AlienDesktop.saveBackup(a,c); r.push('OK'); }catch(e){ r.push('bad'); } } return r.join(','); })()`);
    R('Backup: .md-Name und leerer Inhalt ohne Dialog abgewiesen', bb==='bad,bad'&&dlgCalls.length===0, {bb,n:dlgCalls.length}); }
  // (9) gesperrt: App-Aufruf öffnet keinen Dialog
  await js(`App.lock(); true`); await sleep(400); dlgCalls.length=0; await js(`try{ App.saveCurrent(); }catch(_){} true`); await sleep(500);
  R('Export: gesperrt kein Dialog', dlgCalls.length===0, dlgCalls.length);
}
async function unreadable(){
  R('Lesefehler: keine Einrichtung', await until(visible('screen-lock'),15000)&&!(await js(visible('screen-setup'))));
  R('Lesefehler: Meldung', /nicht lesbar|not readable/.test(await js(`document.getElementById('lock-err').textContent`)));
  await fill('lock-pass',PP); await click('#unlock-btn'); await sleep(800);
  R('Lesefehler: Entsperren bleibt gesperrt', await js(visible('screen-lock'))&&!(await js(visible('screen-app'))));
}

app.on('browser-window-created',(_e,w)=>{ if(win) return; win=w;
  w.webContents.once('did-finish-load',async()=>{
    try{
      await until(`document.readyState==='complete'&&typeof App!=='undefined'`,15000); await js('void (window.confirm=()=>true)');
      if(STEP==='fresh') await fresh(); else if(STEP==='restart') await restart(); else if(STEP==='unreadable') await unreadable();
      else if(STEP==='background') await background();
      else if(STEP==='markierung') await markierung();
      else if(STEP==='export') await exportStep();
      else if(STEP==='skizze') await skizze();
      else if(STEP==='nachrollen') await nachrollen();
      else if(STEP==='markklick') await markklick();
      else if(STEP==='sperrziehen') await sperrziehen();
      else if(STEP==='fremdanfang') await fremdanfang();
      else if(STEP==='spiegel'){ await spiegel(); return; }   // endet in will-quit (eigene Endmarke)
      else if(STEP==='fokusklick') await fokusklick();
      else if(STEP==='spiegelfeld'){ await spiegelfeld(); return; }   // endet in will-quit (eigene Endmarke)
      else if(STEP==='fremdknopf') await fremdknopf();
      else if(STEP==='gleichfeld') await gleichfeld();
      else if(STEP==='zurueck') await zurueck();
      else if(STEP==='zurnach') await zurnach();
      else if(STEP==='haltweg') await haltweg();
      else if(STEP==='quit'||STEP==='quithang'){ await quitStep(STEP==='quithang'); return; }   // endet in will-quit (eigene Endmarke)
      else if(STEP==='quitslow'){ await quitSlow(); return; }
      else if(STEP==='quitreject'){ await quitReject(); return; }
      else if(STEP==='quitlate'){ await quitLate(); return; }
      else if(STEP==='hold'){ R('läuft',true); await sleep(Number(process.env.AP_HOLD||8000)); }
      else R('unbekannter Schritt '+STEP,false);   // vertippter Schrittname wäre sonst mit der Endmarke grün (Pass C-9)
      if(STEP!=='hold') R('Schritt vollständig',true);   // verify-desktop verlangt die Endmarke (Release-Audit v1.7 A-4)
    }catch(e){ R('Ausnahme im Prüfprogramm',false,String(e&&e.stack||e)); }
    app.exit(0);
  });
});
