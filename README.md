# E-Commerce Marketplace Sync Core (Trendyol, Hepsiburada, N11 & Barcode Engine)

[![CI](https://github.com/ByAladagli/ecommerce-marketplace-sync/actions/workflows/ci.yml/badge.svg)](https://github.com/ByAladagli/ecommerce-marketplace-sync/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

Lightweight, strict TypeScript engine for **two-way marketplace inventory/price synchronization**, **EAN-13/GTIN barcode validation**, **bulk CSV catalog import**, and **idempotent order stock deduction**.

> Built by **[Mehmet Hilmi Ã–zkan](https://mehmethilmiozkan.com/tr)** â€” Looking for custom **E-Commerce Development, Trendyol/Hepsiburada/N11 Integrations, Barcode Bulk Product Importers, or Automated Media Studios**?
> - **Custom E-Commerce Software:** [mehmethilmiozkan.com/tr/hizmetler/e-ticaret-yazilimi](https://mehmethilmiozkan.com/tr/hizmetler/e-ticaret-yazilimi)
> - **Live Case Study (Sidar AyakkabÄ±):** [Trendyol & Hepsiburada Integration + Barcode Bulk Import Case Study](https://mehmethilmiozkan.com/tr/blog/trendyol-hepsiburada-entegrasyonu-barkoddan-urun-ekleme-sidar-vaka-analizi)
> - **Request a Quote:** [mehmethilmiozkan.com/tr/proje-teklifi](https://mehmethilmiozkan.com/tr/proje-teklifi)

## Features
- **GS1 EAN-13 Barcode Verification:** Modulo-10 check-digit validation (`isValidEan13`).
- **Bulk CSV / Excel Importer:** Validates barcode, variant, stock, and list/sale prices row-by-row (`parseBulkCatalogCsv`).
- **Idempotent Stock Reservation:** Prevents double-deduction on retried webhook orders (`applyOrderDeduction`).
- **Channel Delta Engine:** Computes minimal `NEW_LISTING`, `STOCK_CHANGED`, `PRICE_CHANGED`, `BOTH_CHANGED` payloads with per-channel commission multipliers (`computeChannelDiff`).

## Quick Start & Tests

[![CI](https://github.com/ByAladagli/ecommerce-marketplace-sync/actions/workflows/ci.yml/badge.svg)](https://github.com/ByAladagli/ecommerce-marketplace-sync/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

```bash
npm install
npm run typecheck
npm test
```

