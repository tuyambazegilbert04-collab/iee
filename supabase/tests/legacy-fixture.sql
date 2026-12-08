-- Entirely synthetic. Reserved .invalid domains, fixed dates, explicit bigint IDs.
-- schema.sql is the historical baseline, not the new migration entry point.
\ir ../schema.sql
INSERT INTO public.contact_messages(id,name,email,message,created_at) VALUES
 (1,'Synthetic One','one@example.invalid','Synthetic migration payload', '2020-01-01Z'),
 (42,'Synthetic Unicode Ω','two@example.invalid',E'Line one\nLine two', '2020-01-02Z'),
 (9007199254740993,'Synthetic Bigint','three@example.invalid','', '2020-01-03Z');
INSERT INTO public.events(id,title,description,event_date,category,location,created_at) VALUES
 (1,'Synthetic event one','Synthetic only','2020-01-01','test',NULL,'2020-01-01Z'),
 (42,'Synthetic event two','Synthetic only','2030-01-01','test','Test location','2020-01-02Z'),
 (9007199254740993,'Synthetic event three','Synthetic only','2020-02-01','test','','2020-01-03Z');
INSERT INTO public.updates(id,title,excerpt,category,published_at,created_at) VALUES
 (1,'Synthetic update one','Synthetic only','test','2020-01-01','2020-01-01Z'),
 (42,'Synthetic update two','Synthetic only','test','2030-01-01','2020-01-02Z'),
 (9007199254740993,'Synthetic update three','Synthetic only','test','2020-01-03','2020-01-03Z');
SELECT setval(pg_get_serial_sequence('public.contact_messages','id'),9007199254740993,true);
SELECT setval(pg_get_serial_sequence('public.events','id'),9007199254740993,true);
SELECT setval(pg_get_serial_sequence('public.updates','id'),9007199254740993,true);
-- Unknown extra columns and dependencies must survive verbatim.
ALTER TABLE public.events ADD COLUMN synthetic_extra jsonb DEFAULT '{"synthetic":true}';
CREATE TABLE public.synthetic_event_links(id integer PRIMARY KEY, event_id bigint REFERENCES public.events(id));
INSERT INTO public.synthetic_event_links VALUES (1,42);
GRANT USAGE ON SCHEMA public TO anon,authenticated,service_role;
GRANT SELECT ON public.events,public.updates TO anon,authenticated,service_role;
GRANT INSERT ON public.contact_messages TO anon;
GRANT SELECT (email) ON public.contact_messages TO authenticated;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO anon,authenticated,service_role;

-- Model Supabase-style automatic API grants; the foundation must neutralize them.
ALTER DEFAULT PRIVILEGES GRANT SELECT,INSERT,UPDATE,DELETE ON TABLES TO anon,authenticated,service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon,authenticated,service_role;
GRANT CREATE ON SCHEMA public TO anon,authenticated;
