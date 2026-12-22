CREATE TYPE "public"."security_audit_action" AS ENUM('auth.sign_in', 'auth.sign_in_blocked_disabled', 'auth.session_revoked', 'user.created', 'user.password_changed', 'user.password_reset_by_admin', 'user.disabled', 'user.enabled');--> statement-breakpoint
CREATE TABLE "rate_limit" (
	"key" text PRIMARY KEY NOT NULL,
	"count" integer NOT NULL,
	"window_start_ms" bigint NOT NULL,
	"expires_at_ms" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "security_audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"action" "security_audit_action" NOT NULL,
	"actor_id" text,
	"target_user_id" text,
	"ip_address" text,
	"user_agent" text,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "security_audit_logs" ADD CONSTRAINT "security_audit_logs_actor_id_user_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "security_audit_logs" ADD CONSTRAINT "security_audit_logs_target_user_id_user_id_fk" FOREIGN KEY ("target_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "rate_limit_expires_at_idx" ON "rate_limit" USING btree ("expires_at_ms");--> statement-breakpoint
CREATE INDEX "security_audit_logs_action_created_idx" ON "security_audit_logs" USING btree ("action","created_at");--> statement-breakpoint
CREATE INDEX "security_audit_logs_actor_id_idx" ON "security_audit_logs" USING btree ("actor_id");--> statement-breakpoint
CREATE INDEX "security_audit_logs_target_user_id_idx" ON "security_audit_logs" USING btree ("target_user_id");