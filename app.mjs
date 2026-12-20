import {Engine,modes,scale,emptyTotals} from './engine.mjs?v=2';
import {GpsConnection} from './gps.mjs?v=2';
const $=id=>document.getElementById(id);
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem('tacho.'+key))??fallback}catch{return fallback}};
const write=(key,val)=>{try{localStorage.setItem('tacho.'+key,JSON.stringify(val));return true}catch{return false}};
let prefs={mode:'auto',classic:true,mph:false,theme:'dark',accent:0,awake:false,autoTrack:true,...read('prefs',{})};
if(!modes.some(m=>m[0]===prefs.mode))prefs.mode='auto';
let trips=read('trips',[]);if(!Array.isArray(trips))trips=[];
const engine=new Engine(read('totals',emptyTotals())||emptyTotals());
let wakeLock=null,toastTimer,wakeGeneration=0;
const media=matchMedia('(prefers-color-scheme: light)');
const darkColors=['#6fe6b3','#75bbff','#ffba67','#ff8989','#c7a6ff','#edf5f7'],lightColors=['#08754e','#1562bf','#984600','#a42938','#683cb2','#25313a'];
const fmt=(n,d=1)=>Number.isFinite(n)?n.toLocaleString('de-AT',{minimumFractionDigits:d,maximumFractionDigits:d}):'—';
const speedText=v=>Number.isFinite(v)?fmt(v*(prefs.mph?2.236936292:3.6),1)+' '+(prefs.mph?'mph':'km/h'):'—';
const distText=v=>fmt(v/(prefs.mph?1609.344:1000),2)+' '+(prefs.mph?'mi':'km');
const duration=n=>[Math.floor(n/3600),Math.floor(n/60)%60,Math.floor(n)%60].map(x=>String(x).padStart(2,'0')).join(':');
function toast(s){$('toast').textContent=s;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,4200)}
function persist(){write('totals',engine.totals)}
function savePrefs(){write('prefs',prefs)}
function applyTheme(){const light=prefs.theme==='light'||prefs.theme==='system'&&media.matches;document.documentElement.classList.toggle('light',light);document.documentElement.style.setProperty('--accent',(light?lightColors:darkColors)[Math.max(0,Math.min(5,Number(prefs.accent)||0))]);document.querySelector('meta[name="theme-color"]').content=light?'#f1f5f6':'#10151c';render()}
function draw(speed,limit){
 const canvas=$('gauge');if(canvas.hidden)return;
 const rect=canvas.getBoundingClientRect();if(!rect.width)return;
 const ratio=Math.min(3,devicePixelRatio||1);canvas.width=Math.round(rect.width*ratio);canvas.height=Math.round(rect.height*ratio);
 const c=canvas.getContext('2d');c.scale(ratio,ratio);const w=rect.width,h=rect.height,r=Math.min(w*.43,h*.41),x=w/2,y=h*.49;
 const styles=getComputedStyle(document.documentElement),accent=styles.getPropertyValue('--accent').trim(),ink=styles.getPropertyValue('--ink').trim(),dim=styles.getPropertyValue('--dim').trim(),track=styles.getPropertyValue('--track').trim(),a0=150*Math.PI/180,arc=240*Math.PI/180;
 const label=(txt,px,py,size,color,bold=false)=>{c.fillStyle=color;c.font=(bold?'750 ':'400 ')+size+'px system-ui';c.textAlign='center';c.textBaseline='middle';c.fillText(txt,px,py)};
 const line=(a,start,end,col,width)=>{c.beginPath();c.moveTo(x+Math.cos(a)*r*start,y+Math.sin(a)*r*start);c.lineTo(x+Math.cos(a)*r*end,y+Math.sin(a)*r*end);c.strokeStyle=col;c.lineWidth=width;c.stroke()};
 c.lineCap='round';c.lineWidth=r*.085;c.strokeStyle=track;c.beginPath();c.arc(x,y,r,a0,a0+arc);c.stroke();
 if(Number.isFinite(speed)){c.strokeStyle=accent;c.beginPath();c.arc(x,y,r,a0,a0+arc*Math.min(1,Math.max(0,speed/limit)));c.stroke()}
 for(let i=0;i<=20;i++){const a=a0+arc*i/20;const major=i%5===0;line(a,.90,major?.77:.87,major?ink:dim,major?2:1);if(major)label(String(Math.round(limit*i/20)),x+Math.cos(a)*r*.61,y+Math.sin(a)*r*.61,r*.105,ink)}
 if(Number.isFinite(speed)){const a=a0+arc*Math.min(1,Math.max(0,speed/limit));line(a,0,.70,accent,r*.035);c.beginPath();c.arc(x,y,r*.055,0,Math.PI*2);c.fillStyle=accent;c.fill()}
 label(Number.isFinite(speed)?fmt(speed,0):'—',x,y+r*.40,r*.32,accent,true);label(prefs.mph?'mph':'km/h',x,y+r*.65,r*.12,dim);
 canvas.setAttribute('aria-label','Geschwindigkeit '+(Number.isFinite(speed)?fmt(speed,0)+' '+(prefs.mph?'Meilen pro Stunde':'Kilometer pro Stunde'):'nicht verfügbar'));
}
function render(){
 const s=engine.current(),t=engine.totals,f=prefs.mph?2.236936292:3.6,shown=Number.isFinite(s.speed)?s.speed*f:null;
 $('status').textContent=s.status;$('dot').classList.toggle('good',s.speed!==null&&s.status==='GPS-Signal gut');
 $('precision').textContent=Number.isFinite(s.accuracy)?'Standortgenauigkeit ± '+fmt(s.accuracy,0)+' m':'GPS-Genauigkeit unbekannt';
 $('display').textContent=(prefs.classic?'Klassisch':'Digital')+' · wechseln';$('unit').textContent=(prefs.mph?'mph':'km/h')+' · wechseln';
 $('gauge').hidden=!prefs.classic;$('digit').hidden=prefs.classic;$('digital').textContent=Number.isFinite(shown)?fmt(shown,0):'—';$('digitalUnit').textContent=prefs.mph?'mph':'km/h';
 if(prefs.classic)draw(shown,scale(prefs.mode,Number.isFinite(s.speed)?s.speed*3.6:0,prefs.mph));
 $('average').textContent=speedText(t.seconds>0?t.metres/t.seconds:null);$('max').textContent=speedText(t.seconds>0?t.maximum:null);$('distance').textContent=distText(t.metres);$('duration').textContent=duration(t.seconds);
 $('start').textContent=engine.running?'Messung pausieren':'Messung starten';$('save').disabled=engine.running;
}
async function setWake(){
 const generation=++wakeGeneration;
 if(wakeLock){const previous=wakeLock;wakeLock=null;try{await previous.release()}catch{}}
 if(generation!==wakeGeneration||!prefs.awake||!engine.running||document.hidden)return;
 if(!navigator.wakeLock)return;
 try{const lock=await navigator.wakeLock.request('screen');if(generation!==wakeGeneration||document.hidden||!engine.running){await lock.release();return;}wakeLock=lock;}catch{}
}
const connection=new GpsConnection({
 geo:navigator.geolocation,
 onFix:pos=>{if(document.hidden||!engine.running)return;const c=pos.coords;
  engine.sample({lat:c.latitude,lon:c.longitude,acc:c.accuracy,raw:c.speed,at:pos.timestamp},prefs.mode);persist();render();},
 onStatus:message=>{engine.clear(message);persist();render();},
 onDenied:()=>{engine.stop('Standortzugriff verweigert');persist();setWake();render();toast('Bitte Standortzugriff in Safari bzw. im Browser erlauben und Messung starten.');}
});
function stop(status='Pausiert'){
 prefs.autoTrack=false;savePrefs();connection.stop();engine.stop(status);persist();setWake();render();
}
function start(){
 if(!navigator.geolocation||!window.isSecureContext){engine.stop('GPS nicht verfügbar');render();toast('GPS benötigt einen sicheren HTTPS-Browser und Standortunterstützung.');return}
 prefs.autoTrack=true;savePrefs();
 if(document.hidden||connection.active)return;
 engine.start();connection.start();setWake();render();
}
function suspend(){
 if(!engine.running&&!connection.active)return;
 connection.stop();engine.stop('GPS-Messung unterbrochen');persist();setWake();render();
}
function resume(){
 if(!document.hidden&&prefs.autoTrack&&!connection.active)start();
}
function renderHistory(){const el=$('historyList');el.replaceChildren();if(!trips.length){el.textContent='Noch keine gespeicherte Fahrt.';return}for(const trip of trips){const article=document.createElement('article');article.className='trip';const h=document.createElement('h3');h.textContent=trip.mode||'Fahrt';const date=document.createElement('p');date.textContent=new Date(trip.date).toLocaleString('de-AT');const stats=document.createElement('p');stats.textContent=distText(trip.metres)+' · '+duration(trip.seconds)+' · Max. '+speedText(trip.maximum);article.append(h,date,stats);el.append(article)}}
$('mode').replaceChildren(...modes.map(([id,label,lim])=>new Option(label+(lim?' · '+lim+' km/h':''),id)));$('mode').value=prefs.mode;
$('mode').addEventListener('change',()=>{prefs.mode=$('mode').value;savePrefs();if(engine.running)engine.clear();render()});
$('display').onclick=()=>{prefs.classic=!prefs.classic;savePrefs();render()};
$('unit').onclick=()=>{prefs.mph=!prefs.mph;savePrefs();render()};
$('start').onclick=()=>engine.running?stop():start();
$('save').onclick=()=>{if(engine.running)return;if(engine.totals.seconds<=0){toast('Noch keine gültigen Messdaten vorhanden.');return}const trip={date:Date.now(),mode:modes.find(m=>m[0]===prefs.mode)[1],...engine.totals};const next=[trip,...trips].slice(0,50);if(!write('trips',next)){toast('Lokaler Speicher nicht verfügbar. Messwerte bleiben erhalten.');return}trips=next;engine.reset();persist();render();toast('Fahrt gespeichert.')};
$('history').onclick=()=>{renderHistory();$('historyDialog').showModal()};
$('clearHistory').onclick=()=>{if(confirm('Alle gespeicherten Fahrten löschen?')){trips=[];write('trips',trips);renderHistory();toast('Verlauf gelöscht.')}};
$('settings').onclick=()=>{$('theme').value=prefs.theme;$('accent').value=prefs.accent;$('awake').checked=prefs.awake;$('settingsDialog').showModal()};
$('theme').onchange=()=>{prefs.theme=$('theme').value;savePrefs();applyTheme()};
$('accent').onchange=()=>{prefs.accent=+$('accent').value;savePrefs();applyTheme()};
$('awake').onchange=()=>{prefs.awake=$('awake').checked;savePrefs();setWake()};
$('reset').onclick=()=>{if(confirm('Aktuelle Messung löschen? Gespeicherte Fahrten bleiben erhalten.')){engine.reset();persist();render();toast('Messung zurückgesetzt.')}};
$('install').onclick=()=>$('installDialog').showModal();
for(const name of ['Genauigkeit','Bedienung','Design']){const l=document.createElement('label');l.className='field';l.textContent=name;const sel=document.createElement('select');sel.dataset.rating=name;for(let i=0;i<=5;i++)sel.add(new Option(i?i+'/5':'Nicht bewertet',String(i)));l.append(sel);$('ratings').append(l)}
$('feedback').onclick=()=>$('feedbackDialog').showModal();
$('shareFeedback').onclick=async()=>{const text='Tacho Web Beta\n'+[...document.querySelectorAll('[data-rating]')].map(e=>e.dataset.rating+': '+(e.value==='0'?'nicht bewertet':e.value+'/5')).join('\n')+'\n'+$('notes').value;try{if(navigator.share){await navigator.share({text,title:'Tacho Testfeedback'});toast('Feedback geteilt.')}else if(navigator.clipboard){await navigator.clipboard.writeText(text);toast('Feedback kopiert.')}else{const blob=new Blob([text],{type:'text/plain'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='Tacho-Feedback.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);toast('Feedback-Datei erstellt.')}}catch(e){if(e.name!=='AbortError')toast('Feedback konnte nicht geteilt werden.')}};
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend();else resume()});
window.addEventListener('pagehide',suspend);
window.addEventListener('pageshow',e=>{if(e.persisted)resume()});
media.addEventListener?.('change',applyTheme);window.addEventListener('resize',render);
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelectorAll('dialog[open]').forEach(x=>x.close())});
setInterval(()=>{if(engine.running)render()},1000);applyTheme();resume();if('serviceWorker'in navigator&&window.isSecureContext)navigator.serviceWorker.register('./sw.js').catch(()=>{});
