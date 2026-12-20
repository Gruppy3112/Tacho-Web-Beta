export const modes=[['auto','Automatik (Skala)',0],['walk','Gehen',15],['hike','Wandern',15],['run','Joggen',25],['skate','Inlineskaten',50],['bike','Fahrrad',60],['ebike','E-Bike',60],['scooter','E-Scooter',40],['subway','U-Bahn',120],['tram','Straßenbahn',120],['bus','Bus',140],['car','Auto',520],['motorbike','Motorrad',260],['train','Zug',800],['boat','Boot',120],['plane','Flugzeug',2000]];
export const emptyTotals=()=>({metres:0,seconds:0,maximum:0});
export function distance(a,b){const k=Math.PI/180;const h=Math.sin((b.lat-a.lat)*k/2)**2+Math.cos(a.lat*k)*Math.cos(b.lat*k)*Math.sin((b.lon-a.lon)*k/2)**2;return 12742000*Math.asin(Math.sqrt(Math.max(0,Math.min(1,h))));}
export function scale(mode,kmh,mph){const m=modes.find(x=>x[0]===mode)||modes[0];const v=Number.isFinite(kmh)?Math.max(0,kmh):0;const b=m[2]|| (v<=12?15:v<=24?30:v<=55?60:v<=110?120:v<=240?260:v<=380?400:1000);let r=Math.max(b,v*1.03);if(!mph&&r===b)return b;r*=mph?.621371:1;const step=r<=30?5:r<=100?10:r<=300?20:100;return Math.ceil(r/step)*step;}
export class Engine {
 constructor(totals=emptyTotals()){this.totals=Object.fromEntries(Object.keys(emptyTotals()).map(k=>[k,Number.isFinite(totals[k])&&totals[k]>=0?totals[k]:0]));this.running=false;this.clear('Bereit');}
 clear(status='GPS wird gesucht'){this.anchor=null;this.last=null;this.rawCandidate=null;this.recent=[];this.reading={speed:null,accuracy:null,status,at:null};}
 start(){this.running=true;this.clear();}
 stop(status='Pausiert'){this.running=false;this.clear(status);}
 reset(){this.totals=emptyTotals();this.clear(this.running?'GPS wird gesucht':'Bereit');}
 current(now=Date.now()){if(this.running&&this.reading.at!==null&&now-this.reading.at>8000)return {speed:null,accuracy:null,status:'GPS-Signal verloren',at:null};return this.reading;}
 sample(f,mode,now=Date.now()){
  if(!this.running||!Number.isFinite(f.at)||f.at>now+1000||now-f.at>12000||(this.last&&f.at<=this.last.at))return false;
  const valid=Number.isFinite(f.lat)&&Math.abs(f.lat)<=90&&Number.isFinite(f.lon)&&Math.abs(f.lon)<=180&&Number.isFinite(f.acc)&&f.acc>=0&&f.acc<=50;
  if(!valid){this.clear('GPS ungenau');return false;}
  if(this.last&&f.at-this.last.at>15000)this.clear('GPS wird neu gesucht');
  const ceiling=['walk','hike'].includes(mode)?3.5:650;
  if(!this.anchor)this.anchor=f;
  const dt=(f.at-this.anchor.at)/1000, d=distance(this.anchor,f), noise=Math.max(2.5,Math.hypot(f.acc,this.anchor.acc)*.75);
  const observed=dt>=3&&dt<=15?d/dt:null;
  // Browser speed accuracy is unavailable on many devices. Require consistency and distance plausibility.
  let raw=Number.isFinite(f.raw)&&f.raw>=0&&f.raw<=ceiling?f.raw:null;
  if(raw!==null && observed!==null && Math.abs(raw-observed)>Math.max(1.7,noise/dt*1.5))raw=null;
  let confirmed=null;
  if(raw!==null){if(this.rawCandidate!==null&&Math.abs(raw-this.rawCandidate)<2.0)confirmed=raw;this.rawCandidate=raw;}else this.rawCandidate=null;
  let estimate=null;
  if(dt>=3&&dt<=15 && d>=noise && observed!==null && observed<=ceiling){estimate=observed;this.totals.metres+=d;this.totals.seconds+=dt;this.anchor=f;}
  else if(dt>=10&&dt<=15 && d<noise){estimate=0;this.totals.seconds+=dt;this.anchor=f;}
  else if(dt>15 || (dt>=3&&observed!==null&&observed>ceiling)){this.anchor=f;this.recent=[];this.rawCandidate=null;confirmed=null;}
  let speed=estimate!==null?estimate:confirmed;
  if(speed!==null){this.recent.push(speed);if(this.recent.length>3)this.recent.shift();const sorted=[...this.recent].sort((a,b)=>a-b);if(sorted.length>=3)speed=sorted[1];}
  // A raw-only sample is not counted toward max until corroborated by coordinate motion.
  if(estimate!==null)this.totals.maximum=Math.max(this.totals.maximum,estimate);
  this.reading={speed,accuracy:f.acc,status:speed===null?'GPS wird geprüft':f.acc<=10?'GPS-Signal gut':'GPS-Signal mittel',at:f.at};
  this.last=f;return true;
 }
}
