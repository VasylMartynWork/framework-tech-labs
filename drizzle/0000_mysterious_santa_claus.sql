CREATE TABLE `books` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`title` varchar(255) NOT NULL,
	`author` varchar(255) NOT NULL,
	`year` int NOT NULL,
	`genre_id` int,
	`image` varchar(255),
	CONSTRAINT `books_id` PRIMARY KEY(`id`)
);
