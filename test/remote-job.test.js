const { test } = require('node:test');
const assert   = require('node:assert/strict');
const { makeRemoteJobEnv } = require('./helpers/helper');

const NAM = { size: 'M', form: '' }, NU = { size: 'M', form: 'NỮ' };

// Assert fn throws a UserError (from env) whose message matches pattern.
function assertUserError(env, fn, pattern) {
    assert.throws(fn, function (e) {
        return e instanceof env.UserError && pattern.test(e.message);
    });
}

test('validateJob accepts a named job with a layout and a quantity job without one', function () {
    const env = makeRemoteJobEnv();
    env.validateJob({ kind: 'named', layout: 'optimized', timeLimit: 30 });
    env.validateJob({ kind: 'named', layout: 'none' });
    env.validateJob({ kind: 'quantity' });
});

test('validateJob rejects an unknown kind, a named job with no layout and a bad time', function () {
    const env = makeRemoteJobEnv();
    assertUserError(env, () => env.validateJob({ kind: 'reprint' }), /Loại lệnh/);
    assertUserError(env, () => env.validateJob({ kind: 'named' }), /Cách xếp/);
    assertUserError(env, () => env.validateJob({ kind: 'quantity', timeLimit: 0 }), /Thời gian/);
    assertUserError(env, () => env.validateJob({ kind: 'quantity', timeLimit: 1.5 }), /Thời gian/);
});

test('jobNests: always for a quantity job, only the optimized layout for a named one', function () {
    const env = makeRemoteJobEnv();
    assert.equal(env.jobNests({ kind: 'quantity' }), true);
    assert.equal(env.jobNests({ kind: 'named', layout: 'optimized' }), true);
    assert.equal(env.jobNests({ kind: 'named', layout: 'quick' }), false);
});

test('jobNestOptions defaults the time to 60s and passes onProgress on', function () {
    const env = makeRemoteJobEnv();
    const onProgress = function () {};
    const o = env.jobNestOptions({ kind: 'quantity', bySize: true }, onProgress);
    assert.equal(o.timeLimit, 60);
    assert.equal(o.shirtsFirst, false);
    assert.equal(o.bySize, true);
    assert.equal(o.onProgress, onProgress);
});

test('jobChooser.file returns the given file', function () {
    const env = makeRemoteJobEnv();
    const file = {};
    assert.equal(env.jobChooser({}, file).file(), file);
});

test('jobChooser.form: NAM when the print command has no NỮ rows and no form is given', function () {
    const env = makeRemoteJobEnv();
    assert.equal(env.jobChooser({}).form([NAM]), false);
    assert.equal(env.jobChooser({ form: 'NAM' }).form([NAM, NU]), false);
    assert.equal(env.jobChooser({ form: 'NỮ' }).form([NAM, NU]), true);
    assert.equal(env.jobChooser({ form: 'nu' }).form([NU]), true);
});

test('jobChooser.form throws when NỮ rows need a choice, or NỮ has no rows', function () {
    const env = makeRemoteJobEnv();
    assertUserError(env, () => env.jobChooser({}).form([NAM, NU]), /hãy chọn form/);
    assertUserError(env, () => env.jobChooser({ form: 'NỮ' }).form([NAM]), /không có dòng nào form NỮ/);
});

test('jobChooser.variant: the only Mẫu when none is given, else the given one', function () {
    const env = makeRemoteJobEnv();
    assert.equal(env.jobChooser({}).variant(['']), '');
    assert.equal(env.jobChooser({ variant: '' }).variant(['1']), '1');
    assert.equal(env.jobChooser({ variant: '2' }).variant(['1', '2']), '2');
});

test('jobChooser.variant throws when several Mẫu need a choice, or the given one is absent', function () {
    const env = makeRemoteJobEnv();
    assertUserError(env, () => env.jobChooser({}).variant(['1', '2']), /nhiều mẫu \(1, 2\)/);
    assertUserError(env, () => env.jobChooser({ variant: '3' }).variant(['1', '2']), /không có mẫu "3"/);
});

test('dialogChooser only asks when there is a choice to make', function () {
    const env = makeRemoteJobEnv();
    env.selectForm    = function () { throw new Error('asked the form'); };
    env.selectVariant = function () { throw new Error('asked the Mẫu'); };
    const choose = env.dialogChooser();
    assert.equal(choose.form([NAM]), false);
    assert.equal(choose.variant(['1']), '1');
    assert.throws(() => choose.form([NAM, NU]), /asked the form/);
    assert.throws(() => choose.variant(['1', '2']), /asked the Mẫu/);
});

test('reportedParts keeps the sheet only while the page keeps its first layout', function () {
    const env = makeRemoteJobEnv();
    const parts = [{ sheet: 2, name: 'M_1_FRONT', number: '10A' }];
    assert.deepEqual(JSON.parse(JSON.stringify(env.reportedParts(parts, false))),
                     [{ name: 'M_1_FRONT', number: '10A', sheet: 2 }]);
    assert.deepEqual(JSON.parse(JSON.stringify(env.reportedParts(parts, true))),
                     [{ name: 'M_1_FRONT', number: '10A' }]);
});
