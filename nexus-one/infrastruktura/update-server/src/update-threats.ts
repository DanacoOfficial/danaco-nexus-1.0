import { updateThreatList } from './threats.js';

// Rebuilds THREAT_LIST_FILE from the open sources; run daily by the deployment's timer.
const path = process.env.THREAT_LIST_FILE;
if (!path) {
  process.stderr.write('THREAT_LIST_FILE is required\n');
  process.exit(2);
}
const hosts = await updateThreatList(path);
process.stdout.write(`${JSON.stringify({ msg: 'threat list updated', hosts })}\n`);
