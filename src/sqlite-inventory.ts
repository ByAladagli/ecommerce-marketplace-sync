import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { closeSync, openSync } from "node:fs";
import { aggregateOrderLines, isValidEan13, type MarketplaceChannel } from "./sync-engine.js";

export type StockSource = MarketplaceChannel | "store";
export type Deduction = { ok: boolean; replay: boolean; error?: string };

export class SqliteInventory {
  private db: DatabaseSync;
  constructor(file: string) {
    if (file !== ":memory:") closeSync(openSync(file, "a", 0o600));
    this.db = new DatabaseSync(file);
    this.db.exec(`
      PRAGMA journal_mode=WAL;
      PRAGMA busy_timeout=5000;
      CREATE TABLE IF NOT EXISTS stock (
        channel_owner TEXT NOT NULL, barcode TEXT NOT NULL,
        units INTEGER NOT NULL CHECK(units >= 0), PRIMARY KEY(channel_owner, barcode)
      ) STRICT;
      CREATE TABLE IF NOT EXISTS orders_seen (
        channel_owner TEXT NOT NULL, source TEXT NOT NULL, order_id TEXT NOT NULL, digest TEXT NOT NULL,
        PRIMARY KEY(channel_owner,source,order_id)
      ) STRICT;
    `);
  }
  close(): void { this.db.close(); }
  setStock(merchant: string, barcode: string, stock: number): void {
    if (!merchant.trim() || !isValidEan13(barcode) || !Number.isSafeInteger(stock) || stock < 0) throw new Error("INVALID_STOCK");
    this.db.prepare("INSERT INTO stock VALUES (?, ?, ?) ON CONFLICT(channel_owner,barcode) DO UPDATE SET units=excluded.units").run(merchant, barcode, stock);
  }
  getStock(merchant: string, barcode: string): number | undefined {
    return this.db.prepare("SELECT units FROM stock WHERE channel_owner=? AND barcode=?").get(merchant, barcode)?.units as number | undefined;
  }
  deduct(merchant: string, source: StockSource, orderId: string, lines: readonly { barcode: string; qty: number }[]): Deduction {
    if (!merchant.trim() || merchant.length > 160 || !orderId.trim() || orderId.length > 180 || !["trendyol","hepsiburada","n11","store"].includes(source)) {
      return { ok: false, replay: false, error: "INVALID_ORDER_IDENTITY" };
    }
    const requested = aggregateOrderLines(lines);
    if (!requested) return { ok: false, replay: false, error: "INVALID_QTY" };
    const digest=createHash("sha256").update(JSON.stringify([...requested].sort(([a],[b])=>a.localeCompare(b)))).digest("hex");
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const existing=this.db.prepare("SELECT digest FROM orders_seen WHERE channel_owner=? AND source=? AND order_id=?").get(merchant,source,orderId);
      if (existing) {
        this.db.exec("ROLLBACK");
        return existing.digest===digest ? {ok:true,replay:true} : {ok:false,replay:true,error:"ORDER_PAYLOAD_CHANGED"};
      }
      const update=this.db.prepare("UPDATE stock SET units=units-? WHERE channel_owner=? AND barcode=? AND units>=?");
      for (const [barcode,qty] of requested) {
        if (update.run(qty,merchant,barcode,qty).changes!==1) {
          this.db.exec("ROLLBACK");
          return {ok:false,replay:false,error:`OUT_OF_STOCK_OR_UNKNOWN:${barcode}`};
        }
      }
      this.db.prepare("INSERT INTO orders_seen VALUES (?, ?, ?, ?)").run(merchant,source,orderId,digest);
      this.db.exec("COMMIT");
      return {ok:true,replay:false};
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }
}
