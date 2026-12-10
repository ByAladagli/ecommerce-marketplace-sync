# E-Commerce Marketplace Sync Core (Trendyol, Hepsiburada, N11 & Barcode Engine)

[![CI](https://github.com/ByAladagli/ecommerce-marketplace-sync/actions/workflows/ci.yml/badge.svg)](https://github.com/ByAladagli/ecommerce-marketplace-sync/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

Production TypeScript engine for **two-way marketplace inventory/price synchronization**, **GS1 EAN-13/GTIN barcode validation**, **bulk CSV catalog CLI**, **idempotent order stock deduction**, and **Trendyol REST client with automatic 429/5xx retry**.

---

## Architecture Flow

```mermaid
flowchart LR
  CSV[Bulk CSV / EAN-13 Catalog] --> Engine[MarketplaceSyncEngine]
  Order[Storefront / OTA Order] -->|Idempotent by orderId| Engine
  Engine -->|Delta Diffs| Trendyol[Trendyol REST Client + Retry]
  Engine -->|Delta Diffs| HB[Hepsiburada / N11 Channels]
```

---

## Quick Start, CLI & Tests

```bash
npm install
npm run typecheck
npm test
node dist/cli.js catalog.csv
```

---

## Custom E-Commerce & Marketplace Integrations

Built by **[Mehmet Hilmi Özkan](https://mehmethilmiozkan.com/tr)** — Looking for custom **E-Commerce Development, Trendyol/Hepsiburada/N11 Integrations, Barcode Bulk Product Importers, or Automated Media Studios**?

- 🛒 **Custom E-Commerce Software:** [mehmethilmiozkan.com/tr/hizmetler/e-ticaret-yazilimi](https://mehmethilmiozkan.com/tr/hizmetler/e-ticaret-yazilimi)
- 📖 **Live Case Study (Sidar Ayakkabı):** [Trendyol & Hepsiburada Integration + Barcode Bulk Import Case Study](https://mehmethilmiozkan.com/tr/blog/trendyol-hepsiburada-entegrasyonu-barkoddan-urun-ekleme-sidar-vaka-analizi)
- 📋 **Request a Quote:** [mehmethilmiozkan.com/tr/proje-teklifi](https://mehmethilmiozkan.com/tr/proje-teklifi)

### Kalıcı stok ve salt okunur pilot

`SqliteInventory` (Node 22.18+) ayrı `dist/sqlite-inventory.js` modülüdür. Fiziksel SQLite dosyasında stok, satış kanalı/mağaza/sipariş kimliği ve siparişin normalize edilmiş özeti aynı işlemde saklanır. Aynı barkodun satırları önce toplanır; yetersiz stokta hiçbir kalem düşmez. İlk başarılı işlemi aynı içerikle yeniden göndermek stok değiştirmez; içerik değişirse hata döner. `setStock()` yetkili katalog yüklemesi içindir; sipariş akışında kullanılmaz.

Hepsiburada için yazma yapmadan fark önizlemesi:

```sh
npm run build
node dist/cli.js --preview-hepsiburada catalog.csv approved-export.json
```

`approved-export.json`: `[{ "barcode": "8690000000012", "stock": 3, "salePrice": 100 }]`. Dışa aktarım dosyasını işletme sağlar. Bu komut ağ isteği yapmaz, yeni fiyat/stok yayınlamaz. Gerçek mağaza bağlantısı ve sipariş mutabakatı ayrı izinli pilot gerektirir.

---

## Pazaryeri stok takibi ve fiyat eşitleme

Aynı ürünü Trendyol, Hepsiburada ve N11’de satıyorsanız bu depo, stok ve fiyatları ayrı ayrı güncellemek yerine eşitleyen yazılımın çekirdeğini gösterir. Tam bir e-ticaret sitesi değil; ürün ve stok entegrasyonu örneği. [E-ticaret ve pazaryeri yazılımı](https://mehmethilmiozkan.com/tr/hizmetler/e-ticaret-yazilimi).
