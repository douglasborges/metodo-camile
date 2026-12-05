import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {initialState,prepareState,mergeBackup,setTheory,setReview,setLawCheck,appendSession,OLD_STORAGE_KEY} from '../src/imbituba-state.js';
import {advanceCycle} from '../src/imbituba-cycle.js';

const META='metodo-et-camile-drive-sync-meta-v1';
function harness(local, {readOnly=false, remote, meta={}}={}) {
  class MemoryStorage {
    constructor(){this.data=new Map();}
    getItem(key){return this.data.get(key)??null;}
    setItem(key,value){this.data.set(key,String(value));}
    removeItem(key){this.data.delete(key);}
  }
  const storage=new MemoryStorage();
  storage.setItem(OLD_STORAGE_KEY,JSON.stringify(local));
  storage.setItem(META,JSON.stringify(meta));
  const requests=[],events=[],timers=[];
  let reloads=0,confirms=0;
  const node=()=>({dataset:{},textContent:'',getAttribute(){return '';},setAttribute(){},addEventListener(){}});
  const window={addEventListener(){},dispatchEvent(event){events.push(event.type);},
    confirm(){confirms++;return true;},__CAMILE_PREPARE_STATE__:prepareState,__CAMILE_MERGE_STATES__:mergeBackup};
  const context=vm.createContext({
    window,document:{readyState:'loading',addEventListener(){},querySelector(){return null;},
      createElement:node,contains(){return false;},body:{appendChild(){}},head:{appendChild(){}}},
    location:{search:readOnly?'?mode=read':'',origin:'https://douglasborges.github.io',reload(){reloads++;}},
    Storage:MemoryStorage,localStorage:storage,sessionStorage:new MemoryStorage(),
    navigator:{onLine:true},Headers,Blob,URLSearchParams,Event,Date,Promise,
    setTimeout(fn,ms){timers.push({fn,ms});return timers.length;},clearTimeout(){},
    setInterval(){return 1;},clearInterval(){},queueMicrotask(){},
    console:{warn(){},error(){}},
    fetch:async(url,options={})=>{
      requests.push({url,method:options.method||'GET'});
      const value=url.includes('/about?')?{user:{displayName:'Conta de teste'}}:
        url.includes('alt=media')?remote:{id:'remote-file',modifiedTime:'2026-12-04T12:00:00Z'};
      return new Response(JSON.stringify(value),{status:200});
    }
  });
  let source=fs.readFileSync(new URL('../drive-sync.js',import.meta.url),'utf8');
  source=source.replace(/\}\)\(\);\s*$/,`window.testDrive={applyRemoteState,reconcile,syncNow,hasMeaningfulLocalData,boot,
    authorize(){accessToken='test-only-token';tokenExpiresAt=Date.now()+3600000;},
    metadata(){return JSON.parse(JSON.stringify(meta));}};})();`);
  vm.runInContext(source,context);
  return {storage,requests,events,timers,window,api:window.testDrive,
    state:()=>JSON.parse(storage.getItem(OLD_STORAGE_KEY)),reloads:()=>reloads,confirms:()=>confirms};
}
function oldSnapshot(count=47){
  const state=initialState();delete state.imbituba;delete state.imbitubaCycle;
  state.imaOnly={version:'3.2.2-ima-pausa-afo-exatas-20261118'};
  state.imaCycle={index:11,minutesInPosition:0};
  state.updatedAt='2026-12-02T18:53:53.187Z';
  state.sessions=Array.from({length:count},(_,i)=>({id:'historical-'+i,date:'2026-11-30',
    subjectId:'port',unitId:'port-u-1',activity:'theory',minutes:10,questions:0,correct:0,title:'Aula 1'}));
  return state;
}

test('Drive antigo incorpora 47 sessões sem reiniciar ciclo, revisão, lei ou desmarcação local',()=>{
  let local=initialState();
  local=appendSession(local,{subjectId:'port',unitId:'port-u-13',date:'2026-12-04',minutes:15});
  local=advanceCycle(advanceCycle(local));
  local=setTheory(local,'port','port-u-12',false,'2026-12-04');
  local=setReview(local,{date:'2026-12-04',kind:'night',subjectId:'port',minutes:15,done:true});
  local=setLawCheck(local,{date:'2026-12-04',normId:'cf-recorte',minutes:20,done:true});
  const h=harness(local),remote=oldSnapshot();
  h.api.applyRemoteState({state:remote,updatedAt:remote.updatedAt});
  const saved=h.state();
  assert.equal(saved.sessions.length,48);
  assert.equal(saved.imbitubaCycle.index,2);
  assert.equal(saved.subjects[0].units.find(unit=>unit.id==='port-u-12').theoryDone,false);
  assert.equal(saved.reviews.entries[0].done,true);
  assert.equal(saved.legislation.sessions[0].done,true);
  assert.equal(h.api.metadata().dirty,true);
  assert.equal(h.reloads(),0);
  assert.deepEqual(h.events,['metodo-et-state-applied']);
  assert.ok([...h.storage.data].some(([key,value])=>key.startsWith('metodo-et:camile:before-drive-replace:')&&value===JSON.stringify(local)));
});

test('seed de progresso não é confundido com diário pessoal nem enviado sobre o remoto',async()=>{
  const remote=oldSnapshot();
  const h=harness(initialState(),{remote});h.api.authorize();
  assert.equal(h.api.hasMeaningfulLocalData(initialState()),false);
  await h.api.reconcile({id:'remote-file',modifiedTime:remote.updatedAt},{initial:true});
  assert.equal(h.state().sessions.length,47);
  assert.equal(h.confirms(),0);
  assert.equal(h.requests.some(row=>row.method==='POST'||row.method==='PATCH'),false);
});

test('modo consulta lê e migra uma única vez, sem envio nem reload contínuo',async()=>{
  const remote=oldSnapshot();
  const h=harness(initialState(),{readOnly:true,remote,meta:{remoteFileId:'remote-file'}});h.api.authorize();
  await h.api.syncNow({initial:true});
  assert.equal(h.state().sessions.length,47);
  assert.equal(h.api.metadata().dirty,false);
  assert.equal(h.events.length,1);
  await h.api.syncNow({initial:true});
  assert.equal(h.events.length,1,'mesmo remoto não deve reaplicar migração');
  assert.equal(h.reloads(),0);
  assert.equal(h.requests.some(row=>row.method!=='GET'),false);
});

test('migração do currículo marca sincronização pendente sem fabricar novo updatedAt',()=>{
  const local=initialState();local.updatedAt='2026-12-02T18:53:53.187Z';
  const h=harness(local);h.window.__CAMILE_CURRICULUM_MIGRATED__=true;
  h.api.boot();
  assert.equal(h.api.metadata().dirty,true);
  assert.equal(h.state().updatedAt,'2026-12-02T18:53:53.187Z');
});

test('download aguarda o módulo atual e nunca persiste plano antigo se ele não carregou',()=>{
  const local=initialState(),h=harness(local);delete h.window.__CAMILE_PREPARE_STATE__;
  assert.throws(()=>h.api.applyRemoteState({state:oldSnapshot()}),/ainda está carregando/);
  assert.equal(h.storage.getItem(OLD_STORAGE_KEY),JSON.stringify(local));
});
