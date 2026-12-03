-- Migration B2-01 (Req 5c): Ajuste do limite inferior de ano_letivo (2020 -> 2000)
-- Permite registrar histórico escolar de anos anteriores a 2020 nas 9 tabelas com ano_letivo,
-- mantendo o limite superior em 2100.

alter table public.alunos
  drop constraint alunos_ano_letivo_check,
  add constraint alunos_ano_letivo_check check (ano_letivo between 2000 and 2100);

alter table public.aluno_matriculas
  drop constraint aluno_matriculas_ano_letivo_check,
  add constraint aluno_matriculas_ano_letivo_check check (ano_letivo between 2000 and 2100);

alter table public.paee
  drop constraint paee_ano_letivo_check,
  add constraint paee_ano_letivo_check check (ano_letivo between 2000 and 2100);

alter table public.pei
  drop constraint pei_ano_letivo_check,
  add constraint pei_ano_letivo_check check (ano_letivo between 2000 and 2100);

alter table public.estudos_caso
  drop constraint estudos_caso_ano_letivo_check,
  add constraint estudos_caso_ano_letivo_check check (ano_letivo is null or ano_letivo between 2000 and 2100);

alter table public.adaptacoes
  drop constraint adaptacoes_ano_letivo_check,
  add constraint adaptacoes_ano_letivo_check check (ano_letivo between 2000 and 2100);

alter table public.avaliacoes
  drop constraint avaliacoes_ano_letivo_check,
  add constraint avaliacoes_ano_letivo_check check (ano_letivo between 2000 and 2100);

alter table public.avaliacao_competencias
  drop constraint avaliacao_competencias_ano_letivo_check,
  add constraint avaliacao_competencias_ano_letivo_check check (ano_letivo between 2000 and 2100);

alter table public.relatorios
  drop constraint relatorios_ano_letivo_check,
  add constraint relatorios_ano_letivo_check check (ano_letivo between 2000 and 2100);
