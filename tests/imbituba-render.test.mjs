import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {initialState, appendSession, OLD_STORAGE_KEY} from '../src/imbituba-state.js';

let importNumber = 0;
const fixedNow = '2026-12-04T18:00:00.000Z';
const activeText = html => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
const retiredPlan = /\bIMA(?:-SC)?\b|\bCGU\b|\bFURB\b|\b30\s*h(?:oras)?\b/i;

async function withApp(options, run) {
  const keys = ['document', 'window', 'location', 'localStorage', 'fetch', 'Date', 'setTimeout', 'clearTimeout'];
  const original = Object.fromEntries(keys.map(key => [key, globalThis[key]]));
  const nodes = new Map(), handlers = {}, storage = new Map();
  const RealDate = original.Date;
  class FixedDate extends RealDate {
    constructor(...args) { super(...(args.length ? args : [fixedNow])); }
    static now() { return RealDate.parse(fixedNow); }
  }
  const makeNode = () => ({
    innerHTML: '', textContent: '', value: '', open: false,
    classList: {add() {}, remove() {}, toggle() {}},
    addEventListener() {}, setAttribute() {}, getAttribute() { return null; },
    querySelector() { return makeNode(); },
    showModal() { this.open = true; }, close() { this.open = false; }
  });
  const get = selector => {
    if (!nodes.has(selector)) nodes.set(selector, makeNode());
    return nodes.get(selector);
  };
  try {
    globalThis.Date = FixedDate;
    if (options.state) storage.set(OLD_STORAGE_KEY, JSON.stringify(options.state));
    globalThis.document = {
      querySelector: get, querySelectorAll: () => [],
      addEventListener: (event, handler) => { handlers[event] = handler; }
    };
    globalThis.window = {
      addEventListener: (event, handler) => { handlers[event] = handler; },
      confirm: () => true, scrollTo() {}, dispatchEvent() {}
    };
    globalThis.location = {hash: options.route || '#home', search: options.readOnly ? '?mode=read' : ''};
    globalThis.localStorage = {
      getItem: key => storage.has(key) ? storage.get(key) : null,
      setItem: (key, value) => storage.set(key, value)
    };
    globalThis.fetch = async () => { throw Error('A interface atual não deve carregar catálogos antigos.'); };
    // Os avisos transitórios não precisam criar temporizadores de 6,5 s no teste.
    globalThis.setTimeout = () => 0;
    globalThis.clearTimeout = () => {};
    await import('../src/imbituba-app.js?render-test=' + (++importNumber));
    const app = {
      get, storage, handlers,
      html: () => get('#main').innerHTML,
      saved: () => JSON.parse(storage.get(OLD_STORAGE_KEY)),
      navigate(route) { location.hash = route; handlers.hashchange(); },
      click(action) {
        const button = {dataset: {action}};
        handlers.click({target: {closest: selector => selector === '[data-action]' ? button : null}});
      },
      change(kind, dataset, extra = {}) {
        handlers.change({target: {dataset, matches: selector => selector === '[' + kind + ']', ...extra}});
      }
    };
    await run(app);
  } finally {
    for (const key of keys) {
      if (original[key] === undefined) delete globalThis[key];
      else globalThis[key] = original[key];
    }
  }
}

