ALTER TABLE wamo.venues ADD COLUMN main_category text, ADD COLUMN subcategory text;

UPDATE wamo.venues
SET main_category='კვება და სასმელი რესტორნები',
    subcategory=CASE WHEN lower(trim(category)) IN ('კაფე','cafe','café') THEN 'კაფეები' ELSE NULL END
WHERE lower(trim(category)) IN ('კაფე','cafe','café','რესტორანი','restaurant');

UPDATE wamo.venues
SET main_category='კულტურა და ხელოვნება'
WHERE lower(trim(category)) IN ('კულტურული სივრცე','art');
