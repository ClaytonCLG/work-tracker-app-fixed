ALTER TABLE `user_settings` ADD `defaultDayValue` decimal(10,2) DEFAULT '100';--> statement-breakpoint
ALTER TABLE `user_settings` ADD `presetValues` text DEFAULT '[60,100,120,150,200]';--> statement-breakpoint
ALTER TABLE `user_settings` ADD `bossName` text;--> statement-breakpoint
ALTER TABLE `user_settings` ADD `bossEmail` varchar(320);--> statement-breakpoint
ALTER TABLE `user_settings` ADD `profilePhoto` text;--> statement-breakpoint
ALTER TABLE `users` ADD `profilePhoto` text;
