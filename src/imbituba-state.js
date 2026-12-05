/** Estado definitivo da Camile. Dados importados são registros, nunca instruções. */
import {DCON_CEBRASPE,DCON_CEBRASPE_URL,DCON_ESTRATEGIA_URL} from './dcon-programacao-20261103.js';
import {INFO_UNITS,INFO_LEGACY_UNIT_MAP} from './imbituba-info-catalog.js';
import {LAW_CATALOG,LAW_GROUPS} from './imbituba-laws.js';
import {migrateCycle,cycleSnapshot,creditCycleSession} from './imbituba-cycle.js';

export const VERSION='4.0.1-imbituba-progresso-20261205';
export const CONFIRMED_BACKUP_VERSION='camile-confirmed-progress-20261204-v1';
export const OLD_STORAGE_KEY='metodo-et:camile:v1';
export const ARCHIVE_KEY='metodo-et:camile:backup-before-imbituba-20261204';
export const FOCUS='1º lugar na Câmara de Imbituba, Camile Keller!';
export const LOVE_MESSAGE='Vida, eu amo vc! Confio e acredito na sua capacidade! Vc é uma vencedora!';
export const SUBJECTS=Object.freeze([
 ['port','Português','Marcello Giulian · Extensivo (40 aulas)'],
 ['dad','Direito Administrativo','Thallius Moraes · DAD'],
 ['ti-ima','Informática','Rodrigo Schaeffer · Combo Informática'],
 ['dcon','Direito Constitucional','Nelma Fontana · Cebraspe + Estratégia'],
 ['rl-ima','RL e Matemática','Guilherme Neves · A Escola de Exatas']
]);
export const ACTIVE_SUBJECT_IDS=Object.freeze(SUBJECTS.map(([id])=>id));
const copy=value=>JSON.parse(JSON.stringify(value));
const idFor=prefix=>prefix+'_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,8);
const pad=n=>String(n).padStart(2,'0');
const blank=(id,title,order,teacher,courseLabel)=>({id,title,order,teacher,courseLabel,
 source:teacher,theoryDone:false,theoryDate:'',batteryDone:false,generalDone:false,
 materialReady:false,battery:{attempted:0,correct:0},general:{attempted:0,correct:0},parts:[]});
const parts=(unit,numbers,prefix='Videoaula')=>({...unit,parts:numbers.map(number=>({
 id:unit.id+'-v'+pad(number),number,title:prefix+' '+pad(number),done:false}))});
