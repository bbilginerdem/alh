import BigJoeTurner from "@/components/blog/posts/BigJoeTurner";
import CountBasie from "@/components/blog/posts/CountBasie";
import DukeEllingtonBlantonWebster from "@/components/blog/posts/DukeEllingtonBlantonWebster";
import DukeEllington from "@/components/blog/posts/DukeEllingtonsLife";
import EarlHines from "@/components/blog/posts/EarlHines";
import EllaFitzgerald from "@/components/blog/posts/EllaFitzgerald";
import FrankieManning from "@/components/blog/posts/FrankieManning";
import LindyHopHistory from "@/components/blog/posts/LindyHopHistory";
import NormaMiller from "@/components/blog/posts/NormaMiller";
import SammyDavisJr from "@/components/blog/posts/SammyDavisJr";
import TommyDorsey from "@/components/blog/posts/TommyDorsey";
import type { DanceEvent } from "@/lib/events";
import type { BlogMetadata } from "@/lib/schemas";

export const posts: BlogMetadata[] = [
	{
		id: 1,
		title: "Frankie Manning: Lindy Hop'un Efsanevi Öncüsü",
		slug: "frankie-manning-lindy-hop",
		publishDate: "2025-01-15T10:00:00Z",
		author: "Behzat Bilgin Erdem",
		excerpt:
			"Dans tarihinin en etkileyici figürlerinden Frankie Manning'in hikayesi ve Lindy Hop'a kattığı devrimci aerial hareketleri keşfedin.",
		readingTime: 2,
		tags: ["Lindy Hop", "Swing Dansı", "Dans Tarihi"],
		category: "Dans Tarihi",
		image: "/images/blogs/1.webp",
		imageAlt: "Frankie Manning Lindy Hop yaparken tarihi fotoğraf",
		seo: {
			metaDescription:
				"Frankie Manning'in Lindy Hop'a kattığı aerial hareketler ve dans tarihindeki etkisi. Savoy Ballroom'dan Hollywood'a uzanan efsanevi hikaye.",
			keywords: [
				"Frankie Manning",
				"Lindy Hop",
				"swing dansı",
				"aerial hareketler",
				"Savoy Ballroom",
				"dans tarihi",
				"Whitey's Lindy Hoppers",
			],
			canonicalUrl: "https://www.ankaralindyhop.org/blog/frankie-manning-lindy-hop",
		},
		lastModified: "2025-02-10T14:30:00Z",
		Content: FrankieManning,
	},
	{
		id: 2,
		title: "Norma Miller: Lindy Hop'un Kraliçesi",
		slug: "norma-miller-lindy-hop",
		publishDate: "2025-01-20T09:00:00Z",
		author: "Behzat Bilgin Erdem",
		excerpt:
			"Lindy Hop'un kraliçesi Norma Miller'ın cesur kişiliği ve dans dünyasına kattığı yenilikçi yaklaşımı keşfedin.",
		readingTime: 3,
		tags: ["Lindy Hop", "Kadın Dansçılar", "Harlem"],
		category: "Dans Tarihi",
		image: "/images/blogs/2.webp",
		imageAlt: "Norma Miller dans ederken tarihi fotoğraf",
		seo: {
			metaDescription:
				"Norma Miller'ın Lindy Hop tarihindeki yeri ve kadın dansçıların swing dönemindeki rolü. Kraliçe'nin efsanevi hikayesi.",
			keywords: [
				"Norma Miller",
				"Lindy Hop kraliçesi",
				"kadın dansçılar",
				"swing dönemi",
				"Harlem",
				"dans tarihi",
			],
			canonicalUrl: "https://www.ankaralindyhop.org/blog/norma-miller-lindy-hop",
		},
		Content: NormaMiller,
	},
	{
		id: 3,
		title: "Lindy Hop: Swing'in Efsanevi Dansının Tarihi",
		slug: "lindy-hop-tarihi",
		publishDate: "2025-01-25T11:00:00Z",
		author: "Behzat Bilgin Erdem",
		excerpt:
			"Harlem'in sokaklarından dünyaya yayılan Lindy Hop'un büyüleyici tarihini ve kültürel etkisini keşfedin.",
		readingTime: 2,
		tags: ["Lindy Hop", "Swing Tarihi", "Harlem", "Caz Müziği", "Dans Kültürü"],
		category: "Dans Tarihi",
		image: "/images/blogs/3.webp",
		imageAlt: "Lindy Hop dansçıları tarihi fotoğraf",
		seo: {
			metaDescription:
				"Lindy Hop'un Harlem'den dünyaya yayılış hikayesi. Swing dansının kökenleri ve kültürel etkisi hakkında kapsamlı rehber.",
			keywords: [
				"Lindy Hop tarihi",
				"swing dansı",
				"Harlem",
				"caz müziği",
				"dans kültürü",
				"swing dönemi",
			],
			canonicalUrl: "https://www.ankaralindyhop.org/blog/lindy-hop-tarihi",
		},
		Content: LindyHopHistory,
	},
	{
		id: 4,
		title: "Duke Ellington: Cazın Efsanevi Bestecisi ve Lideri",
		slug: "duke-ellington",
		publishDate: "2025-02-01T10:30:00Z",
		author: "Neval D.",
		excerpt:
			"Duke Ellington'ın caz müziğine kattığı eşsiz katkılar ve swing dansına etkisini keşfedin.",
		readingTime: 3,
		tags: ["Duke Ellington", "Caz Müziği", "Orkestra", "Besteci"],
		category: "Müzik",
		image: "/images/blogs/4.webp",
		imageAlt: "Duke Ellington piyano başında",
		seo: {
			metaDescription:
				"Duke Ellington'ın caz müziğindeki yeri ve swing dansına etkisi. Efsanevi bestecinin hayatı ve eserleri.",
			keywords: [
				"Duke Ellington",
				"caz müziği",
				"swing music",
				"orkestra lideri",
				"besteci",
				"piyano",
			],
			canonicalUrl: "https://www.ankaralindyhop.org/blog/duke-ellington",
		},
		Content: DukeEllington,
	},
	{
		id: 5,
		title: "Earl Hines: Cazın Yenilikçi Piyano Devi",
		slug: "earl-hines",
		publishDate: "2025-02-05T09:15:00Z",
		author: "Ayça Şirin",
		excerpt:
			"Earl Hines'ın piyano tekniğindeki devrimci yaklaşımı ve swing müziğine kattığı yenilikler.",
		readingTime: 1,
		tags: ["Earl Hines", "Piyano", "Caz Müziği", "Swing", "Müzik Tekniği"],
		category: "Müzik",
		image: "/images/blogs/5.webp",
		imageAlt: "Earl Hines piyano çalarken",
		seo: {
			metaDescription:
				"Earl Hines'ın piyano tekniğindeki yenilikler ve caz müziğine etkisi. Swing döneminin önemli piyanistlerinden biri.",
			keywords: ["Earl Hines", "caz piyanisti", "swing müziği", "piyano tekniği", "müzik yeniliği"],
			canonicalUrl: "https://www.ankaralindyhop.org/blog/earl-hines",
		},
		Content: EarlHines,
	},
	{
		id: 6,
		title: "Tommy Dorsey: Swing Döneminin Trombon Devi",
		slug: "tommy-dorsey",
		publishDate: "2025-02-10T08:45:00Z",
		author: "Behzat Bilgin Erdem",
		excerpt:
			"Tommy Dorsey'nin trombon ustalığı ve swing orkestrasının dans müziğine kattığı büyüleyici melodiler.",
		readingTime: 2,
		tags: ["Trombon", "Swing Orkestra", "Big Band", "Dans Müziği"],
		category: "Müzik",
		image: "/images/blogs/6.webp",
		imageAlt: "Tommy Dorsey trombon çalarken",
		seo: {
			metaDescription:
				"Tommy Dorsey'nin swing dönemindeki rolü ve trombon ustalığı. Big band müziğinin dans kültürüne etkisi.",
			keywords: ["trombon", "swing orkestra", "big band", "dans müziği", "swing dönemi"],
			canonicalUrl: "https://www.ankaralindyhop.org/blog/tommy-dorsey",
		},
		Content: TommyDorsey,
	},
	{
		id: 7,
		title: "Count Basie: Swing Kralı ve Caza Damga Vuran Müzikal Dev",
		slug: "count-basie",
		publishDate: "2025-11-21T08:30:00Z",
		author: "Neval D.",
		excerpt:
			"Count Basie'nin müzikal liderliği, orkestrasının özgün tarzı ve swing dansı kültürüne etkisi.",
		readingTime: 3,
		tags: ["Swing Orkestrası", "Big Band", "Caz Efsanesi", "Caz Orkestrası"],
		category: "Müzik",
		image: "/images/blogs/7.webp",
		imageAlt: "Count Basie Orkestrası Performansı",
		seo: {
			metaDescription:
				"Count Basie'nin müzik kariyeri, orkestrasının özgün tarzı ve swing döneminin gelişimindeki rolü. Swing dansı için unutulmaz melodiler.",
			keywords: ["swing müzik", "Big Band", "caz efsanesi", "swing dansı", "lindy hop müzik"],
			canonicalUrl: "https://www.ankaralindyhop.org/blog/count-basie",
		},
		Content: CountBasie,
	},
	{
		id: 8,
		title: "Ella Fitzgerald: Cazın First Lady'si ve Sihirli Sesi",
		slug: "ella-fitzgerald",
		publishDate: "2025-11-22T08:30:00Z",
		author: "Behzat Bilgin Erdem",
		excerpt:
			"Ella Fitzgerald'ın zorlu çocukluğu, Apollo Tiyatrosu'ndaki kaderi, scat ustalığı ve efsanevi kariyeri.",
		readingTime: 4,
		tags: ["Caz Efsanesi", "Scat Şarkı Söyleme", "Harlem", "Solist"],
		category: "Müzik",
		image: "/images/blogs/8.webp",
		imageAlt: "Ella Fitzgerald sahne performansı",
		seo: {
			metaDescription:
				"Ella Fitzgerald'ın zorlu çocukluğu, Apollo Tiyatrosu'ndaki dönüm noktası, scat şarkı söylemedeki ustalığı ve caz tarihine kazandırdığı efsanevi eserler.",
			keywords: [
				"Ella Fitzgerald",
				"caz efsanesi",
				"First Lady of Song",
				"scat şarkı söyleme",
				"Chick Webb",
				"Dizzy Gillespie",
				"bebop",
				"jazz tarihi",
			],
			canonicalUrl: "https://www.ankaralindyhop.org/blog/ella-fitzgerald",
		},
		Content: EllaFitzgerald,
	},
	{
		id: 9,
		title: "Big Joe Turner",
		slug: "big-joe-turner",
		publishDate: "2025-12-06T12:20:00Z",
		author: "Yurtsever Beldek",
		excerpt:
			"Sosyal danslarda herkesi piste çıkaran, güçlü sesiyle, eğlenceli ve enerjik ritimleriyle, Blues'un kükreyen sesi, Rock'n Roll’un efsanesi, Big Joe Turner:",
		readingTime: 5,
		tags: ["Kansas City Blues", "Boogie-Woogie", "Rock'n Roll", "Jump Blues"],
		category: "Müzik",
		image: "/images/blogs/9.webp",
		imageAlt: "Big Joe Turner sahne performansı sırasında şarkı söylerken",
		seo: {
			title: "Big Joe Turner: Kansas City Blues'unun Gür Sesi",
			metaDescription:
				"Big Joe Turner'ın Kansas City blues'undan dünyaya yayılan gür sesi, boogie-woogie ile şekillenen efsanevi kariyeri ve rock'n roll'un temellerini atan ikonik şarkıları.",
			keywords: [
				"Big Joe Turner",
				"boogie-woogie",
				"Kansas City blues",
				"Jump Blues",
				"Shake Rattle and Roll",
				"Pete Johnson",
				"rock'n roll tarihi",
				"blues şarkıcısı",
			],
			canonicalUrl: "https://www.ankaralindyhop.org/blog/big-joe-turner",
		},
		Content: BigJoeTurner,
	},
	{
		id: 10,
		title:
			"Duke Ellington ile swing çağına yolculuk: Blanton/Webster Döneminin Dans ve Caz Üzerine Etkisi",
		slug: "duke-ellington-never-no-lament",
		publishDate: "2025-12-14T11:18:00Z",
		author: "Salih Ürek",
		excerpt:
			"Duke Ellington'un 1940-42 yılları arasında RCA Victor ile yaptığı efsanevi albümü, Blanton-Webster dönemi ve Swing döneminin doruk noktası hakkında detaylı analiz.",
		readingTime: 8,
		tags: ["Jazz Standard", "Swing Dönemi", "Big Band", "Caz Efsanesi", "Besteci"],
		category: "Müzik",
		image: "/images/blogs/10.webp",
		imageAlt: "Duke Ellington - Never No Lament: The Blanton/Webster Band albüm kapağı",
		seo: {
			title: "Duke Ellington ve Blanton/Webster Dönemi: Swing'in Zirvesi",
			metaDescription:
				"Duke Ellington'un 1940-42 yılları arasında RCA Victor ile yaptığı efsanevi albümü, Blanton-Webster dönemi ve Swing döneminin doruk noktası hakkında detaylı analiz.",
			keywords: [
				"Duke Ellington",
				"Never No Lament",
				"Blanton/Webster Band",
				"Jazz Standard",
				"Swing Dönemi",
				"Jimmy Blanton",
				"Ben Webster",
				"Billy Strayhorn",
				"Caz Tarihi",
				"Lindy Hop Müzik",
			],
			canonicalUrl: "https://www.ankaralindyhop.org/blog/duke-ellington-never-no-lament",
		},
		Content: DukeEllingtonBlantonWebster,
	},
	{
		id: 11,
		title: "Sammy Davis Jr.: Sınırları Aşan Çok Yönlü Bir İkon",
		slug: "sammy-davis-jr",
		publishDate: "2026-02-16T10:00:00Z",
		author: "Behzat Bilgin Erdem",
		excerpt:
			"Harlem'den Rat Pack'e uzanan efsanevi bir kariyer: Sammy Davis Jr.'ın toplumsal bariyerleri yıkan yeteneği, cesur yaşamı ve caz dünyasındaki unutulmaz mirası.",
		readingTime: 5,
		tags: ["Rat Pack", "Swing", "Jazz", "Irkçılıkla Mücadele"],
		category: "Müzik",
		image: "/images/blogs/11-4.webp",
		imageAlt: "Sammy Davis Jr. sahnede şarkı söyleyip dans ederken",
		seo: {
			metaDescription:
				"Sammy Davis Jr.'ın Harlem'den Rat Pack'e uzanan hayatı, ırkçılıkla mücadelesi ve 'The Entertainer' olarak bıraktığı miras hakkında detaylı bir analiz.",
			keywords: [
				"Sammy Davis Jr.",
				"Rat Pack",
				"Frank Sinatra",
				"Will Mastin Trio",
				"Caz Tarihi",
				"Lindy Hop",
				"Müzik Tarihi",
			],
			canonicalUrl: "https://www.ankaralindyhop.org/blog/sammy-davis-jr",
		},
		Content: SammyDavisJr,
	},
];

