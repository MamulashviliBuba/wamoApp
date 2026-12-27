ALTER TABLE wamo.profiles ADD COLUMN dob date, ADD COLUMN is_public boolean NOT NULL DEFAULT false, ADD COLUMN share_id uuid UNIQUE NOT NULL DEFAULT gen_random_uuid();
