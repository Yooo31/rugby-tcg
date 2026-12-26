-- Boosters départementaux : consignés avec les autres ouvertures.
ALTER TABLE "booster_openings" DROP CONSTRAINT "booster_openings_source_check";
ALTER TABLE "booster_openings" ADD CONSTRAINT "booster_openings_source_check"
  CHECK ("source" IN ('free', 'bonus', 'vip', 'regional', 'department'));
