import {
  VERSION, OLD_STORAGE_KEY, ARCHIVE_KEY, SUBJECTS, initialState, prepareState,
  activeUnits, getUnit, nextLessons, setPart, setTheory, setPortugueseTopic,
  appendSession, isoToday, formatMinutes, lawPlan, setLawCheck,
  reviewChecklist, setReview, mergeBackup
} from './imbituba-state.js?v=4.0.1-imbituba-progresso-20261205';
import {cycleSnapshot, advanceCycle} from './imbituba-cycle.js';

const $ = selector => document.querySelector(selector);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const label = id => SUBJECTS.find(row => row[0] === id)?.[1] || ({afo:'AFO', 'adm-publica':'Administração Pública', 'leg-ambiental':'Legislação ambiental', 'licita-ima':'Licitações'}[id]) || id;
const dateLabel = value => (value || '').slice(0, 10).split('-').reverse().join('/');
const READ_ONLY = new URLSearchParams(location.search || '').get('mode') === 'read';
const FOCUS = '1º lugar na Câmara de Imbituba, Camile Keller!';
const LOVE = 'Vida, eu amo vc! Confio e acredito na sua capacidade! Vc é uma vencedora!';
window.__METODO_CAMILE_READ_ONLY__ = READ_ONLY;
let state, storedRaw = '', reviewDate = isoToday(), selectedSubject = 'port';

function notice(message, error = false) {
  const box = $('#notice');
  box.textContent = message;
  box.classList.toggle('error', error);
  box.classList.add('visible');
  clearTimeout(notice.timer);
  notice.timer = setTimeout(() => box.classList.remove('visible'), 6500);
}

function store(next) {
  if (READ_ONLY) throw Error('Modo consulta: registre os estudos no iPhone.');
  if ((localStorage.getItem(OLD_STORAGE_KEY) || '') !== storedRaw) {
    throw Error('Outra aba ou o Drive atualizou os dados. Recarregue antes de salvar.');
  }
  next.updatedAt = new Date().toISOString();
  const raw = JSON.stringify(next);
  localStorage.setItem(OLD_STORAGE_KEY, raw);
  storedRaw = raw;
  state = next;
  render();
}

function update(fn, message) {
  try { store(fn(state)); if (message) notice(message); return true; }
  catch (error) { notice(error.message || String(error), true); return false; }
}

function button(action, text, values = {}, style = 'secondary') {
  return `<button type="button" class="${style}" data-action="${action}" ${Object.entries(values).map(([key,value]) => `data-${key}="${esc(value)}"`).join(' ')}>${esc(text)}</button>`;
}

function pageHead(kicker, title, description = '') {
  return `<header class="page-head"><div><span class="eyebrow">${esc(kicker)}</span><h1>${esc(title)}</h1>${description ? `<p class="muted">${esc(description)}</p>` : ''}</div>${READ_ONLY ? '' : button('register', '+ Registrar estudo', {}, 'primary')}</header>`;
}

function nextPart(unit) { return unit?.parts?.find(part => !part.done); }
function sourceLink(unit) {
  const url = unit?.sourceURL;
  return /^https:\/\//.test(url || '') ? `<a class="source-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Abrir material ↗</a>` : '';
}

function unitStatus(unit) {
  if (unit.theoryDone) return 'Teoria concluída';
  if (unit.parts?.length) return `${unit.parts.filter(part => part.done).length}/${unit.parts.length} vídeos concluídos`;
  return 'Teoria pendente';
}

function studyNow() {
  const cycle = cycleSnapshot(state);
  const unit = nextLessons(state, cycle.subjectId, 1)[0];
  const part = nextPart(unit);
  const subject = SUBJECTS.find(row => row[0] === cycle.subjectId);
  return `<section class="study-now" id="study-now" aria-label="O que estudar agora">
    <div class="now-heading"><span class="eyebrow">O QUE ESTUDAR AGORA</span><span class="position-pill">Passagem ${cycle.number} de 8</span></div>
    <h2>${esc(label(cycle.subjectId))}</h2>
    <p class="teacher">${esc(unit?.teacher || subject?.[2] || '')}</p>
    <h3>${esc(unit?.title || 'Revisão e questões dos conteúdos concluídos')}</h3>
    <div class="now-detail"><span>PRÓXIMO BLOCO</span><strong>${esc(part ? part.title : unit ? 'Aula completa · teoria e prática' : 'Questões e consolidação')}</strong></div>
    <p class="material">${esc(unit?.courseLabel || subject?.[2] || '')}${unit?.sourcePage ? ` · catálogo, p. ${unit.sourcePage}` : ''}</p>
    ${unit?.materialHint ? `<p class="muted">${esc(unit.materialHint)}</p>` : ''}
    <div class="time-track"><div><strong>${formatMinutes(cycle.remaining)}</strong><span>restantes nesta passagem de 60 min</span></div><progress max="60" value="${cycle.minutesInPosition}" aria-label="Minutos estudados nesta passagem"></progress><small>${cycle.minutesInPosition} de 60 minutos registrados</small></div>
    <div class="actions">${READ_ONLY ? '' : button('register-cycle', 'Registrar esta passagem', {}, 'primary')}${unit ? `<a class="button secondary" href="#disc-${esc(cycle.subjectId)}">Ver aula e blocos</a>` : ''}${sourceLink(unit)}</div>
    <div class="now-next">Depois: <b>${esc(label(cycle.nextSubjectId))}</b>${READ_ONLY ? '' : button('advance-cycle', 'Avançar passagem →', {}, 'text-button')}</div>
  </section>`;
}

function reviewCard(kind, date = reviewDate) {
  const items = reviewChecklist(state, date, kind);
  const previous = kind === 'previous';
  const title = previous ? 'Revisão do Dia Anterior' : 'Revisão Noturna';
  const done = items.filter(item => item.done).length;
  return `<section class="card review-card" id="review-${kind}"><div class="section-heading"><div><span class="eyebrow">${previous ? 'RETOMAR E FIXAR' : 'FECHAR O DIA'}</span><h2>${title}</h2></div><span class="counter">${done}/${items.length}</span></div>
    <p class="muted">10 a 15 minutos por disciplina ${previous ? 'estudada ontem' : 'estudada no dia'}. Um check para cada matéria.</p>
    ${items.length ? `<div class="checklist">${items.map(item => `<div class="check-row ${item.done ? 'checked' : ''}">
      <label class="check-label"><input type="checkbox" data-review="${kind}" data-subject="${esc(item.subjectId)}" ${item.done ? 'checked' : ''} ${READ_ONLY ? 'disabled' : ''}><span>${esc(label(item.subjectId))}</span></label>
      <label class="minutes-field"><span class="sr-only">Minutos de revisão de ${esc(label(item.subjectId))}</span><input type="number" min="10" max="15" step="1" value="${item.minutes || 10}" data-review-minutes="${kind}-${esc(item.subjectId)}" ${item.done || READ_ONLY ? 'disabled' : ''}><small>min</small></label>
    </div>`).join('')}</div>` : `<div class="empty compact">${previous ? 'Nenhuma disciplina registrada no dia anterior.' : 'As disciplinas aparecem aqui conforme você estuda.'}</div>`}
  </section>`;
}

function lawCards(date = isoToday()) {
  const laws = lawPlan(state, date);
  const names = {municipal:'CÂMARA DE IMBITUBA', constitution:'CONSTITUIÇÃO FEDERAL', administrative:'DIREITO ADMINISTRATIVO'};
  return `<div class="law-grid">${laws.map(law => `<article class="card law-card ${law.done ? 'checked' : ''}"><span class="eyebrow">${names[law.group] || esc(law.group)}</span><h3>${esc(law.title)}</h3><p class="muted">${esc(law.scope || '')}</p>
    <div class="law-footer"><span class="duration">20 min</span><label class="check-label"><input type="checkbox" data-law="${esc(law.id)}" ${law.done ? 'checked' : ''} ${READ_ONLY ? 'disabled' : ''}><span>${law.done ? 'Leitura concluída' : 'Marcar leitura'}</span></label></div>
    <label class="reading-point">Ponto de leitura<input type="text" maxlength="500" data-law-point="${esc(law.id)}" value="${esc(law.readingPoint || '')}" placeholder="Ex.: art. 10 até art. 15" ${READ_ONLY ? 'disabled' : ''}></label>
    ${sourceLink(law)}${law.sourceNote ? `<small class="source-note">${esc(law.sourceNote)}</small>` : ''}</article>`).join('')}</div>`;
}

