#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { MarketplaceSyncEngine, parseBulkCatalogCsv, type ChannelSnapshot } from "./sync-engine.js";

const args=process.argv.slice(2);
if (args[0] === "--preview-hepsiburada") {
  if (args.length !== 3) { console.error("Usage: ecommerce-sync --preview-hepsiburada <catalog.csv> <snapshot.json>"); process.exit(1); }
  const parsed=parseBulkCatalogCsv(readFileSync(args[1],"utf8"));
  if (parsed.errors.length) { console.error(JSON.stringify(parsed.errors)); process.exit(2); }
  const raw: unknown=JSON.parse(readFileSync(args[2],"utf8"));
  if (!Array.isArray(raw) || !raw.every((r) => r && typeof r.barcode==="string" && /^\d{13}$/.test(r.barcode)
    && Number.isSafeInteger(r.stock) && r.stock>=0 && Number.isFinite(r.salePrice) && r.salePrice>0)) {
    console.error("Geçersiz Hepsiburada anlık stok dosyası."); process.exit(2);
  }
  const items: ChannelSnapshot[] = raw.map((r) => ({ channel:"hepsiburada",barcode:r.barcode,stock:r.stock,salePrice:r.salePrice }));
  const engine=new MarketplaceSyncEngine();
  engine.upsertCatalog(parsed.items);
  console.log(JSON.stringify({mode:"preview",writes:false,channel:"hepsiburada",changes:engine.computeChannelDiff("hepsiburada",items)},null,2));
  process.exit(0);
}
const file=args[0];
if (!file) {
  console.error("Usage: ecommerce-sync <catalog.csv>");
  process.exit(1);
}

const raw = readFileSync(file, "utf8");
const result = parseBulkCatalogCsv(raw);
console.log(JSON.stringify({ validCount: result.items.length, errorCount: result.errors.length, errors: result.errors }, null, 2));
if (result.errors.length > 0) process.exit(2);
