CREATE OR REPLACE FUNCTION public.eut_claim_my_pioneer_pre_registration()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
DECLARE
 v_uid uuid:=auth.uid();
 v_email text;
 v_phone text;
 v_role text;
 v_account_count int;
 v_wp_user bigint;
 v_wp_source text;
 v_account_kind text;
 v_prior_link uuid;
 v_group_count int;
 v_foreign_profile_count int;
 v_count int:=0;
 v_has_bronze boolean:=false;
BEGIN
 IF v_uid IS NULL THEN RAISE EXCEPTION 'authenticated session required'; END IF;
 SELECT lower(btrim(u.email)),
   CASE WHEN u.phone_confirmed_at IS NOT NULL THEN eut_pioneers.normalize_br_phone(u.phone) ELSE NULL END
 INTO v_email,v_phone
 FROM auth.users u
 WHERE u.id=v_uid AND u.email_confirmed_at IS NOT NULL
   AND EXISTS (SELECT 1 FROM auth.identities i WHERE i.user_id=u.id
     AND i.provider IN ('google','email')
     AND lower(btrim(coalesce(i.identity_data->>'email','')))=lower(btrim(u.email))
     AND (i.provider<>'google' OR coalesce(i.identity_data->>'email_verified','true')<>'false'));
 IF v_email IS NULL THEN RAISE EXCEPTION 'verified email identity required'; END IF;
 SELECT r.role::text INTO v_role FROM public.user_roles r
 WHERE r.user_id=v_uid AND r.role IN ('tecnico'::public.app_role,'cliente'::public.app_role) LIMIT 1;
 IF v_role IS NULL THEN RETURN jsonb_build_object('state','tipo_conta_pendente','linked',0); END IF;
 IF EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id=v_uid AND r.role::text<>v_role)
 THEN RAISE EXCEPTION 'conflicting account role'; END IF;

 -- Correlação de EMAIL verificado com uma única conta histórica:
 SELECT count(*),max(source_user_id),max(split_part(source_id,':',1)) INTO v_account_count,v_wp_user,v_wp_source
 FROM eut_pioneers.pre_registrations
 WHERE origin='wordpress_account' AND email_hint=v_email;
 IF v_account_count>1 THEN RETURN jsonb_build_object('state','revisao_necessaria','linked',0); END IF;
 IF v_account_count=1 THEN
   SELECT person_kind, linked_auth_user_id INTO v_account_kind,v_prior_link
   FROM eut_pioneers.pre_registrations
   WHERE origin='wordpress_account' AND email_hint=v_email
   FOR UPDATE;
   IF v_account_kind NOT IN ('tecnico','cliente') OR (v_prior_link IS NOT NULL AND v_prior_link<>v_uid)
      OR EXISTS (SELECT 1 FROM eut_migration.legacy_accounts a
        LEFT JOIN eut_migration.account_activation_queue q ON q.source_key=a.source_key AND q.wp_user_id=a.wp_user_id
        WHERE a.source_key=v_wp_source AND a.wp_user_id=v_wp_user
          AND ((a.auth_user_id IS NOT NULL AND a.auth_user_id<>v_uid)
            OR (q.linked_auth_user_id IS NOT NULL AND q.linked_auth_user_id<>v_uid)
            OR q.state='revisao_manual'))
   THEN RETURN jsonb_build_object('state','revisao_necessaria','linked',0); END IF;

   UPDATE eut_pioneers.pre_registrations
   SET claim_state='vinculado',linked_auth_user_id=v_uid,
       verified_at=coalesce(verified_at,now()),
       bronze_eligible=(v_role='tecnico'),updated_at=now()
   WHERE origin='wordpress_account' AND email_hint=v_email
     AND (linked_auth_user_id IS NULL OR linked_auth_user_id=v_uid);
   GET DIAGNOSTICS v_count=ROW_COUNT;

   -- A mesma autoria antiga pode possuir vários perfis, mas demos e fichas
   -- excluídas continuam fora de reconhecimento/catálogo.
   UPDATE eut_pioneers.pre_registrations p
   SET claim_state='vinculado',linked_auth_user_id=v_uid,
       verified_at=coalesce(p.verified_at,now()),
       bronze_eligible=false,updated_at=now()
   FROM eut_migration.legacy_directory d
   LEFT JOIN public.legacy_review_profiles review
     ON review.source_key=d.source_key AND review.wp_post_id=d.wp_post_id
   LEFT JOIN public.eut_legacy_profile_management management
     ON management.source_key=d.source_key AND management.wp_post_id=d.wp_post_id
   WHERE p.origin='wordpress_profile' AND p.source_user_id=v_wp_user
     AND p.source_id=d.source_key||':'||d.wp_post_id::text AND d.source_key=v_wp_source
     AND p.source_post_id=d.wp_post_id AND p.person_kind=v_role AND v_role='tecnico'
     AND (p.linked_auth_user_id IS NULL OR p.linked_auth_user_id=v_uid)
     AND d.source_status='publish' AND d.source_approved=true
     AND review.demo_candidate=false
     AND coalesce(management.record_state,'pendente')<>'excluido';
   -- Não publica nada. Auditoria por ID privado:
   INSERT INTO eut_pioneers.claim_audit(pre_registration_id,actor_user_id,proof)
   SELECT id,v_uid,'email_verificado'
   FROM eut_pioneers.pre_registrations
   WHERE linked_auth_user_id=v_uid AND origin IN ('wordpress_account','wordpress_profile')
   ON CONFLICT DO NOTHING;
 END IF;

 -- Associação de contatos de grupos exige OTP real e ausência de colisões com
 -- perfis WordPress de outra autoria; telefones digitados NÃO concedem acesso.
 IF v_phone IS NOT NULL THEN
   SELECT count(*) INTO v_group_count FROM eut_pioneers.pre_registrations
   WHERE origin='community_contact' AND phone_e164=v_phone;
   SELECT count(*) INTO v_foreign_profile_count FROM eut_pioneers.pre_registrations
   WHERE origin='wordpress_profile' AND phone_e164=v_phone
     AND (linked_auth_user_id IS NULL OR linked_auth_user_id<>v_uid);
   IF v_group_count=1 AND v_foreign_profile_count=0 THEN
     UPDATE eut_pioneers.pre_registrations
     SET claim_state='vinculado',linked_auth_user_id=v_uid,
         verified_at=coalesce(verified_at,now()),bronze_eligible=(v_role='tecnico'),updated_at=now()
     WHERE origin='community_contact' AND phone_e164=v_phone
       AND (linked_auth_user_id IS NULL OR linked_auth_user_id=v_uid);
     INSERT INTO eut_pioneers.claim_audit(pre_registration_id,actor_user_id,proof)
     SELECT id,v_uid,'telefone_otp_verificado'
     FROM eut_pioneers.pre_registrations
     WHERE origin='community_contact' AND linked_auth_user_id=v_uid AND phone_e164=v_phone
     ON CONFLICT DO NOTHING;
   END IF;
 END IF;

 -- Selo somente para profissional publicado + registro realmente vinculado.
 INSERT INTO public.eut_pioneer_badges(technician_id)
 SELECT t.id FROM public.technicians t WHERE t.user_id=v_uid
   AND t.status='aprovado'::public.approval_status
   AND EXISTS (SELECT 1 FROM eut_pioneers.pre_registrations p
               WHERE p.linked_auth_user_id=v_uid AND p.claim_state='vinculado'
                 AND p.verified_at IS NOT NULL AND p.bronze_eligible)
 ON CONFLICT DO NOTHING;
 SELECT count(*) INTO v_count FROM eut_pioneers.pre_registrations
 WHERE linked_auth_user_id=v_uid AND claim_state='vinculado';
 SELECT EXISTS(SELECT 1 FROM eut_pioneers.pre_registrations
              WHERE linked_auth_user_id=v_uid AND bronze_eligible AND claim_state='vinculado')
 INTO v_has_bronze;
 RETURN jsonb_build_object('state',CASE WHEN v_count>0 THEN 'vinculado' ELSE 'pre_cadastro_nao_identificado' END,
   'linked',v_count,'bronze_eligible',v_has_bronze);
END
$function$
;
