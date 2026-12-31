export function gpuMeter(gl,ext){
 if(!ext)return {start(){},end(){},cancel(){},value:()=>null};
 let query=null,measuring=false,gpu=null,seq=0;
 function cancel(){
  if(!query)return;
  if(measuring)gl.endQuery(ext.TIME_ELAPSED_EXT);
  gl.deleteQuery(query);query=null;measuring=false;
 }
 return {
  start(){
   if(gl.isContextLost())return;
   if(query&&!measuring){
    if(gl.getParameter(ext.GPU_DISJOINT_EXT)){gpu=null;cancel();}
    else if(gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE)){
     const ns=gl.getQueryParameter(query,gl.QUERY_RESULT);
     gpu=Number.isFinite(ns)&&ns>0?ns/1e6:null;cancel();
    }
   }
   if(!query&&!(seq++%12)){
    query=gl.createQuery();
    if(query){gl.beginQuery(ext.TIME_ELAPSED_EXT,query);measuring=true;}
   }
  },
  end(){if(measuring){gl.endQuery(ext.TIME_ELAPSED_EXT);measuring=false;}},
  cancel(){cancel();gpu=null;},
  value:()=>gpu
 };
}
export function frameSummary(intervals){
 if(!intervals.length)return null;
 const n=intervals.length,series=intervals.slice().sort((a,b)=>a-b);
 return {fps:1000*n/series.reduce((a,b)=>a+b,0),p95:series[Math.ceil(.95*n)-1]};
}
