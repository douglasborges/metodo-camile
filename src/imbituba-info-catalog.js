/**
 * Informática da Camile — Câmara de Imbituba, programação de 04/12/2026.
 * Ordem escolhida pelo usuário; identificação dos grupos e quantidades pelo PDF
 * de Rodrigo Schaeffer. As capturas não fornecem o título de cada vídeo.
 */
import {COMBO_GROUPS, COMBO_QUESTIONS} from './veon-combo-catalog.js';

export const INFO_CATALOG_VERSION = 'camile-imbituba-info-20261204-v1';
export const INFO_TEACHER = 'Rodrigo Schaeffer';
export const INFO_COURSE_LABEL = 'Informática para Concursos — Combo (Teoria + 500 questões)';
export const INFO_COURSE_URL = 'https://veonconcurso.com.br/ver/curso/informatica-para-concursos-combo/';
export const INFO_PDF_REFERENCE = 'Disciplina de INFO e TI_Dados - Rodrigo.pdf · 36 páginas · catálogo conferido em 04/11/2026';
export const INFO_QUESTION_UNIT_ID = 'rs-info-questions';

// Os números são os grupos do curso original, não números de aula inventados.
// Word/Excel/PowerPoint aparecem nas versões 2019 e 365 solicitadas.
export const INFO_GROUP_ORDER = Object.freeze([
  1, 3, 6, 9, 7, 10, 8, 11, 15, 16, 17,
  19, 20, 21, 22, 23,
  26, 27, 28, 29, 30,
  24, 25, 31,
  34, 35, 36, 37, 38, 39, 40,
  41, 46, 48, 53, 54, 55, 56, 57, 58, 59
]);

// Segurança é o mesmo grupo do Rodrigo e permite reaproveitar suas marcações.
// IA e apoio à decisão não fazem parte do início pedido: conservar no arquivo,
// sem transformar o estudo anterior em crédito para Hardware ou outro assunto.
export const INFO_LEGACY_UNIT_MAP = Object.freeze({
  'IMA-TI-R15': 'rs-info-15',
  'IMA-TI-R67': 'rs-info-67',
  'IMA-TI-R49': 'rs-info-49'
});
export const INFO_LEGACY_ARCHIVE_IDS = Object.freeze(['IMA-TI-R67', 'IMA-TI-R49', 'IMA-TI-DIEGO-IMA']);

const byNumber = new Map(COMBO_GROUPS.map(group => [group.number, group]));
const partId = (unitId, number) => unitId + '-va-' + String(number).padStart(2, '0');
const blankScore = () => ({attempted: 0, correct: 0});

function theoryUnit(number, index) {
  const row = byNumber.get(number);
  if (!row) throw Error('Grupo de Informática ausente no catálogo: ' + number);
  const securityScope = number === 15 ? 'Segurança da Informação, Malware e Vírus' : row.title;
  return {
    id: row.id,
    title: row.title,
    order: index + 1,
    teacher: INFO_TEACHER,
    source: 'Rodrigo Schaeffer · VEON',
    courseId: 'veon-info-combo',
    courseLabel: INFO_COURSE_LABEL,
    sourceURL: INFO_COURSE_URL,
    sourceGroupNumber: row.number,
    sourcePage: row.sourcePage,
    pdfReference: INFO_PDF_REFERENCE,
    pdfSource: INFO_PDF_REFERENCE,
    requestedScope: securityScope,
    materialHint: 'Rodrigo Schaeffer · Combo Informática · Grupo ' + row.number +
      ' — ' + row.title + ' · Aulas 1–' + row.count + ' · PDF pág. ' + row.sourcePage + '.',
    guidance: 'Siga a próxima videoaula numerada deste grupo. O PDF informa o grupo e a quantidade de aulas; não informa títulos individuais nem durações.',
    questionOnly: false,
    totalBlocks: row.count,
    parts: Array.from({length: row.count}, (_, i) => ({
      id: partId(row.id, i + 1), title: 'Aula ' + (i + 1), number: i + 1, done: false
    })),
    theoryDone: false,
    theoryDate: '',
    batteryDone: false,
    generalDone: false,
    materialReady: false,
    battery: blankScore(),
    general: blankScore(),
    hiddenFromRoute: false,
    deferred: false,
    imbitubaInfo: true
  };
}

const questions = {
  id: INFO_QUESTION_UNIT_ID,
  title: '500 questões — 32 videoaulas de questões comentadas',
  order: INFO_GROUP_ORDER.length + 1,
  teacher: INFO_TEACHER,
  source: 'Rodrigo Schaeffer · VEON',
  courseId: 'veon-info-combo',
  courseLabel: INFO_COURSE_LABEL,
  sourceURL: INFO_COURSE_URL,
  sourceGroupNumber: null,
  sourcePage: 29,
  pdfReference: INFO_PDF_REFERENCE,
  pdfSource: INFO_PDF_REFERENCE,
  requestedScope: '500 questões',
  materialHint: 'Rodrigo Schaeffer · Combo Informática · 500 questões · 32 videoaulas de resolução, por assunto · PDF pág. 29.',
  guidance: 'Escolha as resoluções dos assuntos já estudados; Hardware e Software está na Aula 13 de questões. O curso anuncia 500 questões distribuídas em 32 vídeos. Registre somente as questões que efetivamente resolver.',
  questionOnly: true,
  totalBlocks: COMBO_QUESTIONS.length,
  parts: COMBO_QUESTIONS.map((title, i) => ({
    id: partId(INFO_QUESTION_UNIT_ID, i + 1),
    title: 'Questões — Aula ' + (i + 1) + ' · ' + title,
    number: i + 1,
    done: false
  })),
  theoryDone: false,
  theoryDate: '',
  batteryDone: false,
  generalDone: false,
  materialReady: false,
  battery: blankScore(),
  general: blankScore(),
  hiddenFromRoute: false,
  deferred: false,
  imbitubaInfo: true
};

export const INFO_UNITS = Object.freeze([
  ...INFO_GROUP_ORDER.map(theoryUnit),
  questions
]);
export const INFO_COUNTS = Object.freeze({
  theoryGroups: INFO_GROUP_ORDER.length,
  theoryVideos: INFO_UNITS.filter(unit => !unit.questionOnly).reduce((n, unit) => n + unit.parts.length, 0),
  questionVideos: questions.parts.length,
  advertisedQuestions: 500
});

/** Texto para o quadro de estudo, sem presumir que uma visita concluiu o vídeo. */
export function infoStudyHint(unit) {
  if (!unit?.imbitubaInfo) return '';
  const next = unit.parts?.find(part => !part.done);
  if (!next) return unit.materialHint + ' Videoaulas marcadas como concluídas; revisar e resolver questões.';
  return unit.materialHint + ' Próxima: ' + next.title + ' (' + next.number + '/' + unit.parts.length + ').';
}
