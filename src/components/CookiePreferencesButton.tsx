"use client";

import { useCookieConsent } from "@/components/CookieConsentProvider";

/** Reopens the consent panel so a saved choice can be changed (KVKK/ePrivacy right to withdraw). */
const CookiePreferencesButton = () => {
	const { openPreferences } = useCookieConsent();
	return (
		<button
			type="button"
			onClick={openPreferences}
			className="cursor-pointer py-2.5 transition-colors duration-300 hover:text-zinc-100 hover:underline md:py-0"
		>
			Çerez Tercihleri
		</button>
	);
};

export default CookiePreferencesButton;
