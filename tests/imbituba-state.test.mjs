import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState,prepareState,getUnit,nextLessons,setTheory,setPart,setPortugueseTopic,
 appendSession,lawPlan,setLawCheck,reviewChecklist,setReview,mergeBackup,ACTIVE_SUBJECT_IDS} from '../src/imbituba-state.js';
import {STUDY_CYCLE,cycleSnapshot,advanceCycle,creditCycleSession} from '../src/imbituba-cycle.js';

const fixture=()=>({version:1,updatedAt:'2026-12-02T18:53:53.187Z',settings:{focus:'IMA'},
 subjects:[
  {id:'port',course:'Marcello',units:[{id:'port-u-13',theoryDone:true,theoryDate:'2026-12-03',studiedTopic:'Tópico já estudado',notes:'Anotação pessoal',parts:[]}]},
  {id:'dad',units:[{id:'ima-tha-dad-05',theoryDone:true,theoryDate:'2026-12-01',parts:[{id:'ima-tha-dad-05-v01',number:1,done:true},{id:'ima-tha-dad-05-v02',number:2,done:true}]},
   {id:'IMA-DAD-LEI6745',title:'Lei estadual antiga',theoryDone:true,notes:'Histórico preservado'}]},
  {id:'ti-ima',units:[{id:'IMA-TI-R15',theoryDone:false,parts:[{id:'IMA-TI-R15-v01',number:1,done:true,customNote:'Não perder'}]},
   {id:'IMA-TI-R67',title:'IA anterior',theoryDone:false,parts:[]}]},
  {id:'dcon',units:[{id:'dcon-u-2',theoryDone:true,exerciseVideoDone:true,parts:Array.from({length:25},(_,i)=>({id:'dcon-u-2-v'+String(i+1).padStart(2,'0'),number:i+1,done:true}))},
   {id:'ESTRATEGIA-DCON-05',theoryDone:false,parts:[{id:'ESTRATEGIA-DCON-05-v01',number:1,done:true},{id:'ESTRATEGIA-DCON-05-v02',number:2,done:true},{id:'ESTRATEGIA-DCON-05-v03',number:3,done:true}]}]},
  {id:'afo',course:'Histórico',units:[{id:'old-afo',theoryDone:true}]}
 ],sessions:[{id:'prior-session',date:'2026-11-30',subjectId:'port',unitId:'port-u-1',minutes:120,questions:0,correct:0,privateAnnotation:'Preservar literalmente'},
 {id:'old-afo-session',date:'2026-11-17',subjectId:'afo',unitId:'old-afo',minutes:90}],
 imports:[{description:'Importação antiga sem ID'}],archive:[{note:'Arquivo sem ID 1'},{note:'Arquivo sem ID 2'}],
 imaCycle:{index:11,minutesInPosition:35,transitions:[{from:9,to:11}]},
 imaStudyPause:{subjectIds:['afo','rl-ima']},
 legislation:{sessions:[{id:'old-law',date:'2026-11-20',normId:'old-ima-law',minutes:15}]},
 imaProgressReadout:{portConfirmedThrough:8}});

