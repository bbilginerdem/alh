import type { ComponentType } from "react";
import { z } from "zod";

export const contactFormSchema = z.object({
	senderEmail: z
		.email({ error: "Geçerli bir e-posta adresi girin." })
		.max(500, { error: "E-posta adresi 500 karakterden uzun olamaz." }),
	message: z
		.string({ error: "Mesaj alanı boş olamaz." })
		.trim()
		.min(1, { error: "Mesaj alanı boş olamaz." })
		.max(5000, { error: "Mesaj 5000 karakterden uzun olamaz." }),
});

const blogSeoSchema = z.object({
	/** Shorter <title> for search results when the post title is too long. */
	title: z.string().min(1).max(65).optional(),
	metaDescription: z.string().min(1),
	keywords: z.array(z.string().min(1)).min(1),
});

export const serializableBlogPostSchema = z.object({
	id: z.number().int().positive(),
	title: z.string().min(1),
	/** The post's URL part (/blog/<slug>): lowercase ASCII words joined by hyphens. */
	slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
	publishDate: z.iso.datetime(),
	author: z.string().min(1),
	excerpt: z.string().min(1),
	readingTime: z.number().int().positive(),
	tags: z.array(z.string().min(1)).min(1),
	category: z.string().min(1),
	image: z.string().min(1).optional(),
	imageAlt: z.string().min(1).optional(),
	seo: blogSeoSchema,
	lastModified: z.iso.datetime().optional(),
});

const blogPostSchema = serializableBlogPostSchema.extend({
	Content: z.custom<ComponentType>(),
});

export type BlogMetadata = z.infer<typeof blogPostSchema>;
export type SerializableBlogMetadata = z.infer<typeof serializableBlogPostSchema>;
