BEGIN;
ALTER TABLE sliegh.admins ADD COLUMN IF NOT EXISTS granted_by integer REFERENCES sliegh.users(id);
ALTER TABLE sliegh.admins ADD COLUMN IF NOT EXISTS granted_at timestamptz;
CREATE OR REPLACE FUNCTION sliegh.promote(p_token text, p_actor integer, p_target integer, p_admission text)
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog AS $$
  WITH added AS (
    INSERT INTO sliegh.admins(owner,granted_by,granted_at)
    SELECT u.id, a.owner, now()
    FROM sliegh.sessions s JOIN sliegh.admins a ON s.owner=a.owner
    JOIN sliegh.users u ON u.id=p_target AND u.admission=p_admission
    WHERE s.token=p_token AND a.owner=p_actor AND u.id<>a.owner
      AND s.expires>extract(epoch FROM clock_timestamp())*1000
    ON CONFLICT (owner) DO NOTHING RETURNING owner
  ), invalidated AS (
    DELETE FROM sliegh.sessions WHERE owner IN (SELECT owner FROM added)
  )
  SELECT EXISTS(SELECT 1 FROM added);
$$;
REVOKE ALL ON FUNCTION sliegh.promote(text,integer,integer,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION sliegh.promote(text,integer,integer,text) TO sliegh_app;
COMMIT;
