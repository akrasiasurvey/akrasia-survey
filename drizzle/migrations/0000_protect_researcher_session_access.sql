CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

CREATE TABLE public.researcher_credentials (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.researcher_credentials TO service_role;

ALTER TABLE public.researcher_credentials ENABLE ROW LEVEL SECURITY;

INSERT INTO public.researcher_credentials (id, password_hash)
VALUES (true, extensions.crypt('ricerca2026', extensions.gen_salt('bf')));

DROP POLICY IF EXISTS "Chiunque puo leggere le sessioni di ricerca" ON public.research_sessions;
DROP POLICY IF EXISTS "Eliminazione sessioni dalla dashboard ricercatore" ON public.research_sessions;

REVOKE SELECT, DELETE ON public.research_sessions FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.researcher_list_sessions(p_password text)
RETURNS TABLE (
  participant_id text,
  context text,
  context_custom text,
  started_at timestamptz,
  ended_at timestamptz,
  payload jsonb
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
      SELECT 1
      FROM public.researcher_credentials AS rc
      WHERE rc.id = true
        AND rc.password_hash = extensions.crypt(p_password, rc.password_hash)
    ) THEN
    RAISE EXCEPTION 'Credenziali ricercatore non valide.' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    rs.participant_id,
    rs.context,
    rs.context_custom,
    rs.started_at,
    rs.ended_at,
    rs.payload
  FROM public.research_sessions AS rs
  ORDER BY rs.started_at DESC;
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
      SELECT 1
      FROM public.researcher_credentials AS rc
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
  RETURN deleted_count;
END;
$$;

REVOKE ALL ON FUNCTION public.researcher_list_sessions(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.researcher_delete_session(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.researcher_list_sessions(text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.researcher_delete_session(text, text) TO anon, authenticated, service_role;