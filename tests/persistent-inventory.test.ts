import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { SqliteInventory } from "../dist/sqlite-inventory.js";

test("persistent stock transactions survive reopen, dedupe exact payloads and isolate merchants",()=>{
  const dir=mkdtempSync(join(tmpdir(),"stock-test-"));
  try {
    const file=join(dir,"stocks.sqlite"), a=new SqliteInventory(file);
    const sku="8690000000012", unknown="8690000000029";
    a.setStock("a",sku,5); a.setStock("b",sku,20);
    assert.equal(a.deduct("a","hepsiburada","order",[{barcode:sku,qty:3},{barcode:unknown,qty:1}]).ok,false);
    assert.equal(a.getStock("a",sku),5);
    assert.equal(a.deduct("a","hepsiburada","order",[{barcode:sku,qty:3},{barcode:sku,qty:3}]).ok,false);
    assert.equal(a.deduct("a","hepsiburada","order",[{barcode:sku,qty:1},{barcode:sku,qty:2}]).ok,true);
    a.close();
    const b=new SqliteInventory(file);
    assert.deepEqual(b.deduct("a","hepsiburada","order",[{barcode:sku,qty:3}]),{ok:true,replay:true});
    assert.equal(b.deduct("a","hepsiburada","order",[{barcode:sku,qty:1}]).error,"ORDER_PAYLOAD_CHANGED");
    assert.equal(b.getStock("a",sku),2);
    assert.equal(b.deduct("b","hepsiburada","order",[{barcode:sku,qty:3}]).replay,false);
    assert.equal(b.getStock("b",sku),17);
    b.close();
  } finally {rmSync(dir,{recursive:true,force:true});}
});

test("Hepsiburada file preview does not require API credentials and emits deltas",()=>{
  const dir=mkdtempSync(join(tmpdir(),"stock-preview-"));
  try {
    const csv=join(dir,"catalog.csv"), json=join(dir,"snapshot.json");
    writeFileSync(csv,"barcode;sku;title;variant;stock;listPrice;salePrice\n8690000000012;DEMO;Ayakkabi;40;5;100;80");
    writeFileSync(json,JSON.stringify([{barcode:"8690000000012",stock:3,salePrice:100}]));
    const out=spawnSync(process.execPath,["dist/cli.js","--preview-hepsiburada",csv,json],{encoding:"utf8",env:{}});
    assert.equal(out.status,0,out.stderr);
    const r=JSON.parse(out.stdout);
    assert.equal(r.writes,false);
    assert.equal(r.changes[0].nextStock,5);
    assert.equal(r.changes[0].nextPrice,80);
  } finally {rmSync(dir,{recursive:true,force:true});}
});