function dashboard() {
  const cycle = cycleSnapshot(state);
  const today = isoToday();
  const rows = (state.sessions || []).filter(row => row.date === today && SUBJECTS.some(subject => subject[0] === row.subjectId));
  const minutes = rows.reduce((sum,row) => sum + Number(row.minutes || 0), 0);
  const checks = lawPlan(state, today).filter(law => law.done).length;
  reviewDate = today;
  return `<section class="mission"><div class="mission-icon" aria-hidden="true">✦</div><div><span class="eyebrow">FOCO · ANALISTA LEGISLATIVO · FAFIPA</span><h1>${FOCUS}</h1><p>${LOVE}</p></div></section>
    ${READ_ONLY ? '<div class="readonly-banner">Modo consulta · Registre os estudos no iPhone. Conecte o mesmo Drive para consultar os dados atualizados.</div>' : ''}
    <div class="dashboard-main">${studyNow()}<aside class="today-card card"><span class="eyebrow">SEU DIA, UM PASSO DE CADA VEZ</span><h2>Constância que transforma.</h2><div class="today-stat"><strong>${formatMinutes(minutes)}</strong><span>de estudo registrado hoje</span></div><div class="today-stat"><strong>${checks}/3</strong><span>leituras de lei concluídas</span></div><p class="muted">Ciclo contínuo. Você retoma exatamente de onde parou.</p><a href="#subjects">Consultar todos os materiais →</a></aside></div>
    <section class="card"><div class="section-heading"><div><span class="eyebrow">SEU CICLO DE ESTUDOS</span><h2>Uma matéria de cada vez.</h2></div><span class="muted">8 passagens · 60 min cada</span></div><div class="cycle-grid">${cycle.plan.map((id,index) => `<div class="cycle-step${index === cycle.index ? ' current' : ''}" ${index === cycle.index ? 'aria-current="step"' : ''}><span>${String(index + 1).padStart(2,'0')}</span><b>${esc(label(id))}</b>${index === cycle.index ? '<small>AGORA</small>' : ''}</div>`).join('')}</div><p class="muted">Ao completar 60 minutos, avance para a próxima passagem. A volta inteira soma 8 horas; o ciclo continua nos próximos dias.</p></section>
    <section><div class="section-heading"><div><span class="eyebrow">LEITURA DIÁRIA</span><h2>Três leis. Três checks.</h2></div><a href="#legislation">Ver rotina →</a></div>${lawCards(today)}</section>
    <div class="two-columns">${reviewCard('night', today)}${reviewCard('previous', today)}</div>`;
}

function lessonCard(sid, unit) {
  const parts = unit.parts || [];
  return `<details class="lesson ${unit.theoryDone ? 'done' : ''}" ${nextLessons(state,sid,1)[0]?.id === unit.id ? 'open' : ''}><summary><div><strong>${esc(unit.title)}</strong><small>${esc(unit.teacher || unit.source || '')}</small></div><span class="badge ${unit.theoryDone ? 'complete' : ''}">${esc(unitStatus(unit))}</span></summary><div class="lesson-body"><p class="muted">${esc(unit.courseLabel || '')}${unit.sourcePage ? ` · catálogo, p. ${unit.sourcePage}` : ''}</p>${unit.materialHint ? `<p>${esc(unit.materialHint)}</p>` : ''}${sourceLink(unit)}
    ${parts.length ? `<div class="parts">${parts.map(part => `<label class="part-check ${part.done ? 'checked' : ''}"><input type="checkbox" data-part="${esc(part.id)}" data-subject="${esc(sid)}" data-unit="${esc(unit.id)}" ${part.done ? 'checked' : ''} ${READ_ONLY ? 'disabled' : ''}><span>${esc(part.title)}</span></label>`).join('')}</div>` : `<label class="check-label theory-check"><input type="checkbox" data-theory="${esc(unit.id)}" data-subject="${esc(sid)}" ${unit.theoryDone ? 'checked' : ''} ${READ_ONLY ? 'disabled' : ''}><span>Teoria concluída</span></label>`}
    ${sid === 'port' ? `<form data-port-topic="${esc(unit.id)}"><label>Tópico estudado nesta aula<input name="studiedTopic" type="text" maxlength="500" value="${esc(unit.studiedTopic || '')}" placeholder="Escreva o tópico estudado" ${READ_ONLY ? 'disabled' : ''}></label>${READ_ONLY ? '' : '<button class="secondary small" type="submit">Salvar tópico</button>'}</form>` : ''}
    </div></details>`;
}

