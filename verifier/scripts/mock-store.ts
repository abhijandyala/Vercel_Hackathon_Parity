// Starts the reference mock store: node scripts/mock-store.ts <B1|P0|P1> <port>
import { startMockStore, type StoreMode } from '../lib/testing/mock-store.ts';
const [mode = 'B1', port = '4101'] = process.argv.slice(2);
const { url } = await startMockStore(mode as StoreMode, Number(port));
console.log(`mock store ${mode} at ${url}`);
