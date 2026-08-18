#!/usr/bin/env node
/* global URL, console, fetch, process */

import { isDeepStrictEqual } from 'node:util';

const [argumentA, argumentB] = process.argv.slice(2);
const baseA = normalizeBaseUrl(argumentA ?? process.env.PARITY_BASE_A);
const baseB = normalizeBaseUrl(argumentB ?? process.env.PARITY_BASE_B);

if (baseA === undefined || baseB === undefined) {
  console.error(
    'Usage: node scripts/verify-api-parity.mjs <base-url-a> <base-url-b>\n' +
      'Or set PARITY_BASE_A and PARITY_BASE_B. Example base URL: http://127.0.0.1:3000',
  );
  process.exitCode = 2;
} else {
  const queries = [
    ['default', ''],
    ['search', '?q=alice'],
    [
      'nationality OR',
      '?nationality=Brazilian&nationality=Canadian&pageSize=12',
    ],
    ['hobby AND', '?hobby=Reading&hobby=Chess&pageSize=12'],
    ['sort', '?sort=age&direction=desc&pageSize=12'],
    ['pagination', '?page=2&pageSize=7'],
    ['zero results', '?q=definitely-no-such-user-7f3b1'],
  ];
  let failed = false;

  for (const [name, query] of queries) {
    try {
      const [left, right] = await Promise.all([
        fetchSnapshot(baseA, query),
        fetchSnapshot(baseB, query),
      ]);
      if (!isDeepStrictEqual(left, right)) {
        failed = true;
        console.error(`[FAIL] ${name}`);
        console.error(`  ${baseA}: ${JSON.stringify(left)}`);
        console.error(`  ${baseB}: ${JSON.stringify(right)}`);
      } else {
        console.log(
          `[PASS] ${name}: total=${left.pagination.total}, ids=[${left.userIds.join(',')}]`,
        );
      }
    } catch (error) {
      failed = true;
      console.error(
        `[FAIL] ${name}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  if (failed) process.exitCode = 1;
}

function normalizeBaseUrl(value) {
  if (value === undefined || value.trim() === '') return undefined;
  try {
    const url = new URL(value);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return undefined;
    return url.href.replace(/\/$/, '');
  } catch {
    return undefined;
  }
}

async function fetchSnapshot(baseUrl, query) {
  const response = await fetch(`${baseUrl}/api/users${query}`, {
    headers: { 'X-Request-Id': 'parity-check' },
  });
  if (!response.ok) {
    throw new Error(`${baseUrl} returned HTTP ${response.status}`);
  }

  const body = await response.json();
  const data = body.data;
  if (
    data === undefined ||
    !Array.isArray(data.users) ||
    data.pagination === undefined ||
    data.facets === undefined
  ) {
    throw new Error(`${baseUrl} returned an unexpected response shape`);
  }

  return {
    userIds: data.users.map(({ id }) => id),
    pagination: data.pagination,
    facets: data.facets,
  };
}
