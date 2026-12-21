// Run with node scripts/test-meal-clock.cjs. All fixtures are synthetic.
// The bundle is generated from oref0. Reapply the fix in detectCarbAbsorption
// when rebuilding until upstream isolates iob_inputs and its profile per call.
// Historical glucose samples change clock and current_basal. Reusing them
// across calls can truncate pump history for older meals and deviations.
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');

const bundle = path.join(__dirname, '../FreeAPS/Resources/javascript/bundle/meal.js');
const sandbox = { console, structuredClone, process: { stderr: process.stderr } };
vm.runInNewContext(fs.readFileSync(bundle, 'utf8'), sandbox);

const now = Date.parse('2025-01-10T13:00:02Z');
const ago = minutes => new Date(now - 60000 * minutes).toISOString();

function meal(entries, bolus = true, gap = false) {
    const basalprofile = [{ minutes: 0, rate: 1 }];
    const profile = {
        basalprofile, current_basal: 1, carb_ratio: 10, sens: 50,
        isfProfile: { sensitivities: [{ offset: 0, sensitivity: 50 }] },
        curve: 'rapid-acting', dia: 5, min_5m_carbimpact: 0, maxCOB: 150
    };
    const glucose = Array.from({ length: 72 }, (_, i) => ({
        dateString: ago(i * 5), date: now - i * 300000, glucose: 110
    })).filter((_, i) => !gap || i !== 5);
    const result = sandbox.freeaps_meal({
        profile, basalprofile, glucose, clock: ago(0),
        history: bolus ? [{ _type: 'Bolus', timestamp: ago(35), amount: 2, isSMB: true }] : [],
        carbs: entries.map(([minutes, carbs]) => ({ created_at: ago(minutes), carbs }))
    });
    return JSON.parse(JSON.stringify(result));
}

test('deviation history is independent of meal timestamps', () => {
    const reference = meal([]);
    assert.ok(reference.currentDeviation > 0);
    for (const entries of [[[120, 50]], [[120, 40], [75, 10]], [[75, 10], [120, 40]]]) {
        const result = meal(entries);
        assert.equal(result.currentDeviation, reference.currentDeviation);
        assert.deepEqual(result.allDeviations, reference.allDeviations);
    }
});

test('splitting carbs before insulin activity preserves the later bolus', () => {
    for (const gap of [false, true]) {
        const single = meal([[120, 50]], true, gap);
        const split = meal([[120, 40], [75, 10]], true, gap);
        assert.ok(single.mealCOB > 10 && single.mealCOB < 50);
        assert.equal(split.mealCOB, single.mealCOB);
        assert.equal(split.carbs, 50);
    }
});

test('no insulin and flat glucose add no absorption at zero minimum', () => {
    assert.equal(meal([[120, 40], [75, 10]], false).mealCOB, 50);
    assert.equal(meal([]).mealCOB, 0);
});
