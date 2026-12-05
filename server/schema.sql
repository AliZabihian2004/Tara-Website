CREATE TABLE IF NOT EXISTS supervisors (
  id            serial PRIMARY KEY,
  username      text UNIQUE NOT NULL,
  display_name  text NOT NULL,
  password_hash text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash    text PRIMARY KEY,
  supervisor_id int NOT NULL REFERENCES supervisors ON DELETE CASCADE,
  expires_at    timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS tickets (
  id              bigserial PRIMARY KEY,
  course_slug     text NOT NULL,
  course_title    text NOT NULL,
  instructor_slug text NOT NULL,
  instructor_name text NOT NULL,
  phone           text NOT NULL,
  message         text NOT NULL,
  status          text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'in_progress', 'done')),
  note            text NOT NULL DEFAULT '',
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  updated_by      int REFERENCES supervisors ON DELETE SET NULL
);

-- Added after the first release; existing rows get empty values
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS first_name  text NOT NULL DEFAULT '';
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS last_name   text NOT NULL DEFAULT '';
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS national_id text NOT NULL DEFAULT '';

-- Consultation requests share the tickets table; they leave course/instructor/national_id empty
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'course_request'
  CHECK (kind IN ('course_request', 'consultation'));
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS company text NOT NULL DEFAULT '';
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS assigned_to int REFERENCES supervisors ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS tickets_status_created_idx ON tickets (status, created_at DESC);
CREATE INDEX IF NOT EXISTS tickets_created_idx ON tickets (created_at DESC);
CREATE INDEX IF NOT EXISTS tickets_assigned_idx ON tickets (assigned_to);

-- Supervisor roles; the oldest account becomes admin if there is none yet
ALTER TABLE supervisors ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'supervisor'
  CHECK (role IN ('admin', 'supervisor'));
ALTER TABLE supervisors ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;
UPDATE supervisors SET role = 'admin'
  WHERE id = (SELECT min(id) FROM supervisors)
    AND NOT EXISTS (SELECT 1 FROM supervisors WHERE role = 'admin');

-- One row per field a supervisor changed on a ticket
CREATE TABLE IF NOT EXISTS ticket_events (
  id            bigserial PRIMARY KEY,
  ticket_id     bigint NOT NULL REFERENCES tickets ON DELETE CASCADE,
  supervisor_id int REFERENCES supervisors ON DELETE SET NULL,
  field         text NOT NULL CHECK (field IN ('status', 'note', 'assigned_to')),
  old_value     text,
  new_value     text,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ticket_events_ticket_idx ON ticket_events (ticket_id, created_at);

-- Scheduled sessions of each course; numbered by starts_at order
CREATE TABLE IF NOT EXISTS course_sessions (
  id          bigserial PRIMARY KEY,
  course_slug text NOT NULL,
  starts_at   timestamptz NOT NULL,
  title       text NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS course_sessions_course_idx ON course_sessions (course_slug, starts_at);

-- کد پیگیری: TR- + 6 characters without look-alikes (0/O, 1/I).
-- The volatile default also gives every existing row its own code when the column is added.
CREATE OR REPLACE FUNCTION tara_tracking_code() RETURNS text LANGUAGE sql VOLATILE AS $$
  SELECT 'TR-' || string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '')
  FROM generate_series(1, 6)
$$;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS tracking_code text NOT NULL DEFAULT tara_tracking_code();
CREATE UNIQUE INDEX IF NOT EXISTS tickets_tracking_code_idx ON tickets (tracking_code);

-- Course gallery photos, uploaded from the panel; shown on course pages in position order
CREATE TABLE IF NOT EXISTS course_photos (
  id           bigserial PRIMARY KEY,
  course_slug  text NOT NULL,
  position     int  NOT NULL DEFAULT 0,
  caption      text NOT NULL DEFAULT '',
  content_type text NOT NULL CHECK (content_type IN ('image/webp', 'image/jpeg', 'image/png')),
  data         bytea NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS course_photos_course_idx ON course_photos (course_slug, position, id);

-- Instructor details edited in the panel; a missing row means the defaults in catalog.py apply.
-- photo_version changes on every photo change so its URL can be cached forever.
CREATE TABLE IF NOT EXISTS instructor_profiles (
  slug          text PRIMARY KEY,
  name          text NOT NULL,
  role          text NOT NULL DEFAULT '',
  intro         text NOT NULL DEFAULT '',
  about         text NOT NULL DEFAULT '',
  credentials   text[] NOT NULL DEFAULT '{}',
  experience    text NOT NULL DEFAULT '',
  education     text NOT NULL DEFAULT '',
  photo         bytea,
  photo_type    text CHECK (photo_type IN ('image/webp', 'image/jpeg', 'image/png')),
  photo_version int NOT NULL DEFAULT 0,
  updated_at    timestamptz NOT NULL DEFAULT now()
);
