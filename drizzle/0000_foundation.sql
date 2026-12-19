CREATE TABLE "anime" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"meta" jsonb NOT NULL,
	"updated" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "admin_log" (
	"id" serial PRIMARY KEY NOT NULL,
	"admin" integer NOT NULL,
	"action" text NOT NULL,
	"created" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "provider_calls" (
	"id" serial PRIMARY KEY NOT NULL,
	"path" text NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"status" integer
);
--> statement-breakpoint
CREATE TABLE "episodes" (
	"anime" text NOT NULL,
	"number" integer NOT NULL,
	"slug" text,
	"title" text,
	"date" text,
	CONSTRAINT "episodes_anime_number_pk" PRIMARY KEY("anime","number")
);
--> statement-breakpoint
CREATE TABLE "provider_jobs" (
	"path" text PRIMARY KEY NOT NULL,
	"due" timestamp with time zone DEFAULT now() NOT NULL,
	"status" text,
	"failures" integer DEFAULT 0 NOT NULL,
	"cache" jsonb
);
--> statement-breakpoint
CREATE TABLE "xp_ledger" (
	"id" serial PRIMARY KEY NOT NULL,
	"user" integer NOT NULL,
	"kind" text NOT NULL,
	"event" text NOT NULL,
	"amount" integer NOT NULL,
	"created" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "library" (
	"user" integer NOT NULL,
	"anime" text NOT NULL,
	"kind" text NOT NULL,
	"ep" integer DEFAULT 0 NOT NULL,
	"seconds" integer DEFAULT 0,
	"updated" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "library_user_anime_kind_ep_pk" PRIMARY KEY("user","anime","kind","ep")
);
--> statement-breakpoint
CREATE TABLE "limits" (
	"key" text PRIMARY KEY NOT NULL,
	"count" integer NOT NULL,
	"expires" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "links" (
	"user" integer NOT NULL,
	"target" integer NOT NULL,
	"kind" text NOT NULL,
	CONSTRAINT "links_user_target_pk" PRIMARY KEY("user","target")
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" serial PRIMARY KEY NOT NULL,
	"user" integer NOT NULL,
	"message" text NOT NULL,
	"url" text NOT NULL,
	"read" boolean DEFAULT false,
	"created" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "posts" (
	"id" serial PRIMARY KEY NOT NULL,
	"user" integer NOT NULL,
	"room" text NOT NULL,
	"parent" integer,
	"body" text NOT NULL,
	"spoiler" boolean DEFAULT false,
	"pin" boolean DEFAULT false,
	"removed" boolean DEFAULT false,
	"created" timestamp with time zone DEFAULT now() NOT NULL,
	"history" jsonb DEFAULT '[]'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reactions" (
	"user" integer NOT NULL,
	"post" integer NOT NULL,
	"kind" text NOT NULL,
	CONSTRAINT "reactions_user_post_pk" PRIMARY KEY("user","post")
);
--> statement-breakpoint
CREATE TABLE "reports" (
	"id" serial PRIMARY KEY NOT NULL,
	"user" integer NOT NULL,
	"target" integer NOT NULL,
	"post" integer,
	"reason" text NOT NULL,
	"closed" boolean DEFAULT false,
	"created" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"key" text PRIMARY KEY NOT NULL,
	"value" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tokens" (
	"digest" text PRIMARY KEY NOT NULL,
	"user" integer NOT NULL,
	"kind" text NOT NULL,
	"expires" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"hash" text NOT NULL,
	"role" text DEFAULT 'member' NOT NULL,
	"verified" boolean DEFAULT false,
	"banned" boolean DEFAULT false,
	"joined" timestamp with time zone DEFAULT now() NOT NULL,
	"seen" timestamp with time zone DEFAULT now() NOT NULL,
	"xp" integer DEFAULT 0 NOT NULL,
	"profile" jsonb DEFAULT '{}'::jsonb NOT NULL,
	CONSTRAINT "users_name_unique" UNIQUE("name"),
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "admin_log" ADD CONSTRAINT "admin_log_admin_users_id_fk" FOREIGN KEY ("admin") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "episodes" ADD CONSTRAINT "episodes_anime_anime_id_fk" FOREIGN KEY ("anime") REFERENCES "public"."anime"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "xp_ledger" ADD CONSTRAINT "xp_ledger_user_users_id_fk" FOREIGN KEY ("user") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library" ADD CONSTRAINT "library_user_users_id_fk" FOREIGN KEY ("user") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library" ADD CONSTRAINT "library_anime_anime_id_fk" FOREIGN KEY ("anime") REFERENCES "public"."anime"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "links" ADD CONSTRAINT "links_user_users_id_fk" FOREIGN KEY ("user") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "links" ADD CONSTRAINT "links_target_users_id_fk" FOREIGN KEY ("target") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_users_id_fk" FOREIGN KEY ("user") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "posts" ADD CONSTRAINT "posts_user_users_id_fk" FOREIGN KEY ("user") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reactions" ADD CONSTRAINT "reactions_user_users_id_fk" FOREIGN KEY ("user") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reactions" ADD CONSTRAINT "reactions_post_posts_id_fk" FOREIGN KEY ("post") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_user_users_id_fk" FOREIGN KEY ("user") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_target_users_id_fk" FOREIGN KEY ("target") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tokens" ADD CONSTRAINT "tokens_user_users_id_fk" FOREIGN KEY ("user") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "anime_title_index" ON "anime" USING btree ("title");--> statement-breakpoint
CREATE INDEX "provider_calls_at_index" ON "provider_calls" USING btree ("at");--> statement-breakpoint
CREATE UNIQUE INDEX "xp_ledger_user_kind_event_index" ON "xp_ledger" USING btree ("user","kind","event");--> statement-breakpoint
CREATE INDEX "notifications_user_created_index" ON "notifications" USING btree ("user","created");--> statement-breakpoint
CREATE INDEX "posts_room_created_index" ON "posts" USING btree ("room","created");--> statement-breakpoint
CREATE INDEX "tokens_user_index" ON "tokens" USING btree ("user");