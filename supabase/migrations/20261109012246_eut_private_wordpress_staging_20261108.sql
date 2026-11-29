
CREATE SCHEMA IF NOT EXISTS eut_migration;
REVOKE ALL ON SCHEMA eut_migration FROM PUBLIC, anon, authenticated;

CREATE TABLE IF NOT EXISTS eut_migration.sources (
 source_key text PRIMARY KEY,
 sha256 text NOT NULL CHECK (sha256 ~ '^[0-9a-f]{64}$'),
 exported_at text NOT NULL,
 expected_users integer NOT NULL CHECK(expected_users>=0),
 expected_candidates integer NOT NULL CHECK(expected_candidates>=0),
 expected_employers integer NOT NULL CHECK(expected_employers>=0),
 expected_jobs integer NOT NULL CHECK(expected_jobs>=0),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS eut_migration.legacy_accounts (
 source_key text NOT NULL REFERENCES eut_migration.sources(source_key),
 wp_user_id bigint NOT NULL,
 wp_login text,
 wp_email text,
 display_name text,
 roles text[] NOT NULL DEFAULT '{}',
 auth_user_id uuid UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
 claim_status text NOT NULL DEFAULT 'unclaimed'
  CHECK(claim_status IN ('unclaimed','pending_review','verified','rejected')),
 imported_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(source_key,wp_user_id)
);
CREATE TABLE IF NOT EXISTS eut_migration.legacy_directory (
 source_key text NOT NULL REFERENCES eut_migration.sources(source_key),
 wp_post_id bigint NOT NULL,
 kind text NOT NULL CHECK(kind IN ('candidate','employer')),
 wp_user_id bigint NOT NULL,
 slug text NOT NULL,
 title text NOT NULL,
 plain_bio text,
 specialty_title text,
 location1 text,
 location2 text,
 location3 text,
 contact_email text,
 contact_phone text,
 source_status text NOT NULL,
 source_approved boolean NOT NULL DEFAULT false,
 review_status text NOT NULL DEFAULT 'pending_review'
  CHECK(review_status IN ('pending_review','approved','rejected')),
 imported_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(source_key,wp_post_id),
 FOREIGN KEY(source_key,wp_user_id) REFERENCES eut_migration.legacy_accounts(source_key,wp_user_id)
);
CREATE TABLE IF NOT EXISTS eut_migration.legacy_jobs (
 source_key text NOT NULL REFERENCES eut_migration.sources(source_key),
 wp_post_id bigint NOT NULL,
 slug text NOT NULL,
 title text NOT NULL,
 plain_description text,
 source_status text NOT NULL,
 imported_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(source_key,wp_post_id)
);
CREATE TABLE IF NOT EXISTS eut_migration.legacy_terms (
 source_key text NOT NULL REFERENCES eut_migration.sources(source_key),
 wp_term_id bigint NOT NULL,
 term_name text NOT NULL,
 slug text NOT NULL,
 PRIMARY KEY(source_key,wp_term_id)
);
CREATE TABLE IF NOT EXISTS eut_migration.legacy_taxonomy (
 source_key text NOT NULL REFERENCES eut_migration.sources(source_key),
 wp_term_taxonomy_id bigint NOT NULL,
 wp_term_id bigint NOT NULL,
 taxonomy text NOT NULL,
 parent_id bigint,
 PRIMARY KEY(source_key,wp_term_taxonomy_id)
);
CREATE TABLE IF NOT EXISTS eut_migration.legacy_term_relationships (
 source_key text NOT NULL REFERENCES eut_migration.sources(source_key),
 wp_object_id bigint NOT NULL,
 wp_term_taxonomy_id bigint NOT NULL,
 PRIMARY KEY(source_key,wp_object_id,wp_term_taxonomy_id)
);
CREATE TABLE IF NOT EXISTS eut_migration.legacy_media (
 source_key text NOT NULL REFERENCES eut_migration.sources(source_key),
 wp_post_id bigint NOT NULL,
 file_path text,
 source_status text,
 PRIMARY KEY(source_key,wp_post_id)
);
ALTER TABLE eut_migration.sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE eut_migration.legacy_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE eut_migration.legacy_directory ENABLE ROW LEVEL SECURITY;
ALTER TABLE eut_migration.legacy_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE eut_migration.legacy_terms ENABLE ROW LEVEL SECURITY;
ALTER TABLE eut_migration.legacy_taxonomy ENABLE ROW LEVEL SECURITY;
ALTER TABLE eut_migration.legacy_term_relationships ENABLE ROW LEVEL SECURITY;
ALTER TABLE eut_migration.legacy_media ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA eut_migration FROM PUBLIC, anon, authenticated;
