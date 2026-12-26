'use strict';

import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import axios from 'axios';

import { jiraGetItems, jiraGetItemsByToken } from './utils.js';

const ISSUES_ROUTE = 'rest/software/1.0/board/1/issue?expand=changelog';

let get;

function respondWith(...pages) {
  for (const page of pages) {
    get.mockResolvedValueOnce({ data: page });
  }
}

const requestedParams = () =>
  get.mock.calls.map(([url]) => Object.fromEntries(new URLSearchParams(url.split('?')[1])));

beforeEach(() => {
  get = jest.spyOn(axios, 'get');
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('jiraGetItemsByToken', () => {
  test('follows URL-encoded tokens until a page has none', async () => {
    respondWith(
      { issues: [1, 2], nextPageToken: 'a+/=&b', isLast: false },
      { issues: [3], isLast: true },
    );

    expect(await jiraGetItemsByToken(ISSUES_ROUTE)).toEqual([1, 2, 3]);
    expect(requestedParams()).toEqual([
      { expand: 'changelog' },
      { expand: 'changelog', nextPageToken: 'a+/=&b' },
    ]);
  });

  test('returns an empty array when there are no items', async () => {
    respondWith({ issues: [], isLast: true });

    expect(await jiraGetItemsByToken(ISSUES_ROUTE)).toEqual([]);
    expect(get).toHaveBeenCalledTimes(1);
  });

  test('rejects instead of returning partial items when a later page fails', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    respondWith({ issues: [1], nextPageToken: 'next', isLast: false });
    get.mockRejectedValueOnce({ response: { data: 'Simulated failure' } });

    await expect(jiraGetItemsByToken(ISSUES_ROUTE)).rejects.toThrow();
  });
});

describe('jiraGetItems', () => {
  test('keeps using offset pagination', async () => {
    respondWith(
      { values: [2, 3], maxResults: 2, total: 4 },
      { values: [4], maxResults: 2, total: 4 },
    );

    expect(await jiraGetItems('rest/agile/1.0/board', 'values', 1)).toEqual([2, 3, 4]);
    expect(requestedParams()).toEqual([{ startAt: '1' }, { startAt: '3' }]);
  });
});
