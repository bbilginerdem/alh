import { CalendarFold } from "lucide-react";
import Link from "next/link";
import { formatDate, formatReadingTime } from "@/lib/blog-utils";
import type { SerializableBlogMetadata } from "@/lib/schemas";
import { blogTagPath } from "@/lib/site";

interface BlogWrapperProps {
	metadata: SerializableBlogMetadata;
	children: React.ReactNode;
}

export function BlogWrapper({ metadata, children }: Readonly<BlogWrapperProps>) {
	return (
		<article className="mx-auto max-w-4xl px-4 py-8">
			<header className="mb-8">
				{/* The same trail the page's BreadcrumbList structured data describes. */}
				<nav aria-label="Sayfa yolu" className="mb-6 text-sm text-zinc-400">
					<ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
						<li>
							<Link href="/" className="transition-colors hover:text-orange-300">
								Ana Sayfa
							</Link>
						</li>
						<li aria-hidden="true">/</li>
						<li>
							<Link href="/blog" className="transition-colors hover:text-orange-300">
								Blog
							</Link>
						</li>
						<li aria-hidden="true">/</li>
						<li aria-current="page" className="max-w-full truncate text-zinc-300">
							{metadata.title}
						</li>
					</ol>
				</nav>

				<div className="mb-4">
					<span className="inline-block rounded-full bg-orange-500/20 px-3 py-1 text-sm font-medium text-orange-300">
						{metadata.category}
					</span>
				</div>

				<h1 className="mb-6 text-4xl leading-tight font-bold text-zinc-100">{metadata.title}</h1>

				<p className="mb-8 text-lg leading-relaxed text-zinc-300">{metadata.excerpt}</p>

				<div className="flex flex-wrap items-center gap-6 text-sm text-zinc-400">
					<div className="flex items-center gap-3">
						<div>
							<p className="font-medium text-zinc-200">{metadata.author}</p>
						</div>
					</div>

					<div className="h-4 w-px bg-zinc-600" />

					<div className="flex items-center gap-3">
						<CalendarFold size={20} />
						<time dateTime={metadata.publishDate}>{formatDate(metadata.publishDate)}</time>
					</div>

					<div className="flex items-center gap-2">
						<span>{formatReadingTime(metadata.readingTime)}</span>
					</div>
				</div>

				{metadata.tags.length > 0 && (
					<div className="mt-6 flex flex-wrap gap-2">
						{metadata.tags.map((tag) => (
							<Link
								key={tag}
								href={blogTagPath(tag)}
								className="rounded-md bg-zinc-800/50 px-2 py-1 text-xs text-zinc-300 transition-colors hover:bg-zinc-700/50 hover:text-orange-300"
							>
								#{tag}
							</Link>
						))}
					</div>
				)}

				<div className="mx-auto mt-12 h-1 w-24 bg-orange-300" />
			</header>

			<div className="max-w-none text-zinc-100">{children}</div>

			<p className="mt-12 border-t border-white/10 pt-6 text-sm text-zinc-400">
				Yazıdaki tarihi fotoğrafların ve alıntılanan eserlerin hakları sahiplerine aittir; bu
				sayfada ticari olmayan, bilgilendirme amacıyla yer verilmiştir. Hak sahibiyseniz ve bir
				görselin kaldırılmasını ya da kaynağının belirtilmesini istiyorsanız{" "}
				<Link href="/iletisim" className="text-orange-300 underline hover:text-orange-200">
					bize yazın
				</Link>
				; en kısa sürede düzeltiriz.
			</p>
		</article>
	);
}
