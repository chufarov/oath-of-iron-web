export const PRESETS=Object.freeze({
 low: Object.freeze({dpr:.70,pixels:300_000,hz:30,rain:45,shadow:0,far:48,fast:true}),
 balanced: Object.freeze({dpr:1.10,pixels:1_050_000,hz:60,rain:140,shadow:768,far:72,fast:false}),
 high: Object.freeze({dpr:1.65,pixels:2_500_000,hz:60,rain:300,shadow:1536,far:105,fast:false})
});
const modes=Object.freeze({light:'low',detail:'high',auto:'auto',low:'low',balanced:'balanced',high:'high'});
export function normalizeMode(v){return typeof v==='string'&&Object.hasOwn(modes,v)?modes[v]:'auto';}
export const effectiveDpr=(preset,width,height,deviceDpr=1,mult=1)=>{
 const area=Math.max(1,width*height);
 return Math.max(.05,Math.min(deviceDpr,preset.dpr,Math.sqrt(preset.pixels/area))*mult);
};
const LADDER=[['low',.76],['low',1],['balanced',.78],['balanced',1],['high',.86],['high',1]];
export class GraphicsBudget{
 constructor(mode,{mobile=false,cores=8}={}){
  this.start=mobile||cores<=4?1:3;this.select(mode);
 }
 select(mode){
  this.mode=normalizeMode(mode);
  this.rung=this.mode==='auto'?this.start:this.mode==='low'?1:this.mode==='balanced'?3:5;
  this.resetSamples();return this.profile();
 }
 resetSamples(){this.elapsed=0;this.cooldown=0;this.healthy=0;this.samples=[];}
 profile(){
  const [tier,mult]=LADDER[this.rung];return {tier,mult,preset:PRESETS[tier]};
 }
 sample(ms){
  if(this.mode!=='auto'||ms<=0||ms>1000)return null;
  ms=Math.min(ms,250);
  this.elapsed+=ms;this.cooldown=Math.max(0,this.cooldown-ms);this.samples.push(ms);
  if(this.elapsed<1400)return null;
  const series=this.samples.sort((a,b)=>a-b),p75=series[Math.floor((series.length-1)*.75)];
  this.elapsed=0;this.samples=[];
  const slow=p75>(this.rung<=1?36:23);
  this.healthy=p75<=18?this.healthy+1:0;
  if(!this.cooldown&&slow&&this.rung>0){
   this.rung--;this.healthy=0;this.cooldown=3000;return this.profile();
  }
  if(!this.cooldown&&this.healthy>=7&&this.rung<5){
   this.rung++;this.healthy=0;this.cooldown=4500;return this.profile();
  }
  return null;
 }
}
