ALTER TABLE wamo.venues
 ADD COLUMN photo bytea CHECK (octet_length(photo)<=600000),
 ADD COLUMN archived boolean NOT NULL DEFAULT false,
 ADD CHECK (NOT (archived AND published));
ALTER TABLE wamo.ideas
 ADD COLUMN photo bytea CHECK (octet_length(photo)<=600000),
 ADD COLUMN archived boolean NOT NULL DEFAULT false,
 ADD CHECK (NOT (archived AND published));
