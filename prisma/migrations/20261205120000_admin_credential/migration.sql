-- Admin password saved by "Forgot password" (replaces ADMIN_PASSWORD_HASH_B64 while a row exists)
-- CreateTable
CREATE TABLE "AdminCredential" (
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdminCredential_pkey" PRIMARY KEY ("email")
);