test('novo painel preserva o avanço salvo e indica Português A13, professor e material', async () => {
  await withApp({}, app => {
    assert.match(app.html(), /1º lugar na Câmara de Imbituba, Camile Keller!/);
    assert.match(app.html(), /Vida, eu amo vc! Confio e acredito na sua capacidade! Vc é uma vencedora!/);
    const now = app.html().match(/<section class="study-now"[\s\S]*?<\/section>/)?.[0];
    assert.ok(now, 'quadro Agora deve estar presente');
    assert.match(now, /O QUE ESTUDAR AGORA/);
    assert.match(now, /Marcello Giulian/);
    assert.match(now, /Aula 13/);
    assert.match(now, /PRÓXIMO BLOCO/);
    assert.match(now, /Extensivo/);
    assert.match(now, /Passagem 1 de 8/);
    assert.match(now, /60 min/);
    assert.equal((app.html().match(/class="cycle-step(?: current)?"/g) || []).length, 8);
    assert.equal((app.html().match(/data-law="/g) || []).length, 3);
    assert.doesNotMatch(activeText(app.html()), retiredPlan);
    assert.equal(app.saved().subjects.find(subject => subject.id === 'port').units.filter(unit => unit.theoryDone).length, 12);
  });
});

test('todas as rotas ativas apresentam apenas o foco e os cursos definitivos', async () => {
  await withApp({}, app => {
    for (const [route, expected] of [
      ['#home', /O QUE ESTUDAR AGORA/],
      ['#subjects', /Disciplinas e aulas/],
      ['#disc-port', /Aula 40/],
      ['#disc-dad', /Thallius/],
      ['#disc-dcon', /Nelma/],
      ['#disc-ti-ima', /Hardware e Software/],
      ['#disc-rl-ima', /Guilherme Neves/],
      ['#legislation', /Lei seca/],
      ['#reviews', /Revisão do Dia Anterior/],
      ['#history', /Histórico de estudos/],
      ['#data', /Versão definitiva da Camile/],
      ['#ima', /O QUE ESTUDAR AGORA/],
      ['#planning', /O QUE ESTUDAR AGORA/],
      ['#coverage', /O QUE ESTUDAR AGORA/]
    ]) {
      app.navigate(route);
      assert.match(app.html(), expected, route);
      assert.doesNotMatch(activeText(app.html()), retiredPlan, route + ' não pode retomar outro plano');
    }
    app.navigate('#disc-ti-ima');
    assert.match(app.html(), /Rodrigo Schaeffer/);
    assert.match(app.html(), /Grupo 1 — Hardware e Software/);
    assert.match(app.html(), /catálogo, p\. 6/);
    assert.match(app.html(), /500 questões — 32 videoaulas/);
  });
});

test('revisões refletem matérias distintas do dia e de ontem, com checks independentes', async () => {
  let state = initialState();
  for (const [date, subjectId, unitId] of [
    ['2026-12-03', 'port', 'port-u-13'],
    ['2026-12-03', 'port', 'port-u-14'],
    ['2026-12-03', 'dad', 'ima-tha-dad-06'],
    ['2026-12-04', 'port', 'port-u-13'],
    ['2026-12-04', 'port', 'port-u-14'],
    ['2026-12-04', 'dcon', 'ESTRATEGIA-DCON-05']
  ]) state = appendSession(state, {date, subjectId, unitId, minutes: 20});
  await withApp({state}, app => {
    assert.equal((app.html().match(/data-review="night"/g) || []).length, 2);
    assert.equal((app.html().match(/data-review="previous"/g) || []).length, 2);
    assert.match(app.html(), /10 a 15 minutos por disciplina/);
    app.get('[data-review-minutes="night-port"]').value = '15';
    app.change('data-review', {review: 'night', subject: 'port'}, {checked: true});
    const saved = app.saved();
    assert.equal(saved.sessions.length, 6);
    assert.equal(saved.reviews.entries.length, 1);
    assert.equal(saved.reviews.entries[0].date, '2026-12-04');
    assert.equal(saved.reviews.entries[0].kind, 'night');
    assert.equal(saved.reviews.entries[0].minutes, 15);
    assert.match(app.html(), /data-review="night" data-subject="port" checked/);
    assert.doesNotMatch(app.html(), /data-review="previous" data-subject="port" checked/);
    app.navigate('#reviews');
    app.get('#review-date').onchange({target: {value: '2026-12-03'}});
    assert.match(app.html(), /value="2026-12-03"/);
    assert.equal((app.html().match(/data-review="night"/g) || []).length, 2);
  });
});

test('as três leis têm checks próprios de 20 minutos e ponto de leitura persistente', async () => {
  await withApp({}, app => {
    app.navigate('#legislation');
    assert.equal((app.html().match(/data-law="/g) || []).length, 3);
    assert.equal((app.html().match(/class="duration">20 min/g) || []).length, 3);
    assert.match(app.html(), /Regimento Interno/);
    assert.match(app.html(), /LGPD/);
    assert.match(app.html(), /arts\. 1 a 19, 29, 30, 31, 37 e 38/);
    app.get('[data-law-point="cf-recorte"]').value = 'Art. 5º, incisos I–X';
    app.change('data-law', {law: 'cf-recorte'}, {checked: true});
    assert.equal(app.saved().sessions.length, 0);
    assert.equal(app.saved().legislation.sessions.length, 1);
    assert.equal(app.saved().legislation.sessions[0].minutes, 20);
    assert.equal(app.saved().legislation.sessions[0].readingPoint, 'Art. 5º, incisos I–X');
    assert.match(app.html(), /data-law="cf-recorte" checked/);
    assert.doesNotMatch(app.html(), /data-law="lgpd" checked/);
    app.change('data-law', {law: 'cf-recorte'}, {checked: false});
    assert.equal(app.saved().legislation.sessions.length, 1);
    assert.equal(app.saved().legislation.sessions[0].done, false);
  });
});

test('formulário da passagem sugere A13 e salva o ID escolhido, sem retornar à Aula 1', async () => {
  await withApp({}, app => {
    app.click('register-cycle');
    assert.equal(app.get('#modal').open, true);
    const modal = app.get('#modal-body').innerHTML;
    assert.match(modal, /<option value="port-u-13" selected>Aula 13<\/option>/);
    assert.doesNotMatch(modal, /<option value="port-u-1" selected/);
    assert.match(modal, /Tempo estudado, em minutos/);
    const field = value => ({value});
    app.get('#session-form').onsubmit({preventDefault() {}, target: {elements: {
      subjectId: field('port'), unitId: field('port-u-13'), date: field('2026-12-04'),
      activity: field('theory'), minutes: field('60'), questions: field('4'), correct: field('3')
    }}});
    const saved = app.saved();
    assert.equal(saved.sessions.length, 1);
    assert.equal(saved.sessions[0].unitId, 'port-u-13');
    assert.equal(saved.sessions[0].minutes, 60);
    assert.equal(saved.sessions[0].questions, 4);
    assert.equal(saved.sessions[0].correct, 3);
    assert.equal(saved.imbitubaCycle.index, 1);
    assert.equal(saved.subjects.find(subject => subject.id === 'port').units.find(unit => unit.id === 'port-u-13').theoryDone, false, 'tempo e conclusão têm controles próprios');
    assert.equal(app.get('#modal').open, false);
    assert.match(app.html(), /Pasta 06/);
    app.click('register');
    app.get('#reg-subject').onchange({target: {value: 'dcon'}});
    assert.match(app.get('#reg-unit').innerHTML, /value="ESTRATEGIA-DCON-05" selected/);
  });
});

test('modo consulta mostra controles desativados e não grava alterações de estudo', async () => {
  await withApp({readOnly: true}, app => {
    const before = app.storage.get(OLD_STORAGE_KEY);
    assert.match(app.html(), /Modo consulta/);
    assert.doesNotMatch(app.html(), /data-action="register-cycle"/);
    assert.equal((app.html().match(/data-law="[^"]+"\s+disabled/g) || []).length, 3);
    app.navigate('#disc-port');
    assert.match(app.html(), /data-theory="port-u-13"[^>]*disabled/);
    app.change('data-theory', {subject: 'port', theory: 'port-u-13'}, {checked: true});
    assert.equal(app.storage.get(OLD_STORAGE_KEY), before);
    assert.match(app.get('#notice').textContent, /Modo consulta/);
  });
});

test('shell oferece navegação, foco visível e rótulos dos controles sem plano antigo', () => {
  const shell = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const css = fs.readFileSync(new URL('../imbituba.css', import.meta.url), 'utf8');
  assert.match(shell, /lang="pt-BR"/);
  assert.match(shell, /href="#main">Pular para o conteúdo/);
  assert.match(shell, /<nav aria-label="Navegação principal">/);
  assert.match(shell, /<main id="main" tabindex="-1">/);
  assert.match(shell, /role="status" aria-live="polite"/);
  assert.match(shell, /aria-label="Fechar janela"/);
  assert.doesNotMatch(activeText(shell), retiredPlan);
  assert.match(css, /:focus-visible/);
  assert.match(css, /prefers-reduced-motion:reduce/);
});
