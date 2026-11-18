// IndexNow – a Bing, Yandex, Seznam, Naver stb. azonnali értesítése, ha egy oldal tartalma változik.
// A kulcs nem titkos: a /public/<kulcs>.txt fájlban nyilvánosan is elérhető, ezzel igazoljuk a domain tulajdonjogát.
// Kulcsváltáskor a public mappában lévő fájlt is át kell nevezni és a tartalmát frissíteni.
export const INDEXNOW_KEY = "da9038fcc3b2523e427579da37f1167d";

const ENDPOINT = "https://api.indexnow.org/IndexNow";

// Ugyanazt az URL-t rövid időn belül ne küldjük újra (egy admin mentés-sorozat ne generáljon tucatnyi pinget).
const THROTTLE_MS = 10 * 60 * 1000;
const lastSubmitted = new Map<string, number>();

function siteBase() {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "https://milankucko.hu").replace(/\/$/, "");
}

export type IndexNowResult = { ok: boolean; sent: string[]; reason?: string };

/**
 * Elküldi a megadott útvonalakat (pl. "/", "/galeria") vagy teljes URL-eket az IndexNow-nak.
 * Csak éles (Vercel production) környezetben fut, hiba esetén csak naplóz – soha nem dob.
 */
export async function submitToIndexNow(paths: string[]): Promise<IndexNowResult> {
  if (process.env.VERCEL_ENV !== "production") {
    return { ok: false, sent: [], reason: "Nem éles környezet – kihagyva" };
  }

  const base = siteBase();
  const now = Date.now();
  const urls = [...new Set(paths)]
    .map((p) => (p.startsWith("http") ? p : `${base}${p === "/" ? "" : p}`))
    .filter((url) => now - (lastSubmitted.get(url) ?? 0) > THROTTLE_MS);

  if (urls.length === 0) return { ok: true, sent: [], reason: "Nemrég már beküldve" };

  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({
        host: new URL(base).host,
        key: INDEXNOW_KEY,
        keyLocation: `${base}/${INDEXNOW_KEY}.txt`,
        urlList: urls,
      }),
      signal: AbortSignal.timeout(10_000),
    });

    // 200 = elfogadva, 202 = elfogadva, a kulcs ellenőrzése folyamatban
    if (res.ok) {
      urls.forEach((url) => lastSubmitted.set(url, now));
      return { ok: true, sent: urls };
    }

    const reason = `${res.status} ${res.statusText}: ${await res.text().catch(() => "")}`;
    console.error(`[IndexNow] ${reason}`);
    return { ok: false, sent: [], reason };
  } catch (error) {
    const reason = (error as Error)?.message ?? "ismeretlen hiba";
    console.error("[IndexNow] beküldési hiba:", reason);
    return { ok: false, sent: [], reason };
  }
}
