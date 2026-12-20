// One high-accuracy watch at a time; no cached fixes or background gap bridging.
export class GpsConnection {
 constructor({geo, now=Date.now, schedule=setTimeout, cancel=clearTimeout, onFix, onStatus, onDenied}) {
  Object.assign(this,{geo,now,schedule,cancel,onFix,onStatus,onDenied});
  this.active=false;this.watch=null;this.timer=null;this.generation=0;this.failures=0;this.last=null;
 }
 start(){if(this.active)return;this.active=true;this.failures=0;this.connect();}
 stop(){this.active=false;this.disconnect();}
 disconnect(){++this.generation;if(this.timer!==null){this.cancel(this.timer);this.timer=null;}if(this.watch!==null){try{this.geo.clearWatch(this.watch)}catch{}this.watch=null;}this.last=null;}
 connect(){
  if(!this.active)return;
  this.disconnect();const gen=this.generation;
  this.onStatus('GPS wird gesucht');this.arm(gen,15000);
  try{
   const id=this.geo.watchPosition(pos=>{
    if(!this.active||gen!==this.generation)return;
    const time=this.now();
    if(!Number.isFinite(pos.timestamp)||pos.timestamp>time+1000||time-pos.timestamp>8000||(this.last!==null&&pos.timestamp<=this.last))return;
    this.last=pos.timestamp;this.failures=0;this.arm(gen,10000);
    this.onFix(pos);
   },err=>{
    if(!this.active||gen!==this.generation)return;
    if(err.code===1){this.stop();this.onDenied();return;}
    this.retry(gen,err.code===3?'GPS-Signal wird neu gesucht':'GPS nicht verfügbar – neuer Versuch');
   },{enableHighAccuracy:true,maximumAge:0,timeout:15000});
   if(this.active&&gen===this.generation)this.watch=id;else this.geo.clearWatch(id);
  }catch{this.retry(gen,'GPS nicht verfügbar – neuer Versuch');}
 }
 arm(gen,delay){
  if(this.timer!==null)this.cancel(this.timer);
  this.timer=this.schedule(()=>{this.timer=null;this.retry(gen,'GPS-Signal verloren – neuer Versuch')},delay);
 }
 retry(gen,message){
  if(!this.active||gen!==this.generation)return;
  this.disconnect();this.onStatus(message);
  const wait=Math.min(15000,1000*2**Math.min(this.failures++,4));
  const next=this.generation;
  this.timer=this.schedule(()=>{this.timer=null;if(this.active&&next===this.generation)this.connect()},wait);
 }
}
