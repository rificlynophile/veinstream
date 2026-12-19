CREATE TABLE "artifacts" (
	"id" serial PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"name" text NOT NULL,
	"description" text NOT NULL,
	"rarity" text NOT NULL,
	"rule" text NOT NULL,
	"threshold" integer NOT NULL,
	CONSTRAINT "artifacts_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "completed_episodes" (
	"user" integer NOT NULL,
	"anime" text NOT NULL,
	"ep" integer NOT NULL,
	"seconds" integer NOT NULL,
	"created" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "completed_episodes_user_anime_ep_pk" PRIMARY KEY("user","anime","ep")
);
--> statement-breakpoint
CREATE TABLE "inventory" (
	"user" integer NOT NULL,
	"item" integer NOT NULL,
	"created" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "inventory_user_item_pk" PRIMARY KEY("user","item")
);
--> statement-breakpoint
ALTER TABLE "completed_episodes" ADD CONSTRAINT "completed_episodes_user_users_id_fk" FOREIGN KEY ("user") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "completed_episodes" ADD CONSTRAINT "completed_episodes_anime_anime_id_fk" FOREIGN KEY ("anime") REFERENCES "public"."anime"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory" ADD CONSTRAINT "inventory_user_users_id_fk" FOREIGN KEY ("user") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory" ADD CONSTRAINT "inventory_item_artifacts_id_fk" FOREIGN KEY ("item") REFERENCES "public"."artifacts"("id") ON DELETE cascade ON UPDATE no action;