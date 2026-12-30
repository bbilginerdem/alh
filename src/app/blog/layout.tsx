import CustomBlackLayout from "@/components/ui/CustomBlackLayout";

// No metadata here on purpose: the list page and every post set their own, and a title in
// this layout would only ever show up doubled ("Blog | Ankara Lindy Hop | Ankara Lindy Hop").
export default function BlogLayout({
	children,
}: Readonly<{
	children: React.ReactNode;
}>) {
	return <CustomBlackLayout>{children}</CustomBlackLayout>;
}
