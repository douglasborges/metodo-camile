# Camile Keller · Câmara de Imbituba

**Versão 4.0.1 — `4.0.1-imbituba-progresso-20261205`.** Preparação de Camile Keller para Analista Legislativo da Câmara de Imbituba, banca FAFIPA, em fase pré-edital conforme o planejamento definido pelo usuário.

Aplicação: https://douglasborges.github.io/metodo-camile/

Modo consulta no Mac: https://douglasborges.github.io/metodo-camile/?mode=read

## Foco

**1º lugar na Câmara de Imbituba, Camile Keller!**

Vida, eu amo vc! Confio e acredito na sua capacidade! Vc é uma vencedora!

## Ciclo contínuo

Português → DAD → Informática → DCON → Português → DCON → RL → DAD.

São oito passagens de **60 minutos**, totalizando oito horas por volta. O ciclo retoma da posição salva, sem cronograma por dia da semana. O excesso de tempo real em uma matéria não credita estudo em outra. Avançar manualmente não fabrica horas.

O quadro **O que estudar agora** mostra disciplina, aula, professor, bloco pendente e material. No registro de estudo, a aula sugerida é a próxima pendente, evitando selecionar automaticamente a Aula 1.

## Materiais

- Português: Marcello Giulian, Extensivo, 40 aulas com tópico livre.
- DAD: Thallius Moraes, com check por videoaula.
- Informática: Rodrigo Schaeffer, na sequência solicitada; grupos, números de aulas e páginas do catálogo preservados. O curso de 500 questões contém 32 vídeos de resolução.
- DCON: Nelma Cebraspe, A01 → Estratégia A04 (24 teóricas + VA25) → Estratégia A05 (8 vídeos) → Cebraspe A02–A16.
- Exatas: Guilherme Neves, RL primeiro e Matemática depois. RL está reativado no ciclo.

AFO, Administração Pública e outros materiais retirados não integram o planejamento ativo; o histórico anterior permanece arquivado nos dados. As legislações específicas dos concursos anteriores não integram a rotina ou o pacote ativo.

## Lei seca e revisões

Três leituras diárias, de 20 minutos cada, fora do ciclo:

1. Municipal: Regimento Interno → Lei Orgânica → LC Municipal nº 1.145/1991, em rodízio.
2. CF: arts. 1º–19, 29, 30, 31, 37 e 38, com ponto de leitura salvo.
3. DAD: LGPD → LAI, alternadamente.

Cada norma tem um check individual por dia. Revisão Noturna e Revisão do Dia Anterior têm checks independentes, com 10–15 minutos por disciplina distinta estudada no dia de referência. Marcar conclusão de teoria ou de vídeo pode gerar a obrigação de revisão, sem criar uma sessão de tempo fictícia.

As fontes oficiais e os limites de atualização dos textos municipais estão em `docs/FONTES-IMBITUBA-20261204.md`.

## Preservação

A migração guarda uma cópia local anterior e mantém literalmente as sessões existentes. O cadastro inicial reconhece apenas o progresso confirmado: Português 1–12; DAD 02–05; Nelma A01; Estratégia A04 25/25 e A05 3/8, sem publicar o diário pessoal nem fabricar horas ou questões.

- Chave de dados mantida: `metodo-et:camile:v1`.
- Arquivo vivo mantido: `Metodo ET - Camile - Dados.json`.
- Configuração OAuth e propriedade `camile-cloud-v1` preservadas.
- iPhone registra; Mac em `?mode=read` apenas consulta.
- Uma cópia remota do planejamento anterior não reinicia o ciclo nem os checks da versão Imbituba. Sessões adicionais são conciliadas por ID, com backup antes de aplicar a nuvem.
- Publicação de código e sincronização pessoal do iPhone são operações distintas.

Os IDs técnicos antigos `ti-ima` e `rl-ima` continuam internos para preservar as referências do diário. Eles não mudam o foco exibido.

## Verificação e publicação

```sh
npm test
npm run build
node scripts/check-release.mjs
```

O workflow `pages.yml` publica `dist` no GitHub Pages já existente. O build inclui somente os módulos ativos da versão Imbituba e não publica backups pessoais. Os módulos históricos do repositório são mantidos apenas para rastreabilidade e testes de migração.
