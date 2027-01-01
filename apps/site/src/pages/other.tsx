import { LinkButton } from "@uiuxengine/react";
import { REPOSITORY_URL } from "../config.ts";
import { renderMarkdown } from "../markdown.ts";
import { Prose, Section } from "../parts.tsx";
import { href, type Page, type ProOffer, type SiteData } from "../site.ts";

function markdownPage(data: SiteData, name: string, path: string, files?: string): Page {
  const source = data.content[name];
  if (source === undefined) throw new Error(`${name} is missing.`);
  const { title, description, html, headings } = renderMarkdown(source, path, files);
  return {
    path,
    title,
    description,
    headings,
    ...(path.startsWith("/legal/") ? { outline: headings, kind: "Legal" } : {}),
    body: (
      <article className="page">
        <h1>{title}</h1>
        <Prose html={html} />
      </article>
    ),
  };
}

export function changelogPage(data: SiteData): Page {
  return markdownPage(data, "changelog", "/changelog/", `${REPOSITORY_URL}/blob/main/`);
}

/** `€1,234`, for a whole amount. */
const money = (amount: number, currency: "eur" | "usd") =>
  new Intl.NumberFormat("en", { style: "currency", currency, maximumFractionDigits: 0 }).format(
    amount,
  );

const SIZES = [
  { size: "solo", name: "Solo", who: "For one person." },
  { size: "team", name: "Team", who: "For up to 25 people working for one organization." },
] as const;

/** The two sizes and their prices, which come from the catalogue and never from here (ADR 0059). */
function Prices({ offer, path }: { offer: ProOffer; path: string }) {
  const license = href(path, "/legal/pro-license/#2-what-you-acquire");
  return (
    <Section title="Price" id="price">
      <ul className="cards prices">
        {SIZES.map(({ size, name, who }) => (
          <li key={size} className="card">
            <h3>{name}</h3>
            <p>{who}</p>
            <p className="price">
              <strong>
                {money(offer.prices[size].eur, "eur")} or {money(offer.prices[size].usd, "usd")}
              </strong>{" "}
              a year, before tax
            </p>
            <LinkButton
              className="price-link"
              variant="primary"
              href={href(path, `/account/buy?size=${size}`)}
              label={`Get ${name}`}
            />
          </li>
        ))}
      </ul>
      <p className="price-note">
        Pro is available to businesses and independent professionals for professional use.
      </p>
      <p>
        <a href={license}>
          <strong>Keep what you acquire.</strong>
        </a>{" "}
        Continue using, modifying and shipping acquired versions even after your membership ends.
      </p>
      <p>
        More than 25 people, several companies, or your own contract?{" "}
        <a href="mailto:hello@uiuxengine.com?subject=UI%2FUX%20Engine%20Pro">Contact us</a>.
      </p>
    </Section>
  );
}

/** The product page. Its text is in `content/pro.md`, and the prices follow its introduction. */
export function proPage(data: SiteData): Page {
  const path = "/pro/";
  const { title, description, html, headings } = renderMarkdown(data.content.pro ?? "", path);
  const introduction = html.indexOf("<h2");
  return {
    path,
    title,
    description,
    headings,
    body: (
      <article className="page">
        <h1>{title}</h1>
        <Prose html={html.slice(0, introduction)} />
        {data.offer ? <Prices offer={data.offer} path={path} /> : null}
        <Prose html={html.slice(introduction)} />
      </article>
    ),
  };
}

/** The legal texts, in the hub's order, by their file in `content/legal/`. */
export const LEGAL = [
  { name: "index", path: "/legal/" },
  { name: "notice", path: "/legal/notice/" },
  { name: "privacy", path: "/legal/privacy/" },
  { name: "pro-license", path: "/legal/pro-license/" },
  { name: "terms-of-sale", path: "/legal/terms-of-sale/" },
] as const;

export function legalPages(data: SiteData): Page[] {
  return LEGAL.map(({ name, path }) => markdownPage(data, `legal/${name}`, path));
}

export function notFoundPage(): Page {
  const link = (to: string) => href("/", to);
  return {
    path: "/404.html",
    title: "Page not found",
    description: "There is no page at this address.",
    hidden: true,
    body: (
      <article className="page">
        <h1>Page not found</h1>
        <p>There is no page at this address. It may have moved while the Engine is in preview.</p>
        <ul>
          <li>
            <a href={link("/")}>Home</a>
          </li>
          <li>
            <a href={link("/docs/")}>Docs</a>
          </li>
          <li>
            <a href={link("/components/")}>Components</a>
          </li>
        </ul>
      </article>
    ),
  };
}