function subjectsPage() {
  return pageHead('MATERIAIS DEFINITIVOS DA CAMILE', 'Disciplinas e aulas', 'Sua base de estudos para a Câmara de Imbituba. O edital ainda não foi publicado.') + `<div class="subject-grid">${SUBJECTS.map(([id,name,course]) => {
    const units = activeUnits(state,id), done = units.filter(unit => unit.theoryDone).length;
    const next = nextLessons(state,id,1)[0];
    return `<article class="card subject-card"><span class="eyebrow">${esc(course)}</span><h2>${esc(name)}</h2><div class="subject-progress"><strong>${done}</strong><span>de ${units.length} unidades concluídas</span></div><progress max="${Math.max(1,units.length)}" value="${done}" aria-label="Progresso de ${esc(name)}"></progress><p>Próxima: ${esc(next?.title || 'Revisão e questões')}</p><a class="button secondary" href="#disc-${esc(id)}">Abrir aulas →</a></article>`;
  }).join('')}</div>`;
}

function subjectPage(id) {
  const subject = SUBJECTS.find(row => row[0] === id);
  if (!subject) return subjectsPage();
  const units = activeUnits(state,id), done = units.filter(unit => unit.theoryDone).length;
  const descriptions = {
    port:'Extensivo do Marcello, 40 aulas. Os tópicos são livres; preencha o que você realmente estudou.',
    dad:'Curso do Thallius. Retome a primeira videoaula pendente; cada parte tem seu próprio check.',
    dcon:'Nelma Cebraspe com as aulas A04 e A05 do Estratégia inseridas após A01. Os vídeos já estudados permanecem concluídos.',
    'ti-ima':'Rodrigo Schaeffer. A sequência abaixo segue os conteúdos selecionados; os vídeos individuais usam a numeração do catálogo.',
    'rl-ima':'Guilherme Neves. Primeiro Raciocínio Lógico; depois Matemática. O progresso anterior permanece salvo.'
  };
  return `<a class="back-link" href="#subjects">← Todas as disciplinas</a>` + pageHead('SEU ROTEIRO',subject[1],subject[2]) + `<section class="card"><div class="section-heading"><strong>${done} de ${units.length} unidades concluídas</strong><span class="badge">Progresso preservado</span></div><p>${esc(descriptions[id])}</p></section><section class="lesson-list">${units.map(unit => lessonCard(id,unit)).join('')}</section>`;
}

function lawPage() {
  return pageHead('TRÊS LEITURAS DE 20 MINUTOS', 'Lei seca', 'Uma norma municipal, um recorte da Constituição e uma lei administrativa por dia. Leitura separada do ciclo.') +
    `<section class="card routine-explainer"><p><b>Câmara:</b> Regimento Interno → Lei Orgânica → LC Municipal nº 1.145 → repetir.</p><p><b>Constituição:</b> arts. 1 a 19, 29, 30, 31, 37 e 38. Registre o ponto e continue na próxima leitura.</p><p><b>Direito Administrativo:</b> LGPD → LAI → repetir.</p></section>${lawCards(isoToday())}`;
}

function reviewsPage() {
  return pageHead('MEMORIZAR E CONSOLIDAR', 'Revisões', 'Cada disciplina estudada recebe um check à noite e outro no dia seguinte. Reserve de 10 a 15 minutos por disciplina.') + `<section class="card review-date"><label>Dia da revisão<input id="review-date" type="date" value="${esc(reviewDate)}" max="${isoToday()}"></label><p class="muted">A revisão do dia anterior considera o dia imediatamente anterior à data selecionada.</p></section><div class="two-columns">${reviewCard('night')}${reviewCard('previous')}</div>`;
}

