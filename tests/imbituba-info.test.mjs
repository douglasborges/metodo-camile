import test from 'node:test';
import assert from 'node:assert/strict';
import {COMBO_GROUPS} from '../src/veon-combo-catalog.js';
import {
  INFO_UNITS, INFO_GROUP_ORDER, INFO_COUNTS, INFO_LEGACY_UNIT_MAP,
  INFO_LEGACY_ARCHIVE_IDS, INFO_QUESTION_UNIT_ID, infoStudyHint
} from '../src/imbituba-info-catalog.js';

test('início solicitado: versões 2019/365, correio, navegadores e produtividade na ordem escolhida', () => {
  const ids = INFO_UNITS.map(unit => unit.id);
  assert.deepEqual(ids.slice(0, 11), [
    'rs-info-01', 'rs-info-03', 'rs-info-06', 'rs-info-09', 'rs-info-07',
    'rs-info-10', 'rs-info-08', 'rs-info-11', 'rs-info-15', 'rs-info-16', 'rs-info-17'
  ]);
  assert.deepEqual(ids.slice(11, 24), [
    'rs-info-19', 'rs-info-20', 'rs-info-21', 'rs-info-22', 'rs-info-23',
    'rs-info-26', 'rs-info-27', 'rs-info-28', 'rs-info-29', 'rs-info-30',
    'rs-info-24', 'rs-info-25', 'rs-info-31'
  ]);
  assert.deepEqual(ids.slice(24, -1), [
    'rs-info-34', 'rs-info-35', 'rs-info-36', 'rs-info-37', 'rs-info-38',
    'rs-info-39', 'rs-info-40', 'rs-info-41', 'rs-info-46', 'rs-info-48',
    'rs-info-53', 'rs-info-54', 'rs-info-55', 'rs-info-56', 'rs-info-57',
    'rs-info-58', 'rs-info-59'
  ]);
  assert.equal(ids.at(-1), INFO_QUESTION_UNIT_ID);
  for (const id of ['rs-info-02', 'rs-info-04', 'rs-info-12', 'rs-info-49', 'rs-info-67']) {
    assert.ok(!ids.includes(id), 'não acrescentar à nova rota o grupo ' + id);
  }
});

test('identificadores e quantidades são os do PDF, sem títulos ou durações inventadas', () => {
  assert.equal(new Set(INFO_UNITS.map(unit => unit.id)).size, INFO_UNITS.length);
  assert.equal(INFO_COUNTS.theoryGroups, 41);
  assert.equal(INFO_COUNTS.theoryVideos, 145);
  for (const [index, number] of INFO_GROUP_ORDER.entries()) {
    const source = COMBO_GROUPS.find(group => group.number === number);
    const unit = INFO_UNITS[index];
    assert.equal(unit.id, source.id);
    assert.equal(unit.title, source.title);
    assert.equal(unit.sourcePage, source.sourcePage);
    assert.equal(unit.sourceGroupNumber, source.number);
    assert.equal(unit.parts.length, source.count);
    assert.deepEqual(unit.parts.map(part => part.number), Array.from({length: source.count}, (_, i) => i + 1));
    assert.ok(unit.parts.every(part => part.done === false && part.title === 'Aula ' + part.number));
    assert.equal(unit.parts[0].id, unit.id + '-va-01');
    assert.equal(unit.minutes, undefined);
    assert.equal(unit.duration, undefined);
  }
});

test('500 questões são 32 vídeos reais de resolução e não 500 aulas ou conclusões', () => {
  const unit = INFO_UNITS.find(unit => unit.id === INFO_QUESTION_UNIT_ID);
  assert.equal(INFO_COUNTS.advertisedQuestions, 500);
  assert.equal(INFO_COUNTS.questionVideos, 32);
  assert.equal(unit.parts.length, 32);
  assert.ok(unit.questionOnly);
  assert.equal(unit.sourcePage, 29);
  assert.match(unit.parts[12].title, /Hardware e Software/);
  assert.ok(unit.parts.every(part => !part.done));
  assert.equal(unit.battery.attempted, 0);
  assert.equal(unit.battery.correct, 0);
});

test('migração pode reaproveitar Segurança sem converter IA antiga em crédito de Hardware', () => {
  assert.equal(INFO_LEGACY_UNIT_MAP['IMA-TI-R15'], 'rs-info-15');
  assert.equal(INFO_LEGACY_UNIT_MAP['IMA-TI-R67'], 'rs-info-67');
  assert.equal(INFO_LEGACY_UNIT_MAP['IMA-TI-R49'], 'rs-info-49');
  assert.ok(INFO_LEGACY_ARCHIVE_IDS.includes('IMA-TI-DIEGO-IMA'));
  assert.ok(!Object.values(INFO_LEGACY_UNIT_MAP).includes('rs-info-01'));
});

test('quadro Agora recomenda exatamente o próximo vídeo não marcado e sua referência', () => {
  const unit = structuredClone(INFO_UNITS[0]);
  assert.match(infoStudyHint(unit), /Grupo 1 — Hardware e Software/);
  assert.match(infoStudyHint(unit), /Próxima: Aula 1 \(1\/13\)/);
  unit.parts[0].done = true;
  assert.match(infoStudyHint(unit), /Próxima: Aula 2 \(2\/13\)/);
  assert.equal(INFO_UNITS[0].parts[0].done, false);
  for (const part of unit.parts) part.done = true;
  assert.match(infoStudyHint(unit), /Videoaulas marcadas como concluídas/);
  assert.equal(infoStudyHint({}), '');
});
