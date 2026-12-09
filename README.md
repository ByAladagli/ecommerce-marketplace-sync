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