function diary() {
  const rows = [...(state.sessions || [])].sort((a,b) => b.date.localeCompare(a.date));
  const totals = rows.reduce((sum,row) => ({minutes:sum.minutes+Number(row.minutes || 0), questions:sum.questions+Number(row.questions || 0), correct:sum.correct+Number(row.correct || 0)}), {minutes:0,questions:0,correct:0});
  return pageHead('SEU CAMINHO ATÉ A APROVAÇÃO', 'Histórico de estudos', 'Todas as sessões preservadas. Marcar uma aula concluída não cria uma sessão nem inventa horas.') + `<div class="stat-grid"><article class="card"><small>Sessões</small><strong>${rows.length}</strong></article><article class="card"><small>Tempo registrado</small><strong>${formatMinutes(totals.minutes)}</strong></article><article class="card"><small>Questões</small><strong>${totals.questions}</strong></article><article class="card"><small>Acertos</small><strong>${totals.correct}</strong></article></div><section class="card table-card"><div class="table-scroll"><table><thead><tr><th>Data</th><th>Disciplina</th><th>Aula registrada</th><th>Tempo</th><th>Questões / acertos</th></tr></thead><tbody>${rows.map(row => `<tr><td>${dateLabel(row.date)}</td><td>${esc(label(row.subjectId))}</td><td>${esc(row.title || row.unitId || 'Estudo livre')}</td><td>${formatMinutes(Number(row.minutes) || 0)}</td><td>${Number(row.questions) || 0} / ${Number(row.correct) || 0}</td></tr>`).join('') || '<tr><td colspan="5">As sessões registradas aparecerão aqui.</td></tr>'}</tbody></table></div></section>`;
}

function dataPage() {
  return pageHead('SEUS ESTUDOS, SEMPRE COM VOCÊ', 'Dados e backup') + `<section class="card"><h2>Seu progresso está preservado.</h2><p>As aulas, os vídeos concluídos, os tópicos e as sessões anteriores acompanham esta versão. O planejamento ativo agora é da Câmara de Imbituba.</p><div class="actions">${button('export','Exportar backup completo')}${button('export-old','Exportar cópia anterior à atualização')}${READ_ONLY ? '' : button('import','Mesclar backup') + button('sync-progress','Sincronizar com Drive',{},'primary')}</div><p class="muted">Registre os estudos no iPhone. No Mac, use o modo consulta conectado à mesma conta Google.</p><a href="?mode=read#home">Abrir modo consulta →</a></section><section class="card"><h2>Versão definitiva da Camile</h2><p>Câmara de Imbituba · Analista Legislativo · FAFIPA · pré-edital.</p><p class="muted">Versão ${esc(VERSION)}. A leitura das três leis e as revisões ficam fora do ciclo de estudo.</p></section>`;
}

function showModal(html) {
  $('#modal-body').innerHTML = html;
  const heading = $('#modal-body').querySelector('h2');
  if (heading) { heading.id = 'modal-title'; $('#modal').setAttribute('aria-labelledby','modal-title'); }
  $('#modal').showModal();
}
function closeModal() { $('#modal').close(); }
function unitOptions(sid, selected) { return activeUnits(state,sid).map(unit => `<option value="${esc(unit.id)}" ${unit.id === selected ? 'selected' : ''}>${esc(unit.title)}</option>`).join(''); }

