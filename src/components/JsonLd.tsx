/**
 * Structured data for search engines, as a JSON-LD script. "<" is written as \u003c so that
 * no text inside the data can close the script tag early.
 */
export function JsonLd({ id, data }: Readonly<{ id: string; data: unknown }>) {
	return (
		<script
			id={id}
			type="application/ld+json"
			dangerouslySetInnerHTML={{
				__html: JSON.stringify(data).replaceAll("<", String.raw`\u003c`),
			}}
		/>
	);
}
