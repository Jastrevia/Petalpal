-- Her reply to an Event (lib/event-reply.js): one row per Event, gone with the Event or the account.
CREATE TABLE "EventReply" (
    "eventId" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "localDate" VARCHAR(10) NOT NULL,
    "locale" VARCHAR(16) NOT NULL,
    "source" VARCHAR(8) NOT NULL,
    "text" VARCHAR(400) NOT NULL,
    "low" BOOLEAN NOT NULL DEFAULT false,
    "concern" VARCHAR(16),
    "followUp" VARCHAR(200),
    "followUpAnswer" VARCHAR(8),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EventReply_pkey" PRIMARY KEY ("eventId")
);

CREATE UNIQUE INDEX "EventReply_eventId_ownerId_key" ON "EventReply"("eventId", "ownerId");

CREATE INDEX "EventReply_ownerId_localDate_idx" ON "EventReply"("ownerId", "localDate");

ALTER TABLE "EventReply" ADD CONSTRAINT "EventReply_eventId_ownerId_fkey" FOREIGN KEY ("eventId", "ownerId") REFERENCES "Event"("id", "ownerId") ON DELETE CASCADE ON UPDATE CASCADE;
