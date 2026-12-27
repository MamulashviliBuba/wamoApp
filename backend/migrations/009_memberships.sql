CREATE TABLE wamo.membership_plans (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 months integer UNIQUE NOT NULL CHECK(months BETWEEN 1 AND 120),
 regular integer NOT NULL CHECK(regular BETWEEN 1 AND 9999999),
 promo integer CHECK(promo BETWEEN 1 AND regular),
 trial integer NOT NULL CHECK(trial BETWEEN 0 AND 365),
 enabled boolean NOT NULL DEFAULT true,
 available boolean NOT NULL DEFAULT true,
 revision integer NOT NULL DEFAULT 1
);
INSERT INTO wamo.membership_plans(months,regular,promo,trial) VALUES
 (1,1500,1000,7),(3,4500,2700,7),(5,7500,4000,7),(6,9000,4800,7),(12,18000,8400,7);

CREATE TABLE wamo.memberships (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner text NOT NULL,
 plan uuid NOT NULL REFERENCES wamo.membership_plans,
 revision integer NOT NULL, months integer NOT NULL, amount integer NOT NULL, trial integer NOT NULL,
 authorized_at timestamptz NOT NULL DEFAULT now(), terms text NOT NULL,
 checkout uuid UNIQUE, token text,
 state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','trial','active','processing','failed','ended')),
 cancelled_at timestamptz, anchor timestamptz, due timestamptz,
 cycle integer NOT NULL DEFAULT 0, attempt uuid UNIQUE, payment uuid UNIQUE, attempted_at timestamptz
);
CREATE UNIQUE INDEX membership_open ON wamo.memberships(owner) WHERE state NOT IN ('failed','ended');
CREATE INDEX membership_due ON wamo.memberships(due);
GRANT SELECT, INSERT, UPDATE ON wamo.membership_plans,wamo.memberships TO wamo_app;