function registerModal(fromCycle = false) {
  if (READ_ONLY) return notice('Modo consulta: use o iPhone para registrar.',true);
  const sid = fromCycle ? cycleSnapshot(state).subjectId : selectedSubject;
  const next = nextLessons(state,sid,1)[0] || activeUnits(state,sid)[0];
  showModal(`<h2>${fromCycle ? 'Registrar esta passagem' : 'Registrar estudo'}</h2><p class="muted">A aula sugerida é a próxima pendente. Ajuste se você estudou outra.</p><form id="session-form" class="form-grid"><label class="full">Disciplina<select name="subjectId" id="reg-subject">${SUBJECTS.filter(row => !fromCycle || row[0] === sid).map(([id,name]) => `<option value="${esc(id)}" ${id === sid ? 'selected' : ''}>${esc(name)}</option>`).join('')}</select></label><label class="full">Aula / material<select name="unitId" id="reg-unit">${unitOptions(sid,next?.id)}</select></label><label>Data<input name="date" type="date" value="${isoToday()}" max="${isoToday()}" required></label><label>Atividade<select name="activity"><option value="theory">Teoria</option><option value="battery">Questões / prática</option><option value="review">Revisão de conteúdo</option></select></label><label>Tempo estudado, em minutos<input name="minutes" type="number" min="1" max="600" value="${fromCycle ? cycleSnapshot(state).remaining : 60}" required></label><label>Questões<input name="questions" type="number" min="0" max="9999" value="0"></label><label>Acertos<input name="correct" type="number" min="0" max="9999" value="0"></label><p class="muted full">${fromCycle ? 'O tempo será somado à passagem atual. Ao chegar a 60 minutos, a próxima disciplina é liberada.' : 'Esta sessão fica no histórico; a posição do ciclo não muda.'} Os checks dos vídeos continuam independentes.</p><button class="primary full" type="submit">Salvar sessão</button></form>`);
  $('#reg-subject').onchange = event => {
    const subject = event.target.value;
    $('#reg-unit').innerHTML = unitOptions(subject,nextLessons(state,subject,1)[0]?.id);
  };
  $('#session-form').onsubmit = event => {
    event.preventDefault(); const fields = event.target.elements;
    if (update(current => appendSession(current, {subjectId:fields.subjectId.value, unitId:fields.unitId.value, date:fields.date.value, activity:fields.activity.value, minutes:fields.minutes.value, questions:fields.questions.value, correct:fields.correct.value, inCycle:fromCycle}), 'Sessão salva.')) closeModal();
  };
}

function downloadJSON(raw, name) {
  const url = URL.createObjectURL(new Blob([raw],{type:'application/json'}));
  const link = document.createElement('a'); link.href = url; link.download = name;
  document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1200);
}

function importModal() {
  if (READ_ONLY) return;
  showModal('<h2>Mesclar backup</h2><p>As sessões adicionais são incorporadas por identificador. O progresso, o ciclo e os checks atuais são preservados.</p><input type="file" id="backup-file" accept=".json,application/json"><div id="backup-preview"></div>');
  $('#backup-file').onchange = async event => {
    try {
      const file = event.target.files[0]; if (!file) return;
      if (file.size > 15*1024*1024) throw Error('O backup deve ter até 15 MB.');
      const raw = JSON.parse(await file.text());
      if (!Array.isArray(raw.subjects) || !Array.isArray(raw.sessions)) throw Error('Arquivo de backup incompatível.');
      const merged = mergeBackup(state,raw);
      $('#backup-preview').innerHTML = `<p>${merged.sessions.length - state.sessions.length} sessões adicionais encontradas.</p><button id="confirm-import">Confirmar mesclagem</button>`;
      $('#confirm-import').onclick = () => {
        const key = ARCHIVE_KEY + ':before-import:' + Date.now();
        localStorage.setItem(key,storedRaw);
        if (update(() => merged,'Backup mesclado com segurança.')) closeModal();
      };
    } catch (error) { $('#backup-preview').textContent = error.message; }
  };
}

function render() {
  const route = (location.hash || '#home').slice(1);
  if (route.startsWith('disc-')) selectedSubject = route.slice(5);
  const html = route === 'subjects' ? subjectsPage() : route === 'legislation' ? lawPage() : route === 'reviews' ? reviewsPage() : route === 'history' ? diary() : route === 'data' ? dataPage() : route.startsWith('disc-') ? subjectPage(selectedSubject) : dashboard();
  $('#main').innerHTML = html;
  $('#date-label').textContent = new Date().toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo',weekday:'long',day:'numeric',month:'long'});
  document.querySelectorAll('nav a').forEach(link => link.classList.toggle('active',link.getAttribute('href') === '#' + (route.startsWith('disc-') ? 'subjects' : ['home','ima','planning','coverage',''].includes(route) ? 'home' : route)));
  const date = $('#review-date');
  if (date) date.onchange = event => { reviewDate = event.target.value || isoToday(); render(); };
}

