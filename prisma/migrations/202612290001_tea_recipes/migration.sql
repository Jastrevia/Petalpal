-- Tea recipe book (lib/tea-recipes.js): one row per recipe an owner has made. Additive only.
CREATE TABLE "FairyTeaRecipe" (
    "userId" TEXT NOT NULL,
    "recipe" VARCHAR(32) NOT NULL,
    "madeAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FairyTeaRecipe_pkey" PRIMARY KEY ("userId", "recipe")
);

ALTER TABLE "FairyTeaRecipe" ADD CONSTRAINT "FairyTeaRecipe_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
