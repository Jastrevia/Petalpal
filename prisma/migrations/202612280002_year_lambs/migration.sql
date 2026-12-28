-- Year of the Goat lambs (lib/year-lambs.js) and the avatar frame they open. Additive only.
ALTER TABLE "User" ADD COLUMN "avatarFrame" VARCHAR(24);

CREATE TABLE "YearLamb" (
    "userId" TEXT NOT NULL,
    "lambId" VARCHAR(16) NOT NULL,
    "source" VARCHAR(24) NOT NULL,
    "localDate" VARCHAR(10) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "YearLamb_pkey" PRIMARY KEY ("userId","lambId")
);

CREATE UNIQUE INDEX "YearLamb_userId_source_key" ON "YearLamb"("userId", "source");

ALTER TABLE "YearLamb" ADD CONSTRAINT "YearLamb_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
