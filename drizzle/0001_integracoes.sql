CREATE TABLE "financas"."api_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"token_hash" text NOT NULL,
	"hint" text NOT NULL,
	"expires_at" timestamp with time zone,
	"last_used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "api_tokens_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
ALTER TABLE "financas"."transactions" ADD COLUMN "external_source" text;--> statement-breakpoint
ALTER TABLE "financas"."transactions" ADD COLUMN "external_id" text;--> statement-breakpoint
ALTER TABLE "financas"."api_tokens" ADD CONSTRAINT "api_tokens_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "financas"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "api_tokens_user_id_idx" ON "financas"."api_tokens" USING btree ("user_id");--> statement-breakpoint
ALTER TABLE "financas"."transactions" ADD CONSTRAINT "transactions_external_unique" UNIQUE("user_id","external_source","external_id");--> statement-breakpoint
ALTER TABLE "financas"."transactions" ADD CONSTRAINT "transactions_external_valid" CHECK (("financas"."transactions"."external_source" is null) = ("financas"."transactions"."external_id" is null));