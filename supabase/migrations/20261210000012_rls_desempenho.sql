-- 012: desempenho de RLS e índices (sem mudança de regra de acesso)
-- auth.uid()/is_admin()/is_staff() passam a ser avaliados uma vez por consulta (initplan),
-- não uma vez por linha. Semântica idêntica. Ver advisor 0003_auth_rls_initplan.

alter policy own_read on public.abuse_alerts using (user_id = (select auth.uid()));
alter policy own_read on public.charges using ((user_id = (select auth.uid())) OR (select public.is_admin()));
alter policy own_all on public.collection_items using (EXISTS ( SELECT 1 FROM public.collections c WHERE ((c.id = collection_items.collection_id) AND (c.user_id = (select auth.uid()))))) with check ((EXISTS ( SELECT 1 FROM public.collections c WHERE ((c.id = collection_items.collection_id) AND (c.user_id = (select auth.uid()))))) AND (EXISTS ( SELECT 1 FROM public.materials m WHERE ((m.id = collection_items.material_id) AND public.material_visible(m.*)))));
alter policy own_all on public.collections using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
alter policy own_insert on public.consents with check (user_id = (select auth.uid()));
alter policy own_read on public.consents using ((user_id = (select auth.uid())) OR (select public.is_admin()));
alter policy own_read on public.downloads using ((user_id = (select auth.uid())) OR (select public.is_staff()));
alter policy own_all on public.favorites using (user_id = (select auth.uid())) with check ((user_id = (select auth.uid())) AND (EXISTS ( SELECT 1 FROM public.materials m WHERE ((m.id = favorites.material_id) AND public.material_visible(m.*)))));
alter policy own_cancel on public.grade_change_requests using ((user_id = (select auth.uid())) AND (status = 'pending'::public.grade_request_status)) with check ((user_id = (select auth.uid())) AND (status = 'canceled'::public.grade_request_status));
alter policy own_read on public.grade_change_requests using ((user_id = (select auth.uid())) OR (select public.is_staff()));
alter policy own_all on public.lesson_plans using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
alter policy own_all on public.notification_reads using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
alter policy own_read on public.notifications using ((user_id = (select auth.uid())) OR ((user_id IS NULL) AND ((network_id IS NULL) OR (network_id = ( SELECT p.network_id FROM public.profiles p WHERE (p.id = (select auth.uid())))))) OR (select public.is_staff()));
alter policy own_read on public.payments using ((user_id = (select auth.uid())) OR (select public.is_admin()));
alter policy own_all on public.personal_events using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
alter policy own_read on public.profiles using ((id = (select auth.uid())) OR (select public.is_staff()));
alter policy own_update on public.profiles using ((id = (select auth.uid())) OR (select public.is_admin())) with check ((id = (select auth.uid())) OR (select public.is_admin()));
alter policy own_all on public.reports using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
alter policy own_read on public.subscriptions using ((user_id = (select auth.uid())) OR (select public.is_admin()));
alter policy own_insert on public.support_tickets with check ((user_id = (select auth.uid())) AND (status = 'open'::text) AND (admin_reply IS NULL));
alter policy own_read on public.support_tickets using ((user_id = (select auth.uid())) OR (select public.is_staff()));
alter policy own_read on public.teacher_grades using ((user_id = (select auth.uid())) OR (select public.is_staff()));
alter policy own_delete on public.user_devices using (user_id = (select auth.uid()));
alter policy own_read on public.user_devices using ((user_id = (select auth.uid())) OR (select public.is_admin()));

-- event trigger não deve ser chamável via API
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;

-- índices de chaves estrangeiras usadas em consultas do professor/admin
create index if not exists favorites_material_id_idx on public.favorites (material_id);
create index if not exists collection_items_material_id_idx on public.collection_items (material_id);
create index if not exists collections_user_id_idx on public.collections (user_id);
create index if not exists materials_subject_id_idx on public.materials (subject_id);
create index if not exists material_status_history_material_id_idx on public.material_status_history (material_id);
create index if not exists subscriptions_plan_id_idx on public.subscriptions (plan_id);
create index if not exists payments_subscription_id_idx on public.payments (subscription_id);
create index if not exists teacher_grades_grade_id_idx on public.teacher_grades (grade_id);
create index if not exists lesson_plans_grade_id_idx on public.lesson_plans (grade_id);
create index if not exists lesson_plans_subject_id_idx on public.lesson_plans (subject_id);
create index if not exists support_tickets_user_id_idx on public.support_tickets (user_id);
create index if not exists abuse_alerts_user_id_idx on public.abuse_alerts (user_id);
create index if not exists audit_logs_actor_id_idx on public.audit_logs (actor_id);
create index if not exists notification_reads_user_id_idx on public.notification_reads (user_id);
create index if not exists grade_subjects_subject_id_idx on public.grade_subjects (subject_id);
create index if not exists learning_objectives_subject_id_idx on public.learning_objectives (subject_id);
create index if not exists material_objectives_objective_id_idx on public.material_objectives (objective_id);
create index if not exists profiles_network_id_idx on public.profiles (network_id);
create index if not exists payments_charge_id_idx on public.payments (charge_id);