function events() {
  window.addEventListener('hashchange', () => { render(); window.scrollTo?.({top:0,behavior:'instant'}); });
  window.addEventListener('metodo-et-state-applied', () => {
    try {
      storedRaw = localStorage.getItem(OLD_STORAGE_KEY) || '';
      state = prepareState(JSON.parse(storedRaw));
      render();
    } catch (error) { notice(error.message,true); }
  });
  $('#close-modal').addEventListener('click',closeModal);
  document.addEventListener('submit',event => {
    const form = event.target.closest?.('form[data-port-topic]'); if (!form) return;
    event.preventDefault();
    update(current => setPortugueseTopic(current,form.dataset.portTopic,form.elements.studiedTopic.value),'Tópico salvo.');
  });
  document.addEventListener('change', event => {
    const input = event.target;
    if (input.matches('[data-part]')) update(current => setPart(current,input.dataset.subject,input.dataset.unit,input.dataset.part,input.checked,isoToday()),'Progresso do vídeo salvo.');
    if (input.matches('[data-theory]')) update(current => setTheory(current,input.dataset.subject,input.dataset.theory,input.checked,isoToday()),'Conclusão atualizada.');
    if (input.matches('[data-law]')) {
      const point = document.querySelector(`[data-law-point="${input.dataset.law}"]`)?.value || '';
      update(current => setLawCheck(current,{date:isoToday(),normId:input.dataset.law,done:input.checked,minutes:20,readingPoint:point}),'Leitura salva.');
    }
    if (input.matches('[data-law-point]')) {
      const prior = lawPlan(state,isoToday()).find(law => law.id === input.dataset.lawPoint);
      update(current => setLawCheck(current,{date:isoToday(),normId:input.dataset.lawPoint,done:!!prior?.done,minutes:20,readingPoint:input.value}),'Ponto de leitura salvo.');
    }
    if (input.matches('[data-review]')) {
      const kind = input.dataset.review, sid = input.dataset.subject;
      const minutes = Number(document.querySelector(`[data-review-minutes="${kind}-${sid}"]`)?.value || 10);
      update(current => setReview(current,{date:reviewDate,kind,subjectId:sid,done:input.checked,minutes}),'Revisão atualizada.');
    }
  });
  document.addEventListener('click',event => {
    const target = event.target.closest?.('[data-action]'); if (!target) return;
    const action = target.dataset.action;
    if (action === 'register') registerModal();
    if (action === 'register-cycle') registerModal(true);
    if (action === 'advance-cycle' && window.confirm('Avançar para a próxima passagem? Isso não cria horas de estudo.')) update(advanceCycle,'Próxima disciplina pronta.');
    if (action === 'export') downloadJSON(JSON.stringify(state,null,2),'Camile-Imbituba-Backup-' + isoToday() + '.json');
    if (action === 'export-old') {
      const raw = localStorage.getItem(ARCHIVE_KEY);
      if (raw) downloadJSON(raw,'Camile-Backup-Antes-Imbituba-' + isoToday() + '.json');
      else notice('Não há cópia anterior neste navegador.');
    }
    if (action === 'import') importModal();
    if (action === 'sync-progress') { window.dispatchEvent(new Event('metodo-et-drive-sync-now')); notice('Confira o resultado no botão de nuvem.'); }
  });
}

function init() {
  try {
    const raw = localStorage.getItem(OLD_STORAGE_KEY);
    const data = raw ? JSON.parse(raw) : initialState();
    if (raw && !data.imbituba && !localStorage.getItem(ARCHIVE_KEY)) localStorage.setItem(ARCHIVE_KEY,raw);
    state = prepareState(data);
    storedRaw = raw || '';
    if (!raw || JSON.stringify(data) !== JSON.stringify(state)) {
      if ((localStorage.getItem(OLD_STORAGE_KEY) || '') !== storedRaw) throw Error('Outra aba atualizou os dados durante a preparação. Recarregue.');
      // Preserva updatedAt original: migrar o currículo não deve fingir estudo novo.
      storedRaw = JSON.stringify(state);
      localStorage.setItem(OLD_STORAGE_KEY,storedRaw);
      if (raw && !READ_ONLY) window.__CAMILE_CURRICULUM_MIGRATED__ = true;
    }
    window.__CAMILE_PREPARE_STATE__ = prepareState;
    window.__CAMILE_MERGE_STATES__ = mergeBackup;
    events(); render();
  } catch (error) {
    $('#main').innerHTML = `<section class="card"><h1>Seus dados continuam preservados.</h1><p>Não foi possível abrir o planejamento: ${esc(error.message)}</p><p>Recarregue a página. Nenhum backup será apagado.</p></section>`;
    notice(error.message,true);
  }
}
init();
