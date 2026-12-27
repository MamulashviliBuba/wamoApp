CREATE TABLE wamo.advice_usage (
 owner text PRIMARY KEY, day date NOT NULL, requests integer NOT NULL
);
GRANT SELECT, INSERT, UPDATE ON wamo.advice_usage TO wamo_app;
