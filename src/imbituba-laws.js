/** Fontes da leitura diária da Camile. O catálogo não reproduz textos legais. */
export const SOURCE_CHECK_DATE = '2026-12-04';

export const LAW_CATALOG = Object.freeze([
  Object.freeze({
    id: 'imbituba-regimento',
    title: 'Regimento Interno da Câmara de Imbituba',
    group: 'municipal',
    sourceURL: 'https://www.imbituba.sc.leg.br/institucional/regimentointerno',
    referenceURL: 'https://www.imbituba.sc.leg.br/regimentointerno1023.pdf',
    scope: 'Leitura progressiva do Regimento Interno, retomando do ponto salvo.',
    sourceNote: 'Página institucional da Câmara. Consultar o texto e suas alterações; o PDF de referência não é apresentado como consolidação de 2026.'
  }),
  Object.freeze({
    id: 'imbituba-lei-organica',
    title: 'Lei Orgânica do Município de Imbituba',
    group: 'municipal',
    sourceURL: 'https://www.imbituba.sc.leg.br/leis/leiorganica032025.pdf',
    scope: 'Leitura progressiva da Lei Orgânica, retomando do ponto salvo.',
    sourceNote: 'Texto oficial disponibilizado pela Câmara no arquivo de março de 2025; observar alterações posteriores.'
  }),
  Object.freeze({
    id: 'imbituba-lc1145',
    title: 'Lei Complementar Municipal nº 1.145/1991',
    group: 'municipal',
    sourceURL: 'https://www.imbituba.sc.leg.br/1145_1991.pdf',
    scope: 'Reestruturação administrativa e funcional da Câmara; regime único e plano de carreira dos servidores.',
    sourceNote: 'Lei de 15/05/1991, cuja espécie foi alterada pela LC nº 2.635/2005. Texto-base oficial; consultar também as alterações posteriores.'
  }),
  Object.freeze({
    id: 'cf-recorte',
    title: 'Constituição Federal — recorte de estudo',
    group: 'constitution',
    sourceURL: 'https://www.planalto.gov.br/ccivil_03/constituicao/constituicao.htm',
    scope: 'Artigos 1º a 19, 29, 30, 31, 37 e 38.',
    articles: Object.freeze([...Array.from({ length: 19 }, (_, i) => i + 1), 29, 30, 31, 37, 38]),
    sourceNote: 'Texto oficial do Planalto. Manter a leitura dentro do recorte solicitado.'
  }),
  Object.freeze({
    id: 'lgpd',
    title: 'LGPD — Lei nº 13.709/2018',
    group: 'administrative',
    sourceURL: 'https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm',
    scope: 'Leitura progressiva da Lei Geral de Proteção de Dados Pessoais.',
    sourceNote: 'Texto oficial do Planalto, com alterações indicadas na própria página.'
  }),
  Object.freeze({
    id: 'lai',
    title: 'LAI — Lei nº 12.527/2011',
    group: 'administrative',
    sourceURL: 'https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2011/lei/l12527.htm',
    scope: 'Leitura progressiva da Lei de Acesso à Informação.',
    sourceNote: 'Texto oficial do Planalto, com alterações indicadas na própria página.'
  })
]);

export const LAW_GROUPS = Object.freeze({
  municipal: Object.freeze(['imbituba-regimento', 'imbituba-lei-organica', 'imbituba-lc1145']),
  constitution: Object.freeze(['cf-recorte']),
  administrative: Object.freeze(['lgpd', 'lai'])
});

export const DAILY_LAW_MINUTES = 20;
export const DAILY_LAW_COUNT = 3;