test('fresh state saves verified progress without fabricating diary entries',()=>{
 const state=initialState();
 assert.deepEqual(state.subjects.map(s=>s.id),ACTIVE_SUBJECT_IDS);
 assert.equal(nextLessons(state,'port',1)[0].id,'port-u-13');
 assert.equal(nextLessons(state,'dad',1)[0].id,'ima-tha-dad-06');
 assert.equal(getUnit(state,'dcon','dcon-u-2').parts.filter(p=>p.done).length,25);
 assert.equal(getUnit(state,'dcon','ESTRATEGIA-DCON-05').parts.filter(p=>p.done).length,3);
 assert.equal(getUnit(state,'dcon','NELMA-DCON-03').theoryDone,false);
 assert.equal(state.sessions.length,0);
 assert.equal(state.legislation.sessions.length,0);
});
test('migration is idempotent, preserves exact diary and archives retired curricula',()=>{
 const raw=fixture(),before=structuredClone(raw),state=prepareState(raw);
 assert.deepEqual(raw,before);
 assert.deepEqual(state.sessions,raw.sessions);
 assert.deepEqual(state.imports,raw.imports);
 assert.deepEqual(state.archive,raw.archive);
 assert.deepEqual(state.previousPlans.imaCycle,raw.imaCycle);
 assert.equal(state.archivedSubjects.find(s=>s.id==='afo').units[0].theoryDone,true);
 assert.equal(state.archivedLegislation.sessions[0].normId,'old-ima-law');
 assert.equal(state.legislation.sessions.length,0);
 assert.equal(state.subjects.find(s=>s.id==='dad').archivedUnits[0].id,'IMA-DAD-LEI6745');
 assert.equal(getUnit(state,'port','port-u-13').notes,'Anotação pessoal');
 assert.equal(getUnit(state,'ti-ima','rs-info-15').parts[0].done,true);
 assert.equal(getUnit(state,'ti-ima','rs-info-15').parts[0].customNote,'Não perder');
 assert.ok(state.subjects.find(s=>s.id==='ti-ima').archivedUnits.some(u=>u.id==='IMA-TI-R67'));
 assert.deepEqual(prepareState(state),state);
 assert.equal(state.imbitubaCycle.index,0);
 assert.equal(state.imbitubaCycle.minutesInPosition,0);
});
test('new cycle follows exact eight slots, including reactivated RL',()=>{
 let state=initialState();const visited=[];
 for(let i=0;i<8;i++){visited.push(cycleSnapshot(state).subjectId);state=creditCycleSession(state,STUDY_CYCLE[i],60);}
 assert.deepEqual(visited,['port','dad','ti-ima','dcon','port','dcon','rl-ima','dad']);
 assert.equal(cycleSnapshot(state).index,0);assert.equal(cycleSnapshot(state).roundsCompleted,1);
 state=creditCycleSession(state,'port',25);assert.equal(cycleSnapshot(state).remaining,35);
 state=creditCycleSession(state,'port',35);assert.equal(cycleSnapshot(state).subjectId,'dad');
 assert.equal(state.sessions.length,0);
});
test('manual advance and long session never invent hours for the next discipline',()=>{
 let state=initialState();state=creditCycleSession(state,'port',180);
 assert.equal(cycleSnapshot(state).subjectId,'dad');assert.equal(cycleSnapshot(state).minutesInPosition,0);
 state=advanceCycle(state);assert.equal(cycleSnapshot(state).subjectId,'ti-ima');assert.equal(state.sessions.length,0);
 assert.throws(()=>creditCycleSession(state,'port',60),/posição atual/);
});
test('append real sessions and checklist use distinct subjects rather than occurrence count',()=>{
 let state=initialState();
 for(const [subjectId,unitId] of [['port','port-u-13'],['port','port-u-14'],['dad','ima-tha-dad-06']])
  state=appendSession(state,{subjectId,unitId,date:'2026-12-02',minutes:30});
 const night=reviewChecklist(state,'2026-12-02','night');
 assert.deepEqual(night.map(row=>row.subjectId),['port','dad']);
 assert.deepEqual(reviewChecklist(state,'2026-12-03','previous').map(row=>row.subjectId),['port','dad']);
 assert.deepEqual(reviewChecklist(state,'2026-12-04','previous'),[]);
 state=setReview(state,{date:'2026-12-02',kind:'night',subjectId:'port',minutes:15});
 state=setReview(state,{date:'2026-12-02',kind:'night',subjectId:'port',minutes:10});
 assert.equal(state.reviews.entries.length,1);assert.equal(state.sessions.length,3);
 assert.equal(reviewChecklist(state,'2026-12-03','previous')[0].done,false);
 assert.throws(()=>setReview(state,{date:'2026-12-02',kind:'night',subjectId:'port',minutes:9}),/10 a 15/);
});
test('completion events create review obligations without fabricated time entries',()=>{
 let state=initialState();state=setTheory(state,'port','port-u-13',true,'2026-12-03');
 state=setPart(state,'dcon','ESTRATEGIA-DCON-05','ESTRATEGIA-DCON-05-v04',true,'2026-12-03');
 assert.equal(state.sessions.length,0);
 assert.deepEqual(reviewChecklist(state,'2026-12-03','night').map(row=>row.subjectId),['port','dcon']);
 assert.deepEqual(reviewChecklist(state,'2026-12-04','previous').map(row=>row.subjectId),['port','dcon']);
 state=setPortugueseTopic(state,'port-u-13','Tema livre');assert.equal(getUnit(state,'port','port-u-13').theoryDone,true);
 assert.equal(getUnit(state,'port','port-u-13').title,'Aula 13');
});
test('laws alternate independently and checks are scoped to the date and individual norm',()=>{
 let state=initialState();
 assert.deepEqual(lawPlan(state,'2026-12-04').map(row=>row.id),['imbituba-regimento','cf-recorte','lgpd']);
 assert.deepEqual(lawPlan(state,'2026-12-05').map(row=>row.id),['imbituba-lei-organica','cf-recorte','lai']);
 assert.deepEqual(lawPlan(state,'2026-12-06').map(row=>row.id),['imbituba-lc1145','cf-recorte','lgpd']);
 state=setLawCheck(state,{date:'2026-12-02',normId:'cf-recorte',minutes:20,readingPoint:'Art. 3º'});
 state=setLawCheck(state,{date:'2026-12-02',normId:'cf-recorte',minutes:20,readingPoint:'Art. 5º'});
 assert.equal(state.legislation.sessions.length,1);
 assert.equal(lawPlan(state,'2026-12-02').filter(row=>row.done).length,1);
 assert.equal(lawPlan(state,'2026-12-03').filter(row=>row.done).length,0);
 assert.equal(lawPlan(state,'2026-12-03').find(row=>row.id==='cf-recorte').readingPoint,'Art. 5º');
 assert.equal(state.sessions.length,0);
 assert.throws(()=>setLawCheck(state,{date:'2026-12-02',normId:'old-ima-law'}),/três leituras/);
});
test('explicit unchecking survives reload and additive backup merge',()=>{
 let state=initialState();const older=structuredClone(state);
 state=setTheory(state,'port','port-u-12',false,'2026-12-03');
 state=setPart(state,'dcon','ESTRATEGIA-DCON-05','ESTRATEGIA-DCON-05-v03',false,'2026-12-03');
 state=prepareState(state);state=mergeBackup(state,older);
 assert.equal(getUnit(state,'port','port-u-12').theoryDone,false);
 assert.equal(getUnit(state,'dcon','ESTRATEGIA-DCON-05').parts[2].done,false);
 assert.equal(state.imbitubaCycle.index,0);
 assert.equal(state.sessions.length,0);
});
test('incoming sessions are additive and duplicate IDs never duplicate hours',()=>{
 const state=prepareState(fixture());let incoming=structuredClone(state);
 incoming=appendSession(incoming,{subjectId:'port',unitId:'port-u-14',date:'2026-12-03',minutes:30});
 let merged=mergeBackup(state,incoming);merged=mergeBackup(merged,incoming);
 assert.equal(merged.sessions.length,3);assert.equal(merged.archive.length,2);
 assert.deepEqual(merged.sessions.slice(0,2),state.sessions);
});