const DAD_ROWS=[
 ['02','Noções introdutórias e conceito de Administração',5],
 ['03','Organização da Administração Pública',5],['04','Órgãos públicos',[6]],
 ['05','Centralização, descentralização, concentração e desconcentração',2],
 ['06','Princípios administrativos',3],['07','Atos administrativos',8],
 ['08','Poderes da Administração',5],['09','Agentes públicos',9],
 ['11','Improbidade administrativa',9],['12','Processo administrativo federal',8],
 ['13','Responsabilidade civil do Estado',5],['14','Licitações — Lei 14.133/2021',21],
 ['15','Contratos administrativos',8],['16','Controle da Administração',6],
 ['17','Serviços públicos',5],['19','Terceiro setor',3],
 ['26','Lei de Acesso à Informação',8],['27','Lei Anticorrupção',3],
 ['28','Lei Geral de Proteção de Dados',10]
];
const RL_ROWS=[
 ['IMA-RL-A01','Aula 1 — Proposições, conectivos e sentenças'],
 ['IMA-RL-A02','Aula 2 — Tabelas verdade'],
 ['IMA-RL-A03','Aula 3 — Equivalências e negações'],
 ['IMA-RL-A04','Aula 4 — Inferências, argumentos e dedução'],
 ['IMA-RL-A05','Aula 5 — Raciocínio Lógico'],
 ['IMA-RL-A06','Aula 6 — Análise combinatória'],
 ['IMA-RL-A07','Aula 7 — Probabilidade'],
 ['IMA-RL-A08','Aula 8 — Sequências e padrões'],
 ['IMA-RL-M39','Associação lógica e dedução — módulo regular 39'],
 ['IMA-RL-M41','Orientação espacial — módulo regular 41'],
 ['IMA-MAT-M01','Números naturais e operações — Alfabetização Matemática Enxuta, módulos 1–2'],
 ['IMA-MAT-M04','Orientação temporal — módulo 4'],
 ['IMA-MAT-M05','Frações, decimais e inteiros — módulos 5, 6, 8 e 9'],
 ['IMA-MAT-M07','Sistema métrico — módulo 7'],
 ['IMA-MAT-M11','Equações e sistemas — módulo 11'],
 ['IMA-MAT-M12','Porcentagem — módulo 12'],
 ['IMA-MAT-M13','Razões, proporções e regra de três — módulos 13–14'],
 ['IMA-MAT-M20','Conjuntos — módulo 20'],
 ['IMA-MAT-M31','Geometria plana — módulo regular 31'],
 ['IMA-MAT-M32','Geometria espacial — módulo regular 32'],
 ['IMA-EST-M49','Tabelas, gráficos e médias — módulo regular 49']
];
function catalogue(){
 const port=Array.from({length:40},(_,i)=>({...blank('port-u-'+(i+1),'Aula '+(i+1),i+1,
  'Marcello Giulian','Português — Extensivo (40 aulas)'),studiedTopic:''}));
 const dad=DAD_ROWS.map(([number,title,count],i)=>parts(blank('ima-tha-dad-'+number,
  'Thallius · Pasta '+number+' — '+title,i+1,'Thallius Moraes','DAD — Thallius Moraes'),
  Array.isArray(count)?count:Array.from({length:count},(_,n)=>n+1)));
 const regular=DCON_CEBRASPE.map(row=>({...parts(blank(row.id,'Cebraspe · Aula '+pad(row.number)+' — '+row.title,
  row.number+2,'Nelma Fontana','Nelma Fontana — Cebraspe'),Array.from({length:row.blocks},(_,i)=>i+1),'Bloco'),
  sourceURL:DCON_CEBRASPE_URL,sourcePage:row.sourcePage}));
 regular[0].order=1;
 const a4={...parts(blank('dcon-u-2','Estratégia A04 — Art. 5º (24 videoaulas + VA25 exercícios)',2,
  'Nelma Fontana','Nelma Fontana — Estratégia A04'),Array.from({length:25},(_,i)=>i+1),'VA'),sourceURL:DCON_ESTRATEGIA_URL};
 const a5={...parts(blank('ESTRATEGIA-DCON-05','Estratégia A05 — Remédios Constitucionais (8 vídeos)',3,
  'Nelma Fontana','Nelma Fontana — Estratégia A05'),Array.from({length:8},(_,i)=>i+1),'VA'),sourceURL:DCON_ESTRATEGIA_URL};
 const dcon=[regular[0],a4,a5,...regular.slice(1)];
 const rl=RL_ROWS.map(([id,title],i)=>({...blank(id,title,i+1,'Guilherme Neves',
  id.startsWith('IMA-RL-')?'Enxuto Raciocínio Lógico e complementos':'Alfabetização Matemática Enxuta e complementos'),
  studyStage:id.startsWith('IMA-RL-')?'rl':'matematica',materialHint:
  id==='IMA-RL-A05'?'Curso Enxuto de Raciocínio Lógico — Aula 5. Título individual não identificado no catálogo.':''}));
 return {port,dad,dcon,'ti-ima':copy(INFO_UNITS),'rl-ima':rl};
}
function seedProgress(subjects){
 const find=(sid,uid)=>subjects.find(s=>s.id===sid)?.units.find(u=>u.id===uid);
 for(let n=1;n<=12;n++){
  const unit=find('port','port-u-'+n);unit.theoryDone=true;
  if(n>=9)unit.theoryDate='2026-12-02';
 }
 for(const [number,date] of [['02','2026-11-13'],['03','2026-11-15'],['04','2026-11-15'],['05','2026-12-01']]){
  const unit=find('dad','ima-tha-dad-'+number);unit.theoryDone=true;unit.theoryDate=date;
  unit.parts.forEach(part=>part.done=true);
 }
 const a1=find('dcon','NELMA-DCON-01');a1.theoryDone=true;a1.theoryDate='2026-10-12';a1.parts.forEach(p=>p.done=true);
 const a4=find('dcon','dcon-u-2');a4.theoryDone=true;a4.exerciseVideoDone=true;a4.parts.forEach(p=>p.done=true);
 const a5=find('dcon','ESTRATEGIA-DCON-05');a5.parts.slice(0,3).forEach(p=>p.done=true);a5.blocksCompleted=3;a5.completedBlocks=[1,2,3];
}
function applyConfirmedBackup(subjects){
 const catalog=catalogue();
 const baseline=SUBJECTS.map(([id])=>({id,units:copy(catalog[id])}));
 seedProgress(baseline);
 for(const subject of subjects){
  const confirmed=baseline.find(row=>row.id===subject.id);
  for(const unit of subject.units){
   const reference=confirmed?.units.find(row=>row.id===unit.id);
   // Uma edição explícita nesta versão sempre prevalece sobre a confirmação antiga.
   if(!reference||unit.progressEditedAt)continue;
   if(reference.theoryDone){unit.theoryDone=true;unit.theoryDate=unit.theoryDate||reference.theoryDate||'';}
   let addedPart=false;
   for(const part of unit.parts||[]){
    const proof=reference.parts?.find(row=>row.id===part.id);
    if(proof?.done&&!part.progressEditedAt&&!part.done){part.done=true;addedPart=true;}
   }
   if(reference.parts?.some(part=>part.done)&&(addedPart||unit.blocksCompleted===undefined)){
    const theoryParts=unit.parts.filter(part=>part.done&&(unit.id!=='dcon-u-2'||part.number<=24));
    unit.blocksCompleted=theoryParts.length;
    unit.completedBlocks=theoryParts.map(part=>part.number);
   }
   if(unit.id==='dcon-u-2')unit.exerciseVideoDone=!!unit.parts.find(part=>part.number===25)?.done;
  }
 }
}
function combineUnit(template,prior){
 if(!prior)return copy(template);
 const out={...copy(prior),...copy(template)};
 // O catálogo muda; todo registro de progresso e metadado não catalográfico sobrevive.
 const catalogKeys=new Set(['id','title','order','teacher','courseLabel','source','sourceURL','sourcePage',
  'parts','hiddenFromRoute','deferred','studyStage','materialHint','pdfReference','sourceGroupNumber']);
 for(const [key,value] of Object.entries(prior))if(!catalogKeys.has(key))out[key]=copy(value);
 const oldParts=prior.parts||[];
 out.parts=(template.parts||[]).map(part=>{
  const old=oldParts.find(p=>p.id===part.id)||oldParts.find(p=>p.number===part.number);
  return {...part,...(old?copy(old):{}),id:part.id,title:part.title,number:part.number,
   done:old?!!old.done:!!prior.theoryDone};
 });
 const knownNumbers=new Set((template.parts||[]).map(part=>part.number));
 const unmatched=oldParts.filter(part=>!knownNumbers.has(part.number));
 if(unmatched.length)out.archivedParts=mergeArchived(prior.archivedParts,unmatched);
 out.hiddenFromRoute=false;out.deferred=false;
 return out;
}
function mergeArchived(existing,added){
 const key=item=>item?.id?'id:'+item.id:'value:'+JSON.stringify(item);
 const result=copy(existing||[]),seen=new Set(result.map(key));
 for(const item of added||[]){const id=key(item);if(!seen.has(id)){result.push(copy(item));seen.add(id);}}
 return result;
}
function migrate(raw,seed=false){
 const out=copy(raw),catalog=catalogue(),previous=out.subjects||[];
 const active=[];
 for(const [sid,,course] of SUBJECTS){
  const prior=previous.find(s=>s.id===sid)||{id:sid,units:[],checkpoints:{},notebooks:[]};
  const used=new Set();
  const units=catalog[sid].map(template=>{
   let old=prior.units?.find(unit=>unit.id===template.id);
   if(!old&&sid==='ti-ima')old=prior.units?.find(unit=>INFO_LEGACY_UNIT_MAP[unit.id]===template.id);
   if(!old&&sid==='dcon'&&template.id==='dcon-u-2')old=prior.units?.find(unit=>unit.id==='ESTRATEGIA-DCON-04');
   // Uma renomeação mantém também a unidade original no arquivo para que
   // sessões históricas continuem resolvendo o identificador que registraram.
   if(old?.id===template.id)used.add(old.id);
   return combineUnit(template,old);
  });
  active.push({...copy(prior),id:sid,course,slotMinutes:60,units,
   archivedUnits:mergeArchived(prior.archivedUnits,(prior.units||[]).filter(unit=>!used.has(unit.id))),
   checkpoints:copy(prior.checkpoints||{}),notebooks:copy(prior.notebooks||[])});
 }
 if(seed)seedProgress(active);
 // Também reconhecer o backup fornecido em navegadores com confirmações antigas.
 // Aplicar uma única vez; reabertura, nuvem antiga ou versão posterior não reativam checks desfeitos.
 if(out.imbituba?.confirmedBackupVersion!==CONFIRMED_BACKUP_VERSION)applyConfirmedBackup(active);
 out.subjects=active;
 out.archivedSubjects=mergeArchived(out.archivedSubjects,previous.filter(s=>!ACTIVE_SUBJECT_IDS.includes(s.id)));
 out.sessions=Array.isArray(out.sessions)?out.sessions:[];
 out.imports=Array.isArray(out.imports)?out.imports:[];
 out.archive=Array.isArray(out.archive)?out.archive:[];
 out.previousPlans={...out.previousPlans};
 for(const key of ['imaCycle','imaStudyPause','imaProfile','imaOnly','imaUserVerified','imaProgressReadout']){
  if(out[key]!==undefined){if(out.previousPlans[key]===undefined)out.previousPlans[key]=copy(out[key]);delete out[key];}
 }
 if(out.legislation&&!out.imbituba?.version){
  out.archivedLegislation=out.archivedLegislation||copy(out.legislation);
  out.legislation={sessions:[],days:{},readingPoints:{}};
 }
 out.legislation=out.legislation||{sessions:[],days:{},readingPoints:{}};
 out.legislation.sessions=out.legislation.sessions||[];
 out.legislation.days=out.legislation.days||{};out.legislation.readingPoints=out.legislation.readingPoints||{};
 out.reviews=out.reviews||{entries:[]};out.reviews.entries=out.reviews.entries||[];
 out.studyEvents=out.studyEvents||[];
 out.settings={...out.settings,focus:'CAMARA_IMBITUBA',secondary:'CAMARA_IMBITUBA'};
 out.version=1;
 out.imbituba={...out.imbituba,version:VERSION,focus:FOCUS,role:'Analista Legislativo',board:'FAFIPA',
  editalStatus:'Ainda não publicado',activeIds:[...ACTIVE_SUBJECT_IDS],slotMinutes:60,
  baselineProgressSource:'Backup fornecido pelo usuário em 04/12/2026; sem sessões ou horas fabricadas.',
  confirmedBackupVersion:CONFIRMED_BACKUP_VERSION};
 return migrateCycle(out);
}
export function initialState(){
 return migrate({version:1,subjects:[],sessions:[],imports:[],archive:[],
  settings:{weeklyMinimum:1800,weeklyTarget:1800},cycle:{index:0,minutes:0}},true);
}
export function prepareState(input){
 const raw=input?.state&&Array.isArray(input.state.subjects)?input.state:input;
 if(!raw||typeof raw!=='object'||raw.version!==1||!Array.isArray(raw.subjects)||!Array.isArray(raw.sessions))throw Error('Backup da Camile inválido. Os dados atuais foram preservados.');
 if(raw.imbituba?.version===VERSION)return copy(raw);
 return migrate(raw);
}
export function activeUnits(state,sid){return state.subjects?.find(s=>s.id===sid)?.units||[];}
export function getUnit(state,sid,uid){return activeUnits(state,sid).find(unit=>unit.id===uid);}
export function nextLessons(state,sid,count=2){return activeUnits(state,sid).filter(unit=>!unit.theoryDone).slice(0,count);}
export const isoToday=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export const formatMinutes=minutes=>Math.floor(Number(minutes||0)/60)+'h'+String(Number(minutes||0)%60).padStart(2,'0');
function validDate(value){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value||''))return false;
 const parsed=new Date(value+'T12:00:00Z');return !Number.isNaN(parsed.valueOf())&&parsed.toISOString().slice(0,10)===value;
}
function requireDate(value){if(!validDate(value)||value>isoToday())throw Error('Data inválida ou futura.');}
const yesterday=value=>{const d=new Date(value+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-1);return d.toISOString().slice(0,10);};
function studyEvent(state,sid,uid,partId,done,date){
 const key=[date,sid,uid,partId||'theory'].join(':');
 state.studyEvents=(state.studyEvents||[]).filter(event=>event.key!==key);
 if(done)state.studyEvents.push({key,date,subjectId:sid,unitId:uid,partId:partId||null,activity:'completion'});
}
export function setPart(state,sid,uid,pid,done,date=isoToday()){
 requireDate(date);const out=copy(state),unit=getUnit(out,sid,uid),part=unit?.parts?.find(p=>p.id===pid);
 if(!part)throw Error('Videoaula ou bloco não encontrado.');
 part.done=!!done;part.progressEditedAt=new Date().toISOString();
 unit.theoryDone=unit.parts.every(p=>p.done);unit.theoryDate=unit.theoryDone?(unit.theoryDate||date):'';
 unit.blocksCompleted=unit.parts.filter(p=>p.done).length;
 unit.completedBlocks=unit.parts.filter(p=>p.done).map(p=>p.number);
 if(uid==='dcon-u-2'){
  unit.blocksCompleted=unit.parts.filter(p=>p.done&&p.number<=24).length;
  unit.exerciseVideoDone=!!unit.parts.find(p=>p.number===25)?.done;
 }
 unit.progressEditedAt=new Date().toISOString();
 studyEvent(out,sid,uid,pid,!!done,date);return out;
}
export function setTheory(state,sid,uid,done,date=isoToday()){
 requireDate(date);const out=copy(state),unit=getUnit(out,sid,uid);
 if(!unit)throw Error('Aula não encontrada.');
 unit.theoryDone=!!done;unit.theoryDate=done?(unit.theoryDate||date):'';
 unit.progressEditedAt=new Date().toISOString();
 if(unit.parts?.length){for(const part of unit.parts){part.done=!!done;part.progressEditedAt=unit.progressEditedAt;}
  unit.blocksCompleted=done?unit.parts.length:0;unit.completedBlocks=done?unit.parts.map(p=>p.number):[];}
 studyEvent(out,sid,uid,null,!!done,date);return out;
}
export function setPortugueseTopic(state,uid,topic){
 if(typeof topic!=='string'||topic.length>500)throw Error('O tópico deve ter no máximo 500 caracteres.');
 const out=copy(state),unit=getUnit(out,'port',uid);
 if(!unit)throw Error('Aula de Português não encontrada.');unit.studiedTopic=topic.trim();return out;
}
export function appendSession(state,input){
 const out=copy(state),unit=getUnit(out,input.subjectId,input.unitId),date=input.date||isoToday();
 if(!unit||!ACTIVE_SUBJECT_IDS.includes(input.subjectId))throw Error('Selecione uma aula válida da preparação atual.');
 requireDate(date);
 const minutes=Number(input.hours||0)*60+Number(input.minutes||0),questions=Number(input.questions||0),correct=Number(input.correct||0);
 if(!Number.isInteger(minutes)||minutes<1||minutes>600)throw Error('Registre entre 1 minuto e 10 horas reais.');
 if(!Number.isInteger(questions)||questions<0||questions>9999||!Number.isInteger(correct)||correct<0||correct>questions)throw Error('Questões e acertos inválidos.');
 const cursor=input.inCycle?cycleSnapshot(out):null;
 if(cursor&&cursor.subjectId!==input.subjectId)throw Error('A disciplina deve corresponder à posição atual.');
 out.sessions.push({id:idFor('camile'),date,subjectId:input.subjectId,unitId:unit.id,title:unit.title,
  activity:input.activity||'theory',minutes,questions,correct,competition:'CAMARA_IMBITUBA',
  ...(cursor?{inCycle:true,cyclePosition:cursor.number,cycleVersion:cursor.version}:{}),
  ...(input.note?{note:String(input.note).slice(0,2000)}:{})});
 return cursor?creditCycleSession(out,input.subjectId,minutes):out;
}
function subjectsStudied(state,date){
 const found=new Set();
 for(const session of state.sessions||[])if(session.date===date&&ACTIVE_SUBJECT_IDS.includes(session.subjectId)&&
  !['night-review','previous-review','law'].includes(session.activity))found.add(session.subjectId);
 for(const event of state.studyEvents||[])if(event.date===date&&ACTIVE_SUBJECT_IDS.includes(event.subjectId))found.add(event.subjectId);
 for(const subject of state.subjects||[])for(const unit of subject.units||[])
  if(unit.theoryDone&&unit.theoryDate===date)found.add(subject.id);
 return SUBJECTS.map(([id])=>id).filter(id=>found.has(id));
}
export function reviewChecklist(state,date=isoToday(),kind='night'){
 if(!validDate(date)||!['night','previous'].includes(kind))throw Error('Revisão inválida.');
 const sourceDate=kind==='previous'?yesterday(date):date;
 return subjectsStudied(state,sourceDate).map(subjectId=>{
  const entry=(state.reviews?.entries||[]).find(row=>row.date===date&&row.kind===kind&&row.subjectId===subjectId);
  return {subjectId,sourceDate,done:!!entry?.done,minutes:entry?.done?entry.minutes:0,targetMin:10,targetMax:15};
 });
}
export function setReview(state,{date=isoToday(),kind='night',subjectId,done=true,minutes=10}){
 requireDate(date);const checklist=reviewChecklist(state,date,kind);
 if(!checklist.some(row=>row.subjectId===subjectId))throw Error('A disciplina não consta nos estudos deste dia.');
 const duration=Number(minutes);
 if(done&&(!Number.isInteger(duration)||duration<10||duration>15))throw Error('A revisão deve durar de 10 a 15 minutos por disciplina.');
 const out=copy(state),entries=out.reviews?.entries||[];
 out.reviews={...out.reviews,entries:entries.filter(row=>!(row.date===date&&row.kind===kind&&row.subjectId===subjectId))};
 out.reviews.entries.push({date,kind,subjectId,sourceDate:checklist[0]?.sourceDate,done:!!done,minutes:done?duration:0});return out;
}
const dayDistance=(value,from)=>Math.floor((Date.parse(value+'T12:00:00Z')-Date.parse(from+'T12:00:00Z'))/86400000);
export function lawPlan(state,date=isoToday()){
 if(!validDate(date))throw Error('Data inválida.');
 const offset=Math.max(0,dayDistance(date,'2026-12-04'));
 const groups=['municipal','constitution','administrative'];
 const saved=state.legislation?.days?.[date]?.normIds;
 const selected=saved?.length===3?saved:groups.map(group=>LAW_GROUPS[group][offset%LAW_GROUPS[group].length]);
 return selected.map((id,i)=>{
  const law=LAW_CATALOG.find(row=>row.id===id);if(!law)throw Error('Norma não cadastrada.');
  const entry=(state.legislation?.sessions||[]).find(row=>row.date===date&&row.normId===id);
  return {...law,id,title:law.title,sourceURL:law.sourceURL||law.url||'',scope:law.scope||'',group:groups[i],
   done:!!entry?.done,minutes:entry?.done?entry.minutes:0,targetMinutes:20,
   readingPoint:entry?.readingPoint||state.legislation?.readingPoints?.[id]||''};
 });
}
export function setLawCheck(state,{date=isoToday(),normId,done=true,minutes=20,readingPoint=''}){
 requireDate(date);const plan=lawPlan(state,date);
 if(!plan.some(law=>law.id===normId))throw Error('Selecione uma das três leituras previstas para o dia.');
 const duration=Number(minutes);
 if(done&&(!Number.isInteger(duration)||duration<1||duration>180))throw Error('Registre um tempo de leitura válido.');
 if(typeof readingPoint!=='string'||readingPoint.length>1000)throw Error('O ponto de leitura deve ter até 1.000 caracteres.');
 const out=copy(state);
 out.legislation.days[date]={...(out.legislation.days[date]||{}),normIds:plan.map(law=>law.id)};
 out.legislation.sessions=(out.legislation.sessions||[]).filter(row=>!(row.date===date&&row.normId===normId));
 out.legislation.sessions.push({id:'imbituba-law-'+date+'-'+normId,date,normId,done:!!done,
  minutes:done?duration:0,readingPoint:readingPoint.trim(),source:'CAMARA_IMBITUBA'});
 if(readingPoint.trim())out.legislation.readingPoints[normId]=readingPoint.trim();return out;
}
export const appendLaw=(state,normId,date=isoToday(),minutes=20)=>setLawCheck(state,{normId,date,minutes,done:true});
export function allSourceRecords(state){return [...state.sessions].sort((a,b)=>b.date.localeCompare(a.date));}
export function mergeBackup(current,input){
 const out=prepareState(current),incoming=prepareState(input);
 out.sessions=mergeArchived(out.sessions,incoming.sessions);
 out.archivedSubjects=mergeArchived(out.archivedSubjects,incoming.archivedSubjects);
 out.archive=mergeArchived(out.archive,incoming.archive);
 for(const subject of out.subjects){
  const from=incoming.subjects.find(s=>s.id===subject.id);
  subject.archivedUnits=mergeArchived(subject.archivedUnits,from?.archivedUnits);
  for(const unit of subject.units){
   const old=from?.units.find(row=>row.id===unit.id);if(!old)continue;
   if(!unit.progressEditedAt){
    for(const field of ['theoryDone','batteryDone','generalDone','materialReady'])if(old[field])unit[field]=true;
    if(!unit.theoryDate&&old.theoryDate)unit.theoryDate=old.theoryDate;
   }
   if(!unit.studiedTopic&&old.studiedTopic)unit.studiedTopic=old.studiedTopic;
   for(const part of unit.parts||[]){const p=old.parts?.find(row=>row.id===part.id);
    if(p?.done&&!part.progressEditedAt&&!unit.progressEditedAt)part.done=true;}
  }
 }
 const union=(a,b,key)=>{const seen=new Set(a.map(key));return [...a,...b.filter(row=>!seen.has(key(row)))];};
 out.studyEvents=union(out.studyEvents,incoming.studyEvents,row=>row.key);
 out.reviews.entries=union(out.reviews.entries,incoming.reviews.entries,row=>[row.date,row.kind,row.subjectId].join(':'));
 out.legislation.sessions=union(out.legislation.sessions,incoming.legislation.sessions,row=>row.date+':'+row.normId);
 out.legislation.days={...incoming.legislation.days,...out.legislation.days};
 out.legislation.readingPoints={...incoming.legislation.readingPoints,...out.legislation.readingPoints};
 return out;
}
