import type { CatalogSku, SyncDiffItem } from "../sync-engine.js";

export interface HepsiburadaCredentials {
  merchantId: string;
  username: string;
  password: string;
}

export async function pushHepsiburadaInventory(params: {
  creds: HepsiburadaCredentials;
  items: SyncDiffItem[];
  fetcher?: typeof fetch;
  maxRetries?: number;
}): Promise<{ ok: boolean; status: number; attempts: number }> {
  const { creds, items, fetcher = fetch, maxRetries = 2 } = params;
  const endpoint = `https://listing-external.hepsiburada.com/listings/merchantid/${encodeURIComponent(creds.merchantId)}/inventory-uploads`;
  const auth = "Basic " + Buffer.from(`${creds.username}:${creds.password}`, "utf8").toString("base64");
  const payload = JSON.stringify({
    listings: items
      .filter((i) => i.channel === "hepsiburada")
      .map((i) => ({
        merchantSku: i.sku,
        availableStock: i.nextStock,
        price: i.nextPrice,
      })),
  });

  let attempts = 0;
  let lastStatus = 0;
  while (attempts <= maxRetries) {
    attempts += 1;
    const res = await fetcher(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: auth },
      body: payload,
    });
    lastStatus = res.status;
    if (res.ok) return { ok: true, status: res.status, attempts };
    if (res.status !== 429 && res.status < 500) return { ok: false, status: res.status, attempts };
  }
  return { ok: false, status: lastStatus, attempts };
}

function escapeXml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function exportGoogleMerchantXml(siteTitle: string, baseUrl: string, items: CatalogSku[]): string {
  const entries = items
    .map(
      (i) => `    <item>
      <g:id>${escapeXml(i.sku)}</g:id>
      <g:gtin>${escapeXml(i.barcode)}</g:gtin>
      <title>${escapeXml(i.title)} (${escapeXml(i.variant)})</title>
      <link>${escapeXml(baseUrl)}/urun/${escapeXml(i.sku)}</link>
      <g:availability>${i.stock > 0 ? "in_stock" : "out_of_stock"}</g:availability>
      <g:price>${i.salePrice.toFixed(2)} TRY</g:price>
    </item>`,
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">\n  <channel>\n    <title>${escapeXml(siteTitle)}</title>\n${entries}\n  </channel>\n</rss>\n`;
}
