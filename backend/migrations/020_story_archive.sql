ALTER TABLE wamo.stories
 ADD COLUMN expires_at timestamptz,
 ADD COLUMN prior_audience text,
 ADD CONSTRAINT story_archive_state CHECK (
  (expires_at IS NULL AND prior_audience IS NULL) OR
  (expires_at IS NOT NULL AND audience='private' AND prior_audience IS NOT NULL
   AND prior_audience IN ('private','pair','public'))
 );
CREATE INDEX story_expiry ON wamo.stories(expires_at) WHERE expires_at IS NOT NULL;
GRANT UPDATE (expires_at,prior_audience,audience) ON wamo.stories TO wamo_app;
