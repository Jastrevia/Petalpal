-- Class timetable (lib/class-timetable.js): one row per owner. Additive only.
CREATE TABLE "ClassTimetable" (
    "userId" TEXT NOT NULL,
    "classes" JSONB NOT NULL,
    "endsOn" VARCHAR(10),
    "giftKeepsake" VARCHAR(48),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClassTimetable_pkey" PRIMARY KEY ("userId")
);

ALTER TABLE "ClassTimetable" ADD CONSTRAINT "ClassTimetable_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
