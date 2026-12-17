#!/usr/bin/env node
/* Snapshot the public proposals into app/data/public-proposals.json (2026-11-16).

   Readers post proposals as issues on the open repository, titled "Proposal: ...", and back them with a
   thumbs-up. The app may not ask GitHub itself: every page promises it connects only to this site
   (about/ and worker.js, connect-src), so the list is read here, at release, and shipped as a file.
   The page says when it was read and links to the live list.

   Run before a release: node pipeline/fetch_public_proposals.js
   Offline or refused, it keeps the last snapshot and says so; it never writes an empty list over a
   fuller one because of a failed request.
*/
'use strict';
const fs = require('fs');
const path = require('path');
const https = require('https');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'app', 'data', 'public-proposals.json');
const REPO = 'BentleyMoon/conscious-consuming';
const PREFIX = /^proposal:\s*/i;

function get(url) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { headers: { 'User-Agent': 'conscious-consuming-build', Accept: 'application/vnd.github+json' } }, res => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', c => { body += c; });
      res.on('end', () => (res.statusCode === 200 ? resolve(JSON.parse(body)) : reject(new Error('HTTP ' + res.statusCode))));
    });
    req.on('error', reject);
    req.setTimeout(20000, () => req.destroy(new Error('timeout')));
  });
}

// Only what the page shows. The author is the GitHub login the person chose to post under.
function row(issue) {
  return {
    number: issue.number,
    title: issue.title.replace(PREFIX, '').trim(),
    url: issue.html_url,
    state: issue.state,
    backing: (issue.reactions && issue.reactions['+1']) || 0,
    against: (issue.reactions && issue.reactions['-1']) || 0,
    comments: issue.comments || 0,
    opened: String(issue.created_at || '').slice(0, 10),
    closed: issue.closed_at ? String(issue.closed_at).slice(0, 10) : null,
    by: issue.user && issue.user.login ? issue.user.login : null,
  };
}

async function main() {
  const fetchedAt = new Date().toISOString().slice(0, 10);
  let issues = [];
  try {
    for (let page = 1; page <= 5; page++) {
      const batch = await get(`https://api.github.com/repos/${REPO}/issues?state=all&per_page=100&page=${page}`);
      issues = issues.concat(batch);
      if (batch.length < 100) break;
    }
  } catch (err) {
    console.log(`fetch_public_proposals: could not read ${REPO} (${err.message}); kept the last snapshot`);
    return;
  }
  const proposals = issues.filter(i => !i.pull_request && PREFIX.test(i.title || '')).map(row)
    .sort((a, b) => (a.state === b.state ? 0 : a.state === 'open' ? -1 : 1) || (b.backing - a.backing) || (b.number - a.number));
  const out = {
    format: 'ovs-public-proposals',
    version: '0.1.0',
    source: `https://github.com/${REPO}/issues?q=${encodeURIComponent('in:title Proposal:')}`,
    fetchedAt,
    note: 'Issues on the open repository whose title starts "Proposal:". Backing is the thumbs-up count on each. Read at release; the live list is at source.',
    counts: { open: proposals.filter(p => p.state === 'open').length, closed: proposals.filter(p => p.state !== 'open').length },
    proposals,
  };
  fs.writeFileSync(OUT, JSON.stringify(out, null, 2) + '\n');
  console.log(`fetch_public_proposals: ${out.counts.open} open and ${out.counts.closed} closed proposals, read ${fetchedAt}`);
}

main();
