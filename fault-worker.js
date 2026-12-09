importScripts("fault-engine.js?v=2.41.0");
self.onmessage=function(event){
  const {id,type,payload}=event.data;
  try{
    if(type==="searchMarch")payload.onProgress=progress=>self.postMessage({id,event:"progress",progress});
    const result=type==="searchMarch"?(payload.wordOriented?self.FaultEngine.searchWom:self.FaultEngine.searchMarch)(payload):type==="synthesize"?self.FaultEngine.synthesize(payload):type==="simulateWom"?self.FaultEngine.simulateWom(payload):type==="simulate"?self.FaultEngine.simulate(payload):type==="analyze"?self.FaultEngine.analyze(payload):type==="optimize"?self.FaultEngine.optimize(payload):(()=>{throw new Error("Unknown worker request")})();
    self.postMessage({id,ok:true,result});
  }catch(error){self.postMessage({id,ok:false,error:error&&error.message?error.message:String(error)})}
};