export const events: DanceEvent[] = [
	{
		id: "event-12",
		title: "Halloween 2026",
		date: "2026-12-25T20:00:00",
		location: "Raymar Otel",
		description: "2027 karşılayacağımız bu partiye herkesi bekleriz.",
		imageUrl: "/images/events/yilbasi-2026.jpeg",
		linkUrl: "https://www.instagram.com/reel/DgqAGrYMlam/",
	},
	{
		id: "event-11",
		title: "Halloween 2026",
		date: "2026-11-06T20:00:00",
		location: "Rasa Brasserie Cafe & Restaurant",
		description:
			"Siz şimdiden dolapları karıştırmaya ve kostümleri planlamaya başlayın, görüşmek üzeree!👻",
		imageUrl: "/images/events/halloween-2026.webp",
		linkUrl: "https://www.instagram.com/reel/DerRXa6sWbh/",
	},
	{
		id: "event-10",
		title: "Rengarenk 2026",
		date: "2026-06-12T20:00:00",
		location: "Rasa Brasserie Cafe & Restaurant",
		description:
			"Swing müziğin en güzel örneklerini djlerimizden dinleyeceğimiz, dans edip eğleneceğimiz rengarenk bir gece sizi bekliyor! 🎶💃",
		imageUrl: "/images/events/rengarenk-2026.webp",
	},
	{
		id: "event-9",
		title: "Maskeli Balo 2026",
		date: "2026-03-27T20:00:00",
		location: "Rasa Brasserie Cafe & Restaurant",
		description:
			"Swing müziğin en güzel örneklerini plaklardan dinleyeceğimiz, dans edip eğleneceğimiz bir gece sizi bekliyor! 🎶💃",
		imageUrl: "/images/events/maskeli-balo-2026.webp",
		linkUrl: "https://www.instagram.com/p/DVrGXsJDOye/",
	},
	{
		id: "event-8",
		title: "Cadılar Bayramı 2025",
		date: "2025-11-01T20:00:00",
		location: "Rasa Brasserie Cafe & Restaurant",
		description:
			"Cadılar Bayramı partimize davetlisiniz!🎃👻 1 Kasım Cumartesi günü @dukesswingband eşliğinde unutulmaz bir gece için kostümlerinizi hazırlayın🙌",
		imageUrl: "/images/events/halloween-2025.webp",
		linkUrl: "https://www.instagram.com/p/DPwUKtBDC4f/",
	},
	{
		id: "event-7",
		title: "Vişnelik Yaz Partisi",
		date: "2025-08-15T20:00:00",
		location: "ODTÜ Vişnelik Tesisleri",
		description:
			"Yazın en serin etkinliğine davetlisiniz! 💦☀️ 15 Ağustos Cuma akşamı ODTÜ Vişnelik Tesisleri'nde havuz kenarında, ay ışığı altında Lindy Hop dansıyla coşuyoruz 💫 Müzikler DJ Alligator & DJ Bilgin'den, dans pistimiz ise yıldızların altında!",
		imageUrl: "/images/events/visnelik-2024.webp",
		linkUrl: "https://www.instagram.com/p/DNNaHHDoyzf/",
	},
	{
		id: "event-6",
		title: "Lindy Hop Partisi",
		date: "2025-08-03T20:30:00",
		location: "Tunus Cad. No:50, Rabarba Teras",
		description:
			"Yazın ışıltısını dansla kutluyoruz!✨💃 3 Ağustos Pazar akşamı, Rabarba Teras'ta yıldızların altında buluşuyoruz.",
		imageUrl: "/images/events/rabarba-2025.webp",
		linkUrl: "https://www.instagram.com/p/DMsBYmtIP_S/",
	},
	{
		id: "event-3",
		title: "Sarı Tema & DJ Battle",
		date: "2024-06-07T20:00:00",
		location: "Rasa Brasserie Cafe & Restaurant",
		description:
			"Sevgili ALH ailesi, 7 Haziran Cuma günü Dj Battle ve SARI temalı partimiz ile karşınızdayız 💛🥳 🎶",
		imageUrl: "/images/events/sari-2024.webp",
		linkUrl: "https://www.instagram.com/p/C-GIviwIlMv/",
	},
	{
		id: "event-2",
		title: "Cadılar Bayramı 2023",
		date: "2023-11-03T20:00:00",
		location: "Rasa Brasserie Cafe & Restaurant",
		description:
			"Ve Halloween Party zamanı🥳🥳 @dukesswingband eşliğinde harika bir partiye davetlisiniz😍 3 Kasım Cuma günü her zaman olduğu gibi yine @rasacaferestaurant ‘ta görüşmek üzere, kostümlerinizi hazırlamayı unutmayın🙌",
		imageUrl: "/images/events/halloween-2023.webp",
		linkUrl: "https://www.instagram.com/p/Cy0K3jpIRMK/",
	},
	{
		id: "event-1",
		title: "Sonbahar Partisi",
		date: "2023-09-16T20:00:00",
		location: "Rasa Brasserie Cafe & Restaurant",
		description: "Yazla vedalaşıp sezonu canlı müzikli parti ile açıyoruz!!! 🥳🥳",
		imageUrl: "/images/events/sonbahar-2023.webp",
	},
];
