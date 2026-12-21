import { test } from 'node:test';
import assert from 'node:assert/strict';
import { retryClock, retryDeadline } from '../src/utils/loginRetry.mjs';

test('Retry-After admite segundos y fechas HTTP', () => {
  const now = Date.parse('Wed, 21 Oct 2015 07:28:00 GMT');
  assert.equal(retryDeadline('47', now), now + 47000);
  assert.equal(retryDeadline('Wed, 21 Oct 2015 07:29:00 GMT', now), now + 60000);
  assert.equal(retryDeadline('Wed, 21 Oct 2015 07:27:00 GMT', now), now);
  assert.equal(retryDeadline('0', now), now);
  for (const invalid of [null, '', '-1', 'inválido']) assert.equal(retryDeadline(invalid, now), now + 60000);
  assert.equal(retryClock(now + 47000, now), '00:47');
  assert.equal(retryClock(now + 1, now), '00:01');
  assert.equal(retryClock(now, now + 1), '00:00');
});
