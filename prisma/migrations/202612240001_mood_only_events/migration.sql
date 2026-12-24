-- The Event page says "What happened? (Optional)" and the server saves an Event with a mood alone, but the first version
-- of the table refused empty words, so every such save failed. An Event now needs words or a mood.
ALTER TABLE "Event" DROP CONSTRAINT "Event_content_not_blank_check";
ALTER TABLE "Event" ADD CONSTRAINT "Event_words_or_mood_check" CHECK (length(btrim("content")) > 0 OR "primaryGardenMood" IS NOT NULL);
