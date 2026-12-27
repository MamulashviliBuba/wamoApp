ALTER TABLE wamo.profiles ADD COLUMN age smallint CHECK(age BETWEEN 1 AND 120),
 ADD COLUMN avatar bytea CHECK(octet_length(avatar)<=600000);