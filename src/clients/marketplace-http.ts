import type { SyncDiffItem } from "../sync-engine.js";

export interface TrendyolCredentials {
  supplierId: string;
  apiKey: string;
  apiSecret: string;
}

export interface HttpSyncResponse {
  ok: boolean;
  status: number;
  attempts: number;
  batchRequestId?: string;
}

export function buildTrendyolAuthHeader(creds: TrendyolCredentials): string {
  return "Basic " + Buffer.from(`${creds.apiKey}:${creds.apiSecret}`, "utf8").toString("base64");
}

export async function pushTrendyolPriceAndInventory(params: {
  creds: TrendyolCredentials;
  items: SyncDiffItem[];
  fetcher?: typeof fetch;
  maxRetries?: number;
}): Promise<HttpSyncResponse> {
  const { creds, items, fetcher = fetch, maxRetries = 2 } = params;
  const endpoint = `https://api.trendyol.com/sapigw/suppliers/${encodeURIComponent(creds.supplierId)}/products/price-and-inventory`;
  const payload = JSON.stringify({
    items: items
      .filter((i) => i.channel === "trendyol")
      .map((i) => ({
        barcode: i.barcode,
        quantity: i.nextStock,
        salePrice: i.nextPrice,
        listPrice: i.nextPrice,
      })),
  });

  let attempts = 0;
  let lastStatus = 0;

  while (attempts <= maxRetries) {
    attempts += 1;
    const res = await fetcher(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: buildTrendyolAuthHeader(creds),
        "User-Agent": `${creds.supplierId} - SelfIntegration`,
      },
      body: payload,
    });
    lastStatus = res.status;
    if (res.ok) {
      const json = (await res.json().catch(() => ({}))) as { batchRequestId?: string };
      return { ok: true, status: res.status, attempts, batchRequestId: json.batchRequestId };
    }
    if (res.status !== 429 && res.status < 500) {
      return { ok: false, status: res.status, attempts };
    }
  }

  return { ok: false, status: lastStatus, attempts };
}
