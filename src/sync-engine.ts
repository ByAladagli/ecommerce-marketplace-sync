export type MarketplaceChannel = "trendyol" | "hepsiburada" | "n11";

export interface CatalogSku {
  barcode: string;
  sku: string;
  title: string;
  variant: string;
  stock: number;
  listPrice: number;
  salePrice: number;
  currency: "TRY";
}

export interface ChannelSnapshot {
  channel: MarketplaceChannel;
  barcode: string;
  stock: number;
  salePrice: number;
}

export interface SyncDiffItem {
  channel: MarketplaceChannel;
  barcode: string;
  sku: string;
  prevStock?: number;
  nextStock: number;
  prevPrice?: number;
  nextPrice: number;
  reason: "NEW_LISTING" | "STOCK_CHANGED" | "PRICE_CHANGED" | "BOTH_CHANGED";
}

/**
 * Validates EAN-13 / GTIN-13 barcodes using the official GS1 Modulo-10 check digit.
 */
export function isValidEan13(barcode: string): boolean {
  if (!/^\d{13}$/.test(barcode)) return false;
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    const digit = Number(barcode[i]);
    sum += i % 2 === 0 ? digit : digit * 3;
  }
  const check = (10 - (sum % 10)) % 10;
  return check === Number(barcode[12]);
}

/**
 * Parses semicolon or comma-delimited bulk SKU CSV rows and validates barcodes, stock, and prices.
 */
export function parseBulkCatalogCsv(csvText: string): { items: CatalogSku[]; errors: { row: number; reason: string }[] } {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return { items: [], errors: [{ row: 1, reason: "EMPTY_OR_HEADER_ONLY" }] };
  }

  const sep = lines[0].includes(";") ? ";" : ",";
  const items: CatalogSku[] = [];
  const errors: { row: number; reason: string }[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(sep).map((c) => c.trim());
    if (cols.length < 7) {
      errors.push({ row: i + 1, reason: "MISSING_COLUMNS" });
      continue;
    }
    const [barcode, sku, title, variant, stockRaw, listRaw, saleRaw] = cols;
    if (!isValidEan13(barcode)) {
      errors.push({ row: i + 1, reason: "INVALID_EAN13" });
      continue;
    }
    const stock = Number(stockRaw);
    const listPrice = Number(listRaw);
    const salePrice = Number(saleRaw);
    if (!Number.isInteger(stock) || stock < 0 || !Number.isFinite(listPrice) || !Number.isFinite(salePrice) || salePrice <= 0 || salePrice > listPrice) {
      errors.push({ row: i + 1, reason: "INVALID_STOCK_OR_PRICE" });
      continue;
    }
    items.push({ barcode, sku, title, variant, stock, listPrice, salePrice, currency: "TRY" });
  }

  return { items, errors };
}

export class MarketplaceSyncEngine {
  private readonly catalog = new Map<string, CatalogSku>();
  private readonly processedOrders = new Set<string>();

  public upsertCatalog(items: CatalogSku[]): void {
    for (const item of items) {
      if (!isValidEan13(item.barcode)) {
        throw new Error(`Invalid EAN-13 barcode: ${item.barcode}`);
      }
      this.catalog.set(item.barcode, { ...item });
    }
  }

  public getSku(barcode: string): CatalogSku | undefined {
    return this.catalog.get(barcode);
  }

  /**
   * Atomically deducts stock for an incoming storefront or marketplace order (idempotent by orderId).
   */
  public applyOrderDeduction(orderId: string, lines: { barcode: string; qty: number }[]): { ok: boolean; replay: boolean; error?: string } {
    if (this.processedOrders.has(orderId)) {
      return { ok: true, replay: true };
    }
    for (const line of lines) {
      const item = this.catalog.get(line.barcode);
      if (!item) return { ok: false, replay: false, error: `SKU_NOT_FOUND:${line.barcode}` };
      if (!Number.isInteger(line.qty) || line.qty <= 0) return { ok: false, replay: false, error: "INVALID_QTY" };
      if (item.stock < line.qty) return { ok: false, replay: false, error: `OUT_OF_STOCK:${line.barcode}` };
    }
    for (const line of lines) {
      const item = this.catalog.get(line.barcode)!;
      item.stock -= line.qty;
    }
    this.processedOrders.add(orderId);
    return { ok: true, replay: false };
  }

  /**
   * Computes minimal delta payload to push to Trendyol, Hepsiburada, or N11.
   */
  public computeChannelDiff(channel: MarketplaceChannel, remoteSnapshots: ChannelSnapshot[], priceMultiplier = 1): SyncDiffItem[] {
    const remoteMap = new Map<string, ChannelSnapshot>();
    for (const snap of remoteSnapshots) {
      if (snap.channel === channel) remoteMap.set(snap.barcode, snap);
    }

    const diffs: SyncDiffItem[] = [];
    for (const item of this.catalog.values()) {
      const nextPrice = Number((item.salePrice * priceMultiplier).toFixed(2));
      const remote = remoteMap.get(item.barcode);
      if (!remote) {
        diffs.push({
          channel,
          barcode: item.barcode,
          sku: item.sku,
          nextStock: item.stock,
          nextPrice,
          reason: "NEW_LISTING",
        });
        continue;
      }

      const stockChanged = remote.stock !== item.stock;
      const priceChanged = Math.abs(remote.salePrice - nextPrice) >= 0.01;
      if (!stockChanged && !priceChanged) continue;

      diffs.push({
        channel,
        barcode: item.barcode,
        sku: item.sku,
        prevStock: remote.stock,
        nextStock: item.stock,
        prevPrice: remote.salePrice,
        nextPrice,
        reason: stockChanged && priceChanged ? "BOTH_CHANGED" : stockChanged ? "STOCK_CHANGED" : "PRICE_CHANGED",
      });
    }
    return diffs;
  }
}
