import Link from "next/link";
import { navigation } from "@/config/navigation";
import { getArticles, getUpdates, getAlbums } from "@/content/repository";
import { formatDate } from "@/lib/format";
import s from "./Explore.module.css";

export async function Explore() {
  const [articles, updates, albums] = await Promise.all([getArticles(), getUpdates(), getAlbums()]);
  const lead = articles.find(a => a.featured) ?? articles[0];
  const live = (href:string) => navigation.some(x => x.href === href && x.status === "live");
  const routes = [
    { href:"/players", label:"Players", type:"Competition", text:"Meet the athletes, discover results and explore every level of the game." },
    { href:"/officials", label:"Officials", type:"The sport", text:"Meet the people behind the game in India and Maharashtra." },
    { href:"/gallery", label:"Gallery", type:"In pictures", text:"Explore the photographs and moments that define our community." },
    { href:"/social-media", label:"Social media", type:"Connect", text:"Find the people, associations and channels of mini golf." },
    { href:"/contact", label:"Contact", type:"Get involved", text:"Reach the association or get your player profile listed." },
  ].filter(x => live(x.href));
  return (
    <section className={s.section} aria-labelledby="explore-title">
      <div className="container">
        <div className={s.clubhouse}>
          <header className={s.header}>
            <span className="kicker">Super Legends · Maharashtra</span>
            <h2 id="explore-title">The game.<br/><em>The community.</em></h2>
            <p>Discover the stories, people, achievements and moments that make up the world of mini golf.</p>
          </header>
          <div className={s.chips}>
            {live("/players") && <Link href="/players">Meet the players</Link>}
            <Link href="/updates">Latest updates</Link>
          </div>
        </div>
        <div className={s.news}>
          <div className={s.feature}>
            <div className={s.label}><span/> Featured story</div>
            {lead ? <Link href={`/articles/${lead.slug}`} className={s.story}>
              {lead.cover && <img src={lead.cover.src} alt={lead.cover.alt} loading="lazy"/>}
              <div className={s.storyText}><span className={s.tag}>{lead.category.label}</span><h3>{lead.title}</h3><p>{lead.excerpt}</p><span className={s.action}>Read the story</span></div>
            </Link> : <Link href="/articles" className={s.story}><div className={s.storyText}><h3>Inside mini golf</h3><p>Explore stories from the association.</p><span className={s.action}>Browse articles</span></div></Link>}
            <Link className={s.more} href="/articles">All articles <span aria-hidden="true">↗</span></Link>
          </div>
          <div className={s.desk}>
            <div className={s.label}><span/> Latest updates</div>
            {updates.slice(0,3).map(u=><Link className={s.update} key={u.slug} href={`/updates/${u.slug}`}><div><time dateTime={u.publishedAt}>{formatDate(u.publishedAt)}</time><h3>{u.title}</h3></div><span aria-hidden="true">↗</span></Link>)}
            {!updates.length && <p className={s.empty}>New announcements will appear here.</p>}
            <Link className={s.more} href="/updates">News & announcements <span aria-hidden="true">↗</span></Link>
          </div>
        </div>
        <div className={s.hubHead}><h2>Find your place<span>.</span></h2><p>Explore the association.</p></div>
        <div className={s.grid}>
          {routes.map(item=>(
            <Link className={s.card} key={item.href} href={item.href} data-route={item.href.slice(1)}>
              {item.href === "/gallery" && albums[0]?.photos[0] && <img className={s.cardImage} src={albums[0].photos[0].src} alt="" loading="lazy"/>}
              <div className={s.copy}><span className={s.tag}>{item.type}</span><h3>{item.label}</h3><p>{item.text}</p></div>
              <span className={s.arrow} aria-hidden="true">↗</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
