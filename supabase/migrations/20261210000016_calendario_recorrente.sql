-- 016: datas de dia fixo repetem todo ano (antes só existiam em 2027; o calendário ficava vazio no ano corrente)
alter table public.calendar_events add column if not exists recurs_yearly boolean not null default false;
create index if not exists calendar_events_recurs_idx on public.calendar_events (recurs_yearly) where recurs_yearly;
-- as 18 datas cadastradas são todas de dia fixo (feriados nacionais/estaduais/municipais e datas comemorativas)
update public.calendar_events set recurs_yearly = true
where event_type in ('holiday','commemorative') and verified and to_char(starts_on, 'MM-DD') in (
  '01-01','01-25','03-22','04-18','04-19','04-21','05-01','06-05','07-09','08-22','09-07','09-21','10-12','10-15','11-02','11-15','11-20','12-25');
