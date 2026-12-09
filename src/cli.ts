#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { parseBulkCatalogCsv } from "./sync-engine.js";

const file = process.argv[2];
if (!file) {
  console.error("Usage: ecommerce-sync <catalog.csv>");
  process.exit(1);
}

const raw = readFileSync(file, "utf8");
const result = parseBulkCatalogCsv(raw);
console.log(JSON.stringify({ validCount: result.items.length, errorCount: result.errors.length, errors: result.errors }, null, 2));
if (result.errors.length > 0) process.exit(2);
