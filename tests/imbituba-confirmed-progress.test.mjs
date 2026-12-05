import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState,prepareState,setTheory,getUnit,nextLessons,CONFIRMED_BACKUP_VERSION} from '../src/imbituba-state.js';
import {advanceCycle} from '../src/imbituba-cycle.js';

test('cópia antiga com apenas A01–A08 recebe a confirmação A09–A12 sem inventar sessões',()=>{
 const old=initialState();delete old.imbituba;delete old.imbitubaCycle;
 old.imaOnly={version:'3.2.2'};old.updatedAt='2026-12-04T12:00:00Z';
 for(let n=9;n<=12;n++)Object.assign(getUnit(old,'port','port-u-'+n),{theoryDone:false,theoryDate:''});
 getUnit(old,'dad','ima-tha-dad-05').theoryDone=false;
 getUnit(old,'dad','ima-tha-dad-05').parts.forEach(part=>part.done=false);
 const next=prepareState(old);
 assert.equal(nextLessons(next,'port',1)[0].id,'port-u-13');
 assert.equal(nextLessons(next,'dad',1)[0].id,'ima-tha-dad-06');
 assert.equal(next.sessions.length,0);
 assert.equal(next.updatedAt,old.updatedAt);
 assert.equal(next.imbituba.confirmedBackupVersion,CONFIRMED_BACKUP_VERSION);
});

test('corrigir v4.0.0 preserva cursor, mas reconhece o progresso que faltava no navegador',()=>{
 let old=advanceCycle(initialState());
 old.imbituba.version='4.0.0-imbituba-20261204';delete old.imbituba.confirmedBackupVersion;
 for(let n=9;n<=12;n++)getUnit(old,'port','port-u-'+n).theoryDone=false;
 const next=prepareState(old);
 assert.equal(next.imbitubaCycle.index,1);
 assert.equal(nextLessons(next,'port',1)[0].id,'port-u-13');
 assert.deepEqual(prepareState(next),next);
});

test('desmarcação explícita prevalece e a confirmação não é reaplicada em versões posteriores',()=>{
 let old=initialState();old=setTheory(old,'port','port-u-12',false,'2026-12-04');
 old.imbituba.version='4.0.0-imbituba-20261204';delete old.imbituba.confirmedBackupVersion;
 let next=prepareState(old);
 assert.equal(getUnit(next,'port','port-u-12').theoryDone,false);
 delete getUnit(next,'port','port-u-12').progressEditedAt;
 next.imbituba.version='versão-anterior';
 next=prepareState(next);
 assert.equal(getUnit(next,'port','port-u-12').theoryDone,false);
});
