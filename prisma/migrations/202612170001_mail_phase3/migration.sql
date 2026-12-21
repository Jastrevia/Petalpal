-- Mailbox phase 3 (lib/mail-letters.js): what a letter carries beyond its fixed words (companion
-- numbers; a staff letter's template, note and gift), the staff page's lookup by letter, and the
-- local date of each account's last Mailbox check (come-back letters). Adds only; nothing is rewritten.
ALTER TABLE "MailDelivery" ADD COLUMN "content" JSONB;
CREATE INDEX "MailDelivery_letterId_idx" ON "MailDelivery"("letterId");
ALTER TABLE "User" ADD COLUMN "mailCheckedOn" VARCHAR(10);
