CREATE TABLE public.research_drafts (
  participant_id text PRIMARY KEY,
  resume_code_hash text NOT NULL,
  payload jsonb NOT NULL,
  current_step text NOT NULL DEFAULT '/session-info',
  started_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  submitted_at timestamptz
);

GRANT ALL ON public.research_drafts TO service_role;

ALTER TABLE public.research_drafts ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.researcher_session_materials (
  participant_id text PRIMARY KEY REFERENCES public.research_sessions(participant_id) ON DELETE CASCADE,
  payload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.researcher_session_materials TO service_role;

ALTER TABLE public.researcher_session_materials ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.research_participant_id_available(
  p_participant_id text,
  p_resume_code text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  IF p_participant_id IS NULL
    OR char_length(btrim(p_participant_id)) NOT BETWEEN 1 AND 120 THEN
    RETURN false;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.research_sessions AS rs
    WHERE rs.participant_id = btrim(p_participant_id)
  ) THEN
    RETURN false;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.research_drafts AS rd
    WHERE rd.participant_id = btrim(p_participant_id)
  ) THEN
    RETURN p_resume_code IS NOT NULL
      AND char_length(p_resume_code) BETWEEN 8 AND 128
      AND EXISTS (
        SELECT 1 FROM public.research_drafts AS rd
        WHERE rd.participant_id = btrim(p_participant_id)
          AND rd.submitted_at IS NULL
          AND rd.resume_code_hash = extensions.crypt(p_resume_code, rd.resume_code_hash)
      );
  END IF;

  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.research_save_draft(
  p_participant_id text,
  p_resume_code text,
  p_payload jsonb,
  p_current_step text
)
RETURNS text
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  saved_status text;
BEGIN
  IF p_participant_id IS NULL
    OR char_length(btrim(p_participant_id)) NOT BETWEEN 1 AND 120
    OR p_resume_code IS NULL
    OR char_length(p_resume_code) NOT BETWEEN 8 AND 128
    OR p_payload IS NULL
    OR jsonb_typeof(p_payload) <> 'object'
    OR pg_column_size(p_payload) >= 200000
    OR p_current_step NOT IN ('/session-info', '/step1', '/step2', '/step3', '/step4') THEN
    RAISE EXCEPTION 'Dati della bozza non validi.' USING ERRCODE = '22023';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.research_sessions AS rs
    WHERE rs.participant_id = btrim(p_participant_id)
  ) AND NOT EXISTS (
    SELECT 1 FROM public.research_drafts AS rd
    WHERE rd.participant_id = btrim(p_participant_id)
  ) THEN
    RAISE EXCEPTION 'Identificativo partecipante già utilizzato.' USING ERRCODE = '23505';
  END IF;

  INSERT INTO public.research_drafts AS rd (
    participant_id,
    resume_code_hash,
    payload,
    current_step,
    started_at,
    updated_at
  ) VALUES (
    btrim(p_participant_id),
    extensions.crypt(p_resume_code, extensions.gen_salt('bf')),
    p_payload,
    p_current_step,
    now(),
    now()
  )
  ON CONFLICT (participant_id) DO UPDATE SET
    payload = EXCLUDED.payload,
    current_step = EXCLUDED.current_step,
    updated_at = now()
  WHERE rd.submitted_at IS NULL
    AND rd.resume_code_hash = extensions.crypt(p_resume_code, rd.resume_code_hash)
  RETURNING 'saved' INTO saved_status;

  IF saved_status IS NULL THEN
    IF EXISTS (
      SELECT 1 FROM public.research_drafts AS rd
      WHERE rd.participant_id = btrim(p_participant_id)
        AND rd.submitted_at IS NOT NULL
        AND rd.resume_code_hash = extensions.crypt(p_resume_code, rd.resume_code_hash)
    ) THEN
      RETURN 'submitted';
    END IF;
    RAISE EXCEPTION 'Identificativo o codice di ripresa non valido.' USING ERRCODE = '42501';
  END IF;

  RETURN saved_status;
END;
$$;

