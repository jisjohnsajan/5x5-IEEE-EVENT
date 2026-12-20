DO $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='sliegh_app') THEN
   CREATE ROLE sliegh_app LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE;
 END IF;
END $$;
GRANT USAGE ON SCHEMA sliegh TO sliegh_app;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA sliegh TO sliegh_app;
GRANT SELECT, INSERT ON sliegh.users,sliegh.activities TO sliegh_app;
GRANT SELECT, INSERT, UPDATE ON sliegh.files,sliegh.runs TO sliegh_app;
GRANT SELECT, INSERT, DELETE ON sliegh.sessions TO sliegh_app;
GRANT SELECT, INSERT, DELETE, UPDATE ON sliegh.attempts TO sliegh_app;
GRANT SELECT ON sliegh.admins TO sliegh_app;
DO $$
DECLARE t text;
BEGIN
 FOREACH t IN ARRAY ARRAY['users','sessions','files','runs','activities','attempts','admins'] LOOP
   EXECUTE format('CREATE POLICY server_only ON sliegh.%I FOR ALL TO sliegh_app USING (true) WITH CHECK (true)', t);
 END LOOP;
END $$;
CREATE INDEX IF NOT EXISTS assigned ON sliegh.activities(target, opens);
CREATE INDEX IF NOT EXISTS outstanding ON sliegh.runs(verdict, started);
CREATE INDEX IF NOT EXISTS session_owner ON sliegh.sessions(owner);
