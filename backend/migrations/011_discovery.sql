ALTER TABLE wamo.venues ADD COLUMN hours text, ADD COLUMN phone text;
CREATE TABLE wamo.saved_folders (
 owner text NOT NULL, item uuid NOT NULL, folder text NOT NULL CHECK(length(folder) BETWEEN 1 AND 60),
 PRIMARY KEY(owner,item)
);
GRANT SELECT,INSERT,UPDATE,DELETE ON wamo.saved_folders TO wamo_app;
