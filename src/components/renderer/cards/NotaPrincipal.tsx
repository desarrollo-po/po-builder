import { useEffect, useRef, useState } from "react";
import type { ArticleBlock, MediaMode } from "../../../types/layout";
import { pickImage } from "../../../lib/wpImage";
import YoutubeIframe from "../YoutubeIframe";
import { titleSizeClass } from "../../../lib/fitTitle";
import { getSectionColor } from "../../../lib/sectionColors";
import { accentBorder, cardClass, titleHover } from "./cardSkin";
import CardMeta from "./CardMeta";

interface Props {
	article: ArticleBlock;
	autoplay?: boolean;
	mediaMode?: MediaMode;
}

const NotaPrincipal = ({ article, autoplay = true, mediaMode }: Props) => {
	const { snapshot } = article;
	const accent = getSectionColor(snapshot.categorySlug ?? snapshot.categoryName);
	const resolvedMode: MediaMode =
		mediaMode ?? (autoplay === false ? "static" : "autoplay");
	const isAutoplay = resolvedMode === "autoplay";
	const youtubeId = resolvedMode === "image" ? null : snapshot.youtubeVideoId;

	const columnRef = useRef<HTMLDivElement>(null);
	const headerRef = useRef<HTMLDivElement>(null);
	const footerRef = useRef<HTMLDivElement>(null);
	const excerptRef = useRef<HTMLDivElement>(null);

	const titleLen = (snapshot.title ?? "").trim().length;
	const descLen = (snapshot.descripcionDestacado ?? "").trim().length;
	const estimatedLines = Math.max(
		2,
		Math.min(10, 9 - Math.ceil(titleLen / 34) - Math.ceil(descLen / 55))
	);
	const [maxLines, setMaxLines] = useState<number>(estimatedLines);

	useEffect(() => {
		const calculateLines = () => {
			const col = columnRef.current;
			const header = headerRef.current;
			const excerpt = excerptRef.current;
			if (!col || !header || !excerpt) return;

			if (window.innerWidth < 768) {
				setMaxLines(6);
				return;
			}

			const colStyles = window.getComputedStyle(col);
			const paddingY =
				parseFloat(colStyles.paddingTop || "0") +
				parseFloat(colStyles.paddingBottom || "0");
			const footerHeight = footerRef.current
				? footerRef.current.offsetHeight + 10
				: 0;
			const gapBuffer = 8;

			const availableHeight =
				col.clientHeight -
				paddingY -
				header.offsetHeight -
				footerHeight -
				gapBuffer;

			const lineHeight =
				parseFloat(window.getComputedStyle(excerpt).lineHeight) || 21;

			const fitLines = Math.floor(availableHeight / lineHeight);
			setMaxLines(Math.max(1, fitLines));
		};

		calculateLines();

		const observer = new ResizeObserver(calculateLines);
		if (columnRef.current) observer.observe(columnRef.current);
		if (headerRef.current) observer.observe(headerRef.current);
		window.addEventListener("resize", calculateLines);

		return () => {
			observer.disconnect();
			window.removeEventListener("resize", calculateLines);
		};
	}, [snapshot.title, snapshot.descripcionDestacado, snapshot.excerpt, snapshot.author]);

	const bodyHtml = snapshot.excerpt || snapshot.descripcion || "";
	// Title size follows its length (the excerpt below already fills the rest
	// of the column via maxLines). Mobile keeps its fixed 22px.
	const titleSize = titleSizeClass(
		snapshot.title,
		[
			[45, "text-[38px] @[960px]:text-[42px]"],
			[75, "text-[34px] @[960px]:text-[38px]"],
			[105, "text-[30px] @[960px]:text-[34px]"],
		],
		"text-[27px] @[960px]:text-[30px]",
		!!(snapshot.descripcionDestacado || bodyHtml),
	);

	return (
		<article
			className={`@container flex flex-row @max-md:flex-col w-full h-auto @[768px]:aspect-[3.35/1] bg-white gap-6 @max-md:gap-0 ${cardClass()}`}
			style={accentBorder(accent)}
		>
			{/* Media izquierda (53%) */}
			<div className="relative w-[53%] @max-md:w-full shrink-0 overflow-hidden bg-black">
				{youtubeId ? (
					<div className="relative aspect-video h-full w-full">
						<YoutubeIframe videoId={youtubeId} autoplay={isAutoplay} title={snapshot.title} />
					</div>
				) : (
					snapshot.imageUrl && (
						<img
							src={pickImage(snapshot, "large", "medium_large")}
							alt={snapshot.title}
							className="w-full h-full object-cover transition-transform duration-300"
						/>
					)
				)}
			</div>

			{/* Contenido derecho inteligente */}
			<div
				ref={columnRef}
				className="flex flex-1 min-w-0 min-h-0 flex-col justify-between py-4 pr-5 @max-md:px-4 @max-md:py-3.5 overflow-hidden"
			>
				<div className="flex flex-col gap-2 min-h-0 overflow-hidden">
					<div ref={headerRef} className="flex flex-col gap-2 shrink-0">
						<CardMeta
							className="text-[12px] @max-md:text-[11px]"
							color={accent}
							date={snapshot.publishedAt}
							label={snapshot.volanta || snapshot.categoryName}
						/>

						<h2 className={`font-agrandir font-['Agrandir',sans-serif] ${titleSize} @max-md:text-[22px] font-extrabold leading-[1.08] text-neutral-900 tracking-tight ${titleHover()}`}>
							{snapshot.title}
						</h2>

						{snapshot.descripcionDestacado && (
							<p className="text-[15px] @max-md:text-[13.5px] italic text-neutral-600 font-medium leading-snug">
								{snapshot.descripcionDestacado}
							</p>
						)}
					</div>

					{bodyHtml && (
						<div
							ref={excerptRef}
							style={{
								display: "-webkit-box",
								WebkitBoxOrient: "vertical",
								WebkitLineClamp: maxLines,
								overflow: "hidden",
							}}
							className="text-[15px] @[960px]:text-[15.5px] @max-md:text-[13.5px] font-normal text-neutral-600 leading-[1.38] [&>p]:m-0"
							dangerouslySetInnerHTML={{ __html: bodyHtml }}
						/>
					)}
				</div>

				{snapshot.author && (
					<div
						ref={footerRef}
						className="pt-2 mt-1.5 shrink-0 flex items-center text-[13px] @max-md:text-xs italic text-neutral-500"
					>
						<span>{snapshot.author}</span>
					</div>
				)}
			</div>
		</article>
	);
};

export default NotaPrincipal;