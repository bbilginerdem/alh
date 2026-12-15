"use server";

import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { headers } from "next/headers";
import React from "react";
import { Resend } from "resend";
import { createUpstashStore } from "@/lib/dj/store";
import { env } from "@/lib/env.mts";
import { clientIp, networkHash } from "@/lib/network-hash";
import { contactFormSchema } from "@/lib/schemas";
import { getErrorMessage } from "@/lib/utils";

import ContactFormEmail from "./ContactFormEmail";

const resend = new Resend(env.RESEND_API_KEY);
let contactRatelimit: Ratelimit | null = null;

function getContactRatelimit() {
	contactRatelimit ??= new Ratelimit({
		redis: new Redis({
			url: env.UPSTASH_REDIS_REST_URL,
			token: env.UPSTASH_REDIS_REST_TOKEN,
		}),
		limiter: Ratelimit.slidingWindow(3, "10 m"),
		// No analytics: it would keep a record of every identifier in Redis.
		prefix: "alh:contact",
	});

	return contactRatelimit;
}

export const sendEmail = async (formData: FormData) => {
	const parsedContactForm = contactFormSchema.safeParse({
		senderEmail: formData.get("senderEmail"),
		message: formData.get("message"),
	});

	if (!parsedContactForm.success) {
		return {
			error: parsedContactForm.error.issues[0]?.message ?? "Form verisi geçersiz.",
		};
	}

	const { senderEmail, message } = parsedContactForm.data;

	try {
		const requestHeaders = await headers();
		// The address itself never reaches Redis: only an anonymous key that changes every day.
		const network = await networkHash({
			store: createUpstashStore(env.UPSTASH_REDIS_REST_URL, env.UPSTASH_REDIS_REST_TOKEN),
			// Any server secret Upstash doesn't hold; changing it only restarts the limits.
			secret: env.RESEND_API_KEY,
			purpose: "contact",
			ip: clientIp(requestHeaders),
		});
		const { success } = await getContactRatelimit().limit(`contact:${network}`);

		if (!success) {
			return {
				error: "Çok fazla istek gönderdiniz. Lütfen 10 dakika sonra tekrar deneyin.",
			};
		}
	} catch {
		return {
			error: "E-posta şu anda gönderilemiyor. Lütfen daha sonra tekrar deneyin.",
		};
	}

	let data: object;
	try {
		data = await resend.emails.send({
			from: "Ankara Lindy Hop <iletisim@ankaralindyhop.org>",
			to: "ankaralindyhop2018@gmail.com",
			subject: "Web İletişim Formu",
			replyTo: senderEmail,
			react: React.createElement(ContactFormEmail, {
				message,
				senderEmail,
			}),
		});
	} catch (error: unknown) {
		return {
			error: getErrorMessage(error),
		};
	}

	return {
		data,
	};
};