CREATE OR REPLACE FUNCTION public.research_resume_draft(
  p_participant_id text,
  p_resume_code text
)
RETURNS TABLE (
  payload jsonb,
  current_step text,
  updated_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  IF p_participant_id IS NULL
    OR char_length(btrim(p_participant_id)) NOT BETWEEN 1 AND 120
    OR p_resume_code IS NULL
    OR char_length(p_resume_code) NOT BETWEEN 8 AND 128 THEN
    RAISE EXCEPTION 'Identificativo o codice di ripresa non valido.' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT rd.payload, rd.current_step, rd.updated_at
  FROM public.research_drafts AS rd
  WHERE rd.participant_id = btrim(p_participant_id)
    AND rd.submitted_at IS NULL
    AND rd.resume_code_hash = extensions.crypt(p_resume_code, rd.resume_code_hash);

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Bozza non trovata oppure codice di ripresa non valido.' USING ERRCODE = '42501';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.research_submit_session(
  p_participant_id text,
  p_resume_code text,
  p_context text,
  p_context_custom text,
  p_started_at timestamptz,
  p_ended_at timestamptz,
  p_payload jsonb
)
RETURNS boolean
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  inserted_id uuid;
BEGIN
  IF p_participant_id IS NULL
    OR char_length(btrim(p_participant_id)) NOT BETWEEN 1 AND 120
    OR p_resume_code IS NULL
    OR char_length(p_resume_code) NOT BETWEEN 8 AND 128
    OR p_context IS NULL
    OR char_length(btrim(p_context)) NOT BETWEEN 1 AND 120
    OR char_length(coalesce(p_context_custom, '')) > 500
    OR p_started_at IS NULL
    OR p_ended_at IS NULL
    OR p_ended_at < p_started_at
    OR p_payload IS NULL
    OR jsonb_typeof(p_payload) <> 'object'
    OR pg_column_size(p_payload) >= 200000 THEN
    RAISE EXCEPTION 'Dati della sessione non validi.' USING ERRCODE = '22023';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.research_drafts AS rd
    WHERE rd.participant_id = btrim(p_participant_id)
      AND rd.submitted_at IS NOT NULL
      AND rd.resume_code_hash = extensions.crypt(p_resume_code, rd.resume_code_hash)
  ) THEN
    RETURN true;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.research_drafts AS rd
    WHERE rd.participant_id = btrim(p_participant_id)
      AND rd.submitted_at IS NULL
      AND rd.resume_code_hash = extensions.crypt(p_resume_code, rd.resume_code_hash)
  ) THEN
    RAISE EXCEPTION 'Identificativo o codice di ripresa non valido.' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.research_sessions (
    participant_id,
    context,
    context_custom,
    started_at,
    ended_at,
    payload
  ) VALUES (
    btrim(p_participant_id),
    btrim(p_context),
    coalesce(p_context_custom, ''),
    p_started_at,
    p_ended_at,
    p_payload
  )
  ON CONFLICT (participant_id) DO NOTHING
  RETURNING id INTO inserted_id;

  IF inserted_id IS NULL THEN
    RAISE EXCEPTION 'Identificativo partecipante già utilizzato.' USING ERRCODE = '23505';
  END IF;

  UPDATE public.research_drafts AS rd
  SET submitted_at = now(), updated_at = now()
  WHERE rd.participant_id = btrim(p_participant_id);

  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.researcher_list_session_materials(p_password text)
RETURNS TABLE (
  participant_id text,
  payload jsonb,
  updated_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  IF p_password IS NULL
    OR char_length(p_password) NOT BETWEEN 1 AND 1024
    OR NOT EXISTS (
      SELECT 1 FROM public.researcher_credentials AS rc
      WHERE rc.id = true
        AND rc.password_hash = extensions.crypt(p_password, rc.password_hash)
    ) THEN
    RAISE EXCEPTION 'Credenziali ricercatore non valide.' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT rsm.participant_id, rsm.payload, rsm.updated_at
  FROM public.researcher_session_materials AS rsm;
END;
$$;

CREATE OR REPLACE FUNCTION public.researcher_save_session_material(
  p_password text,
  p_participant_id text,
  p_payload jsonb
)
RETURNS timestamptz
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  saved_at timestamptz;
BEGIN
  IF p_password IS NULL
    OR char_length(p_password) NOT BETWEEN 1 AND 1024
    OR NOT EXISTS (
      SELECT 1 FROM public.researcher_credentials AS rc
      WHERE rc.id = true
        AND rc.password_hash = extensions.crypt(p_password, rc.password_hash)
    ) THEN
    RAISE EXCEPTION 'Credenziali ricercatore non valide.' USING ERRCODE = '42501';
  END IF;

  IF p_participant_id IS NULL
    OR char_length(btrim(p_participant_id)) NOT BETWEEN 1 AND 120
    OR p_payload IS NULL
    OR jsonb_typeof(p_payload) <> 'object'
    OR pg_column_size(p_payload) >= 500000 THEN
    RAISE EXCEPTION 'Materiale del ricercatore non valido.' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.researcher_session_materials AS rsm (
    participant_id, payload, updated_at
  ) VALUES (
    btrim(p_participant_id), p_payload, now()
  )
  ON CONFLICT (participant_id) DO UPDATE SET
    payload = EXCLUDED.payload,
    updated_at = now()
  RETURNING rsm.updated_at INTO saved_at;

  RETURN saved_at;
END;
$$;

CREATE OR REPLACE FUNCTION public.researcher_delete_session(
  p_password text,
  p_participant_id text
)
RETURNS integer
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  deleted_count integer;
BEGIN
  IF p_password IS NULL
    OR char_length(p_password) NOT BETWEEN 1 AND 1024
    OR NOT EXISTS (
      SELECT 1 FROM public.researcher_credentials AS rc
      WHERE rc.id = true
        AND rc.password_hash = extensions.crypt(p_password, rc.password_hash)
    ) THEN
    RAISE EXCEPTION 'Credenziali ricercatore non valide.' USING ERRCODE = '42501';
  END IF;

  IF p_participant_id IS NULL
    OR char_length(btrim(p_participant_id)) NOT BETWEEN 1 AND 120 THEN
    RAISE EXCEPTION 'Identificativo sessione non valido.' USING ERRCODE = '22023';
  END IF;

  DELETE FROM public.research_sessions AS rs
  WHERE rs.participant_id = p_participant_id;
  GET DIAGNOSTICS deleted_count = ROW_COUNT;

  DELETE FROM public.research_drafts AS rd
  WHERE rd.participant_id = p_participant_id;

  RETURN deleted_count;
END;
$$;

REVOKE ALL ON FUNCTION public.research_participant_id_available(text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.research_save_draft(text, text, jsonb, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.research_resume_draft(text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.research_submit_session(text, text, text, text, timestamptz, timestamptz, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.researcher_list_session_materials(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.researcher_save_session_material(text, text, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.researcher_delete_session(text, text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.research_participant_id_available(text, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.research_save_draft(text, text, jsonb, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.research_resume_draft(text, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.research_submit_session(text, text, text, text, timestamptz, timestamptz, jsonb) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.researcher_list_session_materials(text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.researcher_save_session_material(text, text, jsonb) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.researcher_delete_session(text, text) TO anon, authenticated, service_role;