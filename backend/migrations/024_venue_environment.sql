ALTER TABLE wamo.venues ADD COLUMN environment text
 CHECK (environment IN ('indoor','outdoor','both'));
