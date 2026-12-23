import { render } from "@react-email/components";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import ContactFormEmail from "./ContactFormEmail";

const message = "Merhaba <script>alert(1)</script> & iyi günler";
const senderEmail = "dansci@example.com";
const email = createElement(ContactFormEmail, { message, senderEmail });

describe("ContactFormEmail", () => {
	it("renders the message and sender as escaped HTML", async () => {
		const html = await render(email);
		expect(html).toContain("İletişim formundan aşağıdaki mesajı aldınız");
		expect(html).toContain(senderEmail);
		expect(html).toContain("&lt;script&gt;");
		expect(html).not.toContain("<script>");
	});

	it("renders a plain-text version without markup", async () => {
		const text = await render(email, { plainText: true });
		expect(text).toContain(message);
		expect(text).toContain(senderEmail);
	});
});
