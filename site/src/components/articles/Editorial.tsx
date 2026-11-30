import Link from "next/link";
import type { Article } from "@/content/repository";
import { formatDate } from "@/lib/format";
import { ArticleCover } from "./ArticleCover";
import s from "./Editorial.module.css";

/** The lead story: the cover whole (16:10) beside the headline, like a magazine's feature page. */
export function ArticleFeature({ article }: { article: Article }) {
  return (
    <Link href={`/articles/${article.slug}`} className={s.feature}>
      <span className={s.featureCover}>
        <ArticleCover article={article} sizes="(max-width: 900px) 100vw, 720px" priority />
      </span>
      <span className={s.featureText}>
        <span className={s.meta}>
          <b>{article.category.label}</b>
          <span className={s.dot} aria-hidden="true" />
          <span>Featured story</span>
        </span>
        <span className={s.featureTitle}>{article.title}</span>
        <span className={s.featureExcerpt}>{article.excerpt}</span>
        <span className={s.byline}>
          <span>{article.author.name}</span>
          <time dateTime={article.publishedAt}>{formatDate(article.publishedAt)}</time>
          <span>{article.readingMinutes} min read</span>
        </span>
        <span className={s.read}>
          Read the story
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
            <path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </span>
    </Link>
  );
}

/** One story in the index: number (CSS counter), date and topic, headline and summary, a small whole cover. */
export function ArticleRow({ article }: { article: Article }) {
  return (
    <Link href={`/articles/${article.slug}`} className={s.row}>
      <span className={s.rowNo} aria-hidden="true" />
      <span className={s.rowText}>
        <span className={s.meta}>
          <b>{article.category.label}</b>
          <span className={s.dot} aria-hidden="true" />
          <time dateTime={article.publishedAt}>{formatDate(article.publishedAt)}</time>
          <span className={s.dot} aria-hidden="true" />
          <span>{article.readingMinutes} min</span>
        </span>
        <span className={s.rowTitle}>{article.title}</span>
        <span className={s.rowExcerpt}>{article.excerpt}</span>
      </span>
      <span className={s.rowCover}>
        <ArticleCover article={article} sizes="(max-width: 700px) 92vw, 280px" />
      </span>
    </Link>
  );
}
