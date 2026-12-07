#!/usr/bin/env node
/**
 * Process-tree RSS sampling for tsc / node child processes (F01).
 */
import fs from 'node:fs';

export function readProcRssKb(pid) {
  try {
    const stat = fs.readFileSync(`/proc/${pid}/status`, 'utf8');
    const m = stat.match(/^VmRSS:\s+(\d+)/m);
    return m ? Number(m[1]) : 0;
  } catch {
    return 0;
  }
}

export function readProcCmdline(pid) {
  try {
    return fs.readFileSync(`/proc/${pid}/cmdline`, 'utf8').replace(/\0/g, ' ').trim();
  } catch {
    return '';
  }
}

/** All descendant PIDs of rootPid (Linux /proc). */
export function collectProcessTree(rootPid) {
  const byParent = new Map();
  for (const entry of fs.readdirSync('/proc')) {
    if (!/^\d+$/.test(entry)) continue;
    const pid = Number(entry);
    try {
      const stat = fs.readFileSync(`/proc/${entry}/stat`, 'utf8');
      const close = stat.indexOf(')');
      const rest = stat.slice(close + 2);
      const ppid = Number(rest.split(' ')[0]);
      if (!byParent.has(ppid)) byParent.set(ppid, []);
      byParent.get(ppid).push(pid);
    } catch {
      /* exited */
    }
  }
  const tree = new Set([rootPid]);
  const queue = [rootPid];
  while (queue.length) {
    const p = queue.shift();
    for (const c of byParent.get(p) ?? []) {
      if (!tree.has(c)) {
        tree.add(c);
        queue.push(c);
      }
    }
  }
  return tree;
}

export function sumTreeRssKb(pids) {
  let sum = 0;
  for (const pid of pids) sum += readProcRssKb(pid);
  return sum;
}

/** PIDs in tree whose cmdline indicates the TypeScript compiler entrypoint. */
export function tscCompilerPidsInTree(pids) {
  const hits = [];
  for (const pid of pids) {
    const cmd = readProcCmdline(pid);
    if (
      cmd.includes('typescript/bin/tsc') ||
      cmd.includes('/tsc.js') ||
      (cmd.includes(' node ') && cmd.includes(' tsc ')) ||
      /\btsc\b/.test(cmd)
    ) {
      hits.push(pid);
    }
  }
  return hits;
}

export function maxRssKb(pids) {
  let max = 0;
  for (const pid of pids) max = Math.max(max, readProcRssKb(pid));
  return max;
}

/**
 * Poll until child exits; return peak tree RSS, peak tsc-node RSS, peak single process in tree.
 */
export function createTreeSampler(rootPid) {
  let peakTreeRssKb = 0;
  let peakTscRssKb = 0;
  let peakAnyProcessRssKb = 0;

  const tick = () => {
    if (!rootPid) return;
    const tree = collectProcessTree(rootPid);
    const treeRss = sumTreeRssKb(tree);
    peakTreeRssKb = Math.max(peakTreeRssKb, treeRss);
    peakAnyProcessRssKb = Math.max(peakAnyProcessRssKb, maxRssKb(tree));
    const tscPids = tscCompilerPidsInTree(tree);
    if (tscPids.length) {
      peakTscRssKb = Math.max(peakTscRssKb, maxRssKb(tscPids));
    }
  };

  return {
    tick,
    snapshot: () => ({
      peakTreeRssKb,
      peakTscRssKb,
      peakAnyProcessRssKb,
    }),
  };
}