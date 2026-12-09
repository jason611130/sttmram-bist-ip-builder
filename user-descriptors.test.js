'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),E=require('./fault-engine.js');
const seq=s=>[{direction:'up',operations:s.split(' ').map(x=>({kind:x.startsWith('idle')?'idle':x.startsWith('ws')?'ws':x[0],pattern:x.match(/[01]$/)[0]}))}];
const simulate=(id,ops,extra={})=>E.simulate({profile:'sttmram',memory:{depth:2,dataWidth:2},faults:[id],sequence:seq(ops),maxInstances:1000,...extra}).models[0];
const source=E.descriptorSource('sttmram','TF');assert.ok(source.includes('STATE := 0'));assert.equal(E.parseDescriptorSource(source)[0].presentState.VTM,0);
assert.equal(simulate('TF','w1 r1').coverage,50);assert.equal(simulate('TF','w1 w1 r1').coverage,50);
assert.equal(simulate('WDF','w1 r1').coverage,0,'transition write cannot activate nontransition WDF');
assert.equal(simulate('WDF','w1 w1 r1').coverage,50);
assert.equal(simulate('RDF','w0 r0').coverage,50);assert.equal(simulate('DRF','w0 r0').coverage,0);
assert.equal(simulate('DRF','w0 r0 r0').coverage,50);assert.equal(simulate('IRF','w0 r0').coverage,50);
assert.equal(simulate('dIRF','w0 r0 r0 r0').coverage,0);assert.equal(simulate('dIRF','w0 r0 r0 r0 r0').coverage,50);
const noState=E.parseDescriptorSource('# T\nSTATE := 1\nAGR := W1\nSPT := @\nVTM := R1\nRCV := W0');
assert.equal(simulate('TF','w0 w1 r1',{descriptorOverrides:{TF:{ramsesVariants:noState}}}).coverage,0,'STATE must be checked before AGR, not after write');
assert.equal(simulate('TF','w1 w1 r1',{descriptorOverrides:{TF:{ramsesVariants:noState}}}).coverage,100);
assert.equal(E.parseDescriptorSource(E.descriptorSource('sttmram','dIRF'))[0].agr[0].repeat,4);
assert.throws(()=>E.parseDescriptorSource('# A\nSTATE := 2\nAGR := W0\nSPT := @\nVTM := R0\nRCV := W1'),/STATE/);
assert.equal(simulate('RTF','w0 r0').status,'not-applicable');assert.equal(simulate('SWF','w0 w1 r1').status,'not-applicable');
assert.equal(simulate('SWF','w0 ws1 r1').coverage,50);
assert.equal(simulate('RTF','w1 idle1 w0 r0').coverage,0,'RTF1 preserves user W0 recovery');
for(const id of ['TRDF','TWF'])assert.equal(simulate(id,'w0 r0 w1 r1',{descriptorOverrides:{[id]:{supported:true}}}).coverage,null,'stochastic fault requires occurrence model even after editor save');
// Precondition of a coupling descriptor belongs to VTM, while UTR is AGR's transition.
const v=E.profileOverrides('sttmram').CFwd.ramsesVariants[0];assert.deepEqual(v.presentState,{VTM:0});assert.equal(v.agr[0].flag,'UTR');
// Recovery applies after activation, never to the same activating write.
const t=E.parseDescriptorSource('# T\nSTATE := 0\nAGR := W1\nSPT := @\nVTM := R1\nRCV := W1');
assert.equal(simulate('TF','w0 w1 r1',{descriptorOverrides:{TF:{ramsesVariants:t}}}).coverage,100);
assert.equal(simulate('TF','w0 w1 w1 r1',{descriptorOverrides:{TF:{ramsesVariants:t}}}).coverage,0);
// Replay and the actual simulator use the same defaults, STATE and timing rules.
const ui=fs.readFileSync(require.resolve('./fault-simulator.js'),'utf8');
const build=new Function('FaultEngine',ui.slice(ui.indexOf('const replayBit='),ui.indexOf('function stopFaultReplay'))+';return buildFaultReplay;')(E);
for(const id of ['SAF','TF','RDF','WDF','IRF','DRF','dIRF'])for(const variant of E.profileOverrides('sttmram')[id].ramsesVariants){
 for(const ops of ['w0 r0','w1 w1 r1','w0 r0 r0 r0 r0','w1 r1 r1 r1 r1']){
  const expected=simulate(id,ops,{descriptorOverrides:{[id]:{ramsesVariants:[variant]}}}).detected>0;
  assert.equal(build(variant,seq(ops)).frames.some(f=>f.status.key==='detected'),expected,`${id}/${variant.id}: ${ops}`);
 }
}
console.log('User STATE descriptors, recovery timing, read distinction, availability and replay parity passed');
