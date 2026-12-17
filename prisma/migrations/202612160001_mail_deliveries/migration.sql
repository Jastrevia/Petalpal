-- Personal Mailbox letters: one row per owner per delivered letter; its gift is claimed once.
CREATE TABLE "MailDelivery" (
    "userId" TEXT NOT NULL,
    "letterId" VARCHAR(64) NOT NULL,
    "localDate" VARCHAR(10) NOT NULL,
    "deliveredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "claimedAt" TIMESTAMP(3),
    "granted" JSONB,

    CONSTRAINT "MailDelivery_pkey" PRIMARY KEY ("userId","letterId")
);

ALTER TABLE "MailDelivery" ADD CONSTRAINT "MailDelivery_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
