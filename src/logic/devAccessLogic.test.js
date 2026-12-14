import test from 'node:test';
import assert from 'node:assert/strict';
import { DEV_ACCESS_CODE, GATE_ADMIN_PASSWORDS } from '../data/calendarData.js';
import { isDevAccessCodeValid } from './devAccessLogic.js';

test('Dev access code accepts strictly 5768 and rejects all other inputs', () => {
    assert.equal(DEV_ACCESS_CODE, '5768');
    assert.deepEqual(GATE_ADMIN_PASSWORDS, ['5768']);

    // Valid exact code
    assert.equal(isDevAccessCodeValid('5768'), true);
    assert.equal(isDevAccessCodeValid(' 5768 '), true);
    assert.equal(isDevAccessCodeValid(5768), true);

    // Rejects old passwords, partial codes, extended codes, and empty values
    assert.equal(isDevAccessCodeValid('alexis'), false);
    assert.equal(isDevAccessCodeValid('admin'), false);
    assert.equal(isDevAccessCodeValid('clara'), false);
    assert.equal(isDevAccessCodeValid('576'), false);
    assert.equal(isDevAccessCodeValid('57680'), false);
    assert.equal(isDevAccessCodeValid('05768'), false);
    assert.equal(isDevAccessCodeValid(''), false);
    assert.equal(isDevAccessCodeValid('   '), false);
    assert.equal(isDevAccessCodeValid(null), false);
    assert.equal(isDevAccessCodeValid(undefined), false);
});
