import test from "node:test";
import assert from "node:assert/strict";
import { isValidEan13, parseBulkCatalogCsv, MarketplaceSyncEngine } from "../dist/sync-engine.js";
import { buildTrendyolAuthHeader, pushTrendyolPriceAndInventory } from "../dist/clients/marketplace-http.js";
import { pushHepsiburadaInventory, exportGoogleMerchantXml } from "../dist/clients/hepsiburada-http.js";

test("isValidEan13 verifies GS1 check digits accurately", () => {
  assert.equal(isValidEan13("8690000000012"), true);
  assert.equal(isValidEan13("8690000000010"), false);
  assert.equal(isValidEan13("123"), false);
});

test("parseBulkCatalogCsv parses valid rows and reports invalid barcode/price rows", () => {
  const csv = [
    "barcode;sku;title;variant;stock;listPrice;salePrice",
    "8690000000012;SDR-101;Klasik Deri Ayakkabi;42 / Siyah;15;2490;1990",
    "8690000000010;SDR-BAD;Bozuk Barkod;41 / Kahve;10;1500;1200",
    "8690000000029;SDR-102;Sneaker Beyaz;43 / Beyaz;8;1800;1450",
  ].join("\n");

  const parsed = parseBulkCatalogCsv(csv);
  assert.equal(parsed.items.length, 2);
  assert.equal(parsed.errors.length, 1);
  assert.equal(parsed.errors[0].reason, "INVALID_EAN13");
});

test("MarketplaceSyncEngine handles idempotent order deduction and computes Trendyol/Hepsiburada deltas", () => {
  const engine = new MarketplaceSyncEngine();
  engine.upsertCatalog([
    {
      barcode: "8690000000012",
      sku: "SDR-101",
      title: "Klasik Deri Ayakkabi",
      variant: "42 / Siyah",
      stock: 10,
      listPrice: 2490,
      salePrice: 2000,
      currency: "TRY",
    },
  ]);

  const order1 = engine.applyOrderDeduction("ORD-9001", [{ barcode: "8690000000012", qty: 3 }]);
  assert.equal(order1.ok, true);
  assert.equal(order1.replay, false);
  assert.equal(engine.getSku("8690000000012")?.stock, 7);

  // Idempotent replay must NOT double-deduct stock
  const order1Replay = engine.applyOrderDeduction("ORD-9001", [{ barcode: "8690000000012", qty: 3 }]);
  assert.equal(order1Replay.ok, true);
  assert.equal(order1Replay.replay, true);
  assert.equal(engine.getSku("8690000000012")?.stock, 7);

  const diffs = engine.computeChannelDiff(
    "trendyol",
    [{ channel: "trendyol", barcode: "8690000000012", stock: 10, salePrice: 2000 }],
    1.1, // +10% marketplace commission adjustment
  );
  assert.equal(diffs.length, 1);
  assert.equal(diffs[0].reason, "BOTH_CHANGED");
  assert.equal(diffs[0].nextStock, 7);
  assert.equal(diffs[0].nextPrice, 2200);
});

test("Trendyol HTTP client builds Basic auth and retries transient 429/503 responses", async () => {
  const creds = { supplierId: "998877", apiKey: "key1", apiSecret: "sec1" };
  const auth = buildTrendyolAuthHeader(creds);
  assert.equal(auth, "Basic " + Buffer.from("key1:sec1").toString("base64"));

  let callCount = 0;
  const res = await pushTrendyolPriceAndInventory({
    creds,
    items: [
      {
        channel: "trendyol",
        barcode: "8690000000012",
        sku: "SDR-101",
        nextStock: 7,
        nextPrice: 2200,
        reason: "BOTH_CHANGED",
      },
    ],
    fetcher: async () => {
      callCount += 1;
      if (callCount === 1) return new Response(null, { status: 429 });
      return new Response(JSON.stringify({ batchRequestId: "batch_777" }), { status: 200 });
    },
  });
  assert.equal(res.ok, true);
  assert.equal(res.attempts, 2);
  assert.equal(res.batchRequestId, "batch_777");
});

test("Hepsiburada client pushes inventory with retry and Google Merchant XML exports valid items", async () => {
  let calls = 0;
  const hb = await pushHepsiburadaInventory({
    creds: { merchantId: "hb_1", username: "u", password: "p" },
    items: [{ channel: "hepsiburada", barcode: "8690000000012", sku: "SDR-101", nextStock: 5, nextPrice: 1990, reason: "STOCK_CHANGED" }],
    fetcher: async () => {
      calls += 1;
      return calls === 1 ? new Response(null, { status: 503 }) : new Response("{}", { status: 200 });
    },
  });
  assert.equal(hb.ok, true);
  assert.equal(hb.attempts, 2);

  const xml = exportGoogleMerchantXml("Sidar", "https://sidar.net.tr", [
    { barcode: "8690000000012", sku: "SDR-101", title: "Deri Ayakkabi", variant: "42", stock: 5, listPrice: 2490, salePrice: 1990, currency: "TRY" },
  ]);
  assert.ok(xml.includes("<g:gtin>8690000000012</g:gtin>"));
  assert.ok(xml.includes("1990.00 TRY"));
});

test("an order with the same barcode on multiple lines cannot oversell", () => {
  const engine = new MarketplaceSyncEngine();
  engine.upsertCatalog([{barcode:"8690000000012",sku:"CASE",title:"Test",variant:"",stock:5,listPrice:50,salePrice:50,currency:"TRY"}]);
  const lines=[{barcode:"8690000000012",qty:3},{barcode:"8690000000012",qty:3}];
  assert.equal(engine.applyOrderDeduction("dedupe",lines).ok,false);
  assert.equal(engine.getSku("8690000000012")?.stock,5);
  assert.equal(engine.applyOrderDeduction("dedupe",[{barcode:"8690000000012",qty:2},{barcode:"8690000000012",qty:3}]).ok,true);
  assert.equal(engine.getSku("8690000000012")?.stock,0);
});
