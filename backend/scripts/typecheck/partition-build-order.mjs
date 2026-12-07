import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(__dirname, '../..');

export function loadPartitionInventory() {
  const inventoryPath = path.join(backendRoot, 'typecheck', 'generated', 'partition-inventory.json');
  return JSON.parse(fs.readFileSync(inventoryPath, 'utf8'));
}

export function partitionBuildOrder(inventory = loadPartitionInventory()) {
  if (Array.isArray(inventory.buildOrder) && inventory.buildOrder.length) {
    return inventory.buildOrder;
  }
  return inventory.partitions.map((p) => p.id);
}