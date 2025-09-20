CREATE TABLE `accounts` (
	`account_id` text PRIMARY KEY NOT NULL,
	`password` text NOT NULL,
	`token` text,
	`name` text,
	`icon` integer,
	`banned` integer DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE `contents` (
	`id` integer PRIMARY KEY NOT NULL,
	`content_type` integer NOT NULL,
	`title` text,
	`publisher` text,
	`description` text,
	`download_url` text,
	`image_url` text,
	`date` text NOT NULL,
	`download_count` integer,
	`vote_average_score` integer,
	`song_info` text
);
--> statement-breakpoint
CREATE TABLE `likes` (
	`user_id` text NOT NULL,
	`vote_id` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `ranking` (
	`song_title` text NOT NULL,
	`difficulty` integer NOT NULL,
	`chart_hash` text NOT NULL,
	`account_id` text,
	`score` integer,
	`ab_count` integer,
	`date` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `votes` (
	`id` integer PRIMARY KEY NOT NULL,
	`content_id` integer NOT NULL,
	`user_id` text NOT NULL,
	`name` text,
	`score` integer,
	`comment` text,
	`like` integer,
	`date` text NOT NULL
);
