CREATE TABLE wamo.reply_likes(
 reply uuid NOT NULL REFERENCES wamo.replies(id) ON DELETE CASCADE,
 owner text NOT NULL,
 PRIMARY KEY(reply,owner)
);
GRANT SELECT,INSERT,DELETE ON wamo.reply_likes TO wamo_app;
