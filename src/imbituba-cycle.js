/** Ciclo contínuo da Camile. IDs técnicos antigos preservam a ligação com o diário. */
export const CYCLE_VERSION='camile-imbituba-cycle-20261204-v1';
export const CYCLE_SLOT_MINUTES=60;
export const STUDY_CYCLE=Object.freeze(['port','dad','ti-ima','dcon','port','dcon','rl-ima','dad']);
const copy=value=>JSON.parse(JSON.stringify(value));

function normalized(state){
 const previous=state.imbitubaCycle;
 if(previous?.version!==CYCLE_VERSION)return {version:CYCLE_VERSION,index:0,minutesInPosition:0,roundsCompleted:0,transitions:[]};
 return {...copy(previous),version:CYCLE_VERSION,
  index:Number.isInteger(previous.index)?Math.max(0,Math.min(7,previous.index)):0,
  minutesInPosition:Number.isInteger(previous.minutesInPosition)?Math.max(0,Math.min(59,previous.minutesInPosition)):0,
  roundsCompleted:Math.max(0,Number(previous.roundsCompleted)||0),
  transitions:Array.isArray(previous.transitions)?copy(previous.transitions):[]};
}
export function migrateCycle(state){const out=copy(state);out.imbitubaCycle=normalized(out);return out;}
export function cycleTargets(){
 return STUDY_CYCLE.reduce((result,id)=>({...result,[id]:(result[id]||0)+CYCLE_SLOT_MINUTES}),{});
}
export function cycleSnapshot(state){
 const cursor=normalized(state);
 return {...cursor,plan:[...STUDY_CYCLE],number:cursor.index+1,totalPositions:STUDY_CYCLE.length,
  subjectId:STUDY_CYCLE[cursor.index],nextSubjectId:STUDY_CYCLE[(cursor.index+1)%STUDY_CYCLE.length],
  nextPositionNumber:(cursor.index+1)%STUDY_CYCLE.length+1,
  remaining:CYCLE_SLOT_MINUTES-cursor.minutesInPosition,slotMinutes:CYCLE_SLOT_MINUTES,
  targetMinutes:CYCLE_SLOT_MINUTES*STUDY_CYCLE.length,weeklyMinutes:cycleTargets()};
}
export const isPausedSubject=()=>false;
export const pausedSubjects=()=>[];
function next(state,source,minutesAtAdvance){
 const cursor=normalized(state),from=cursor.index;
 cursor.transitions.push({id:'imbituba-cycle-'+(state.sessions?.length||0)+'-'+(cursor.transitions.length+1),
  from,to:(from+1)%STUDY_CYCLE.length,subjectId:STUDY_CYCLE[from],source,
  minutesAtAdvance:minutesAtAdvance??cursor.minutesInPosition});
 cursor.index=(from+1)%STUDY_CYCLE.length;cursor.minutesInPosition=0;
 if(cursor.index===0)cursor.roundsCompleted++;
 state.imbitubaCycle=cursor;return state;
}
export function advanceCycle(state){return next(copy(state),'manual');}
export function creditCycleSession(state,subjectId,minutes){
 const out=copy(state),cursor=normalized(out);
 if(STUDY_CYCLE[cursor.index]!==subjectId)throw Error('Registre a disciplina da posição atual do ciclo.');
 if(!Number.isInteger(minutes)||minutes<1||minutes>600)throw Error('Tempo de estudo inválido.');
 const credited=cursor.minutesInPosition+minutes;
 cursor.minutesInPosition=Math.min(59,credited);out.imbitubaCycle=cursor;
 // A passagem pertence a uma única disciplina. Excedentes são tempo real dela,
 // nunca crédito automático para matérias ainda não estudadas.
 return credited>=CYCLE_SLOT_MINUTES?next(out,'study',credited):out;
}
