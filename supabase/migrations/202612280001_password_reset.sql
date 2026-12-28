BEGIN;
CREATE TABLE sliegh.password_resets (
 owner integer PRIMARY KEY REFERENCES sliegh.users(id) ON DELETE CASCADE,
 token text UNIQUE NOT NULL,
 expires bigint NOT NULL
);
ALTER TABLE sliegh.password_resets ENABLE ROW LEVEL SECURITY;
CREATE POLICY server_only ON sliegh.password_resets FOR ALL TO sliegh_app USING (true) WITH CHECK (true);
GRANT SELECT, INSERT, UPDATE, DELETE ON sliegh.password_resets TO sliegh_app;

CREATE FUNCTION sliegh.consume_reset(token_hash text, new_hash text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE uid integer;
BEGIN
 DELETE FROM sliegh.password_resets WHERE token=token_hash AND expires>extract(epoch FROM clock_timestamp())*1000 RETURNING owner INTO uid;
 IF uid IS NULL THEN RETURN false; END IF;
 UPDATE sliegh.users SET password=new_hash WHERE id=uid;
 DELETE FROM sliegh.sessions WHERE owner=uid;
 DELETE FROM sliegh.attempts WHERE identifier IN (SELECT admission FROM sliegh.users WHERE id=uid UNION SELECT email FROM sliegh.users WHERE id=uid);
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION sliegh.consume_reset(text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION sliegh.consume_reset(text,text) TO sliegh_app;
COMMIT;
