BEGIN;
CREATE TABLE IF NOT EXISTS sliegh.event_owner (
  singleton integer PRIMARY KEY DEFAULT 1 CHECK (singleton=1),
  owner integer NOT NULL UNIQUE REFERENCES sliegh.admins(owner) ON DELETE RESTRICT
);
ALTER TABLE sliegh.event_owner ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON sliegh.event_owner FROM PUBLIC, sliegh_app;
GRANT SELECT ON sliegh.event_owner TO sliegh_app;
CREATE POLICY read_owner ON sliegh.event_owner FOR SELECT TO sliegh_app USING (true);
CREATE FUNCTION sliegh.demote(p_token text, p_actor integer, p_target integer, p_admission text)
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog AS $$
  WITH removed AS (
    DELETE FROM sliegh.admins a USING sliegh.event_owner e, sliegh.sessions s, sliegh.users u
    WHERE e.owner=p_actor AND s.owner=e.owner AND s.token=p_token
      AND s.expires>extract(epoch FROM clock_timestamp())*1000
      AND a.owner=p_target AND a.owner<>e.owner AND u.id=a.owner AND u.admission=p_admission
    RETURNING a.owner
  ), invalidated AS (
    DELETE FROM sliegh.sessions WHERE owner IN (SELECT owner FROM removed)
  )
  SELECT EXISTS(SELECT 1 FROM removed);
$$;
REVOKE ALL ON FUNCTION sliegh.demote(text,integer,integer,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION sliegh.demote(text,integer,integer,text) TO sliegh_app;
COMMIT;
