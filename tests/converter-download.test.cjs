const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = readFileSync(path.join(__dirname, '../convert-tool/index.html'), 'utf8');
const source = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
    .map(match => match[1]).find(script => script.includes('const dropZone'));

function setup(picker, format = 'csv') {
    const elements = new Map();
    const element = () => {
        const classes = new Set(['hidden']);
        return {
            textContent: '', dataset: {}, listeners: {},
            classList: { add: name => classes.add(name), remove: name => classes.delete(name), contains: name => classes.has(name) },
            addEventListener(name, fn) { this.listeners[name] = fn; },
            setAttribute(name, value) { this[name] = value; },
            removeAttribute(name) { delete this[name]; }
        };
    };
    const formats = ['csv', 'json', 'xlsx'].map(format => Object.assign(element(), { dataset: { format } }));
    const revoked = [];
    const types = { csv: 'text/csv;charset=utf-8;', json: 'application/json;charset=utf-8;', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };
    const fixture = { blob: new Blob(['fixture data'], { type: types[format] }), url: 'blob:fixture', filename: `converted-health-data.${format}`, format };
    const context = vm.createContext({
        window: { showSaveFilePicker: picker }, Blob, console, fixture,
        URL: { revokeObjectURL: url => revoked.push(url) },
        lucide: { createIcons() {} },
        document: {
            getElementById(id) { if (!elements.has(id)) elements.set(id, element()); return elements.get(id); },
            querySelectorAll: selector => selector === '.format-btn' ? formats : []
        }
    });
    vm.runInContext(source, context);
    vm.runInContext('convertedFile = fixture; downloadLink.href = fixture.url; browserDownloadLink.href = fixture.url;', context);
    function click(id = 'download-link') {
        const event = { defaultPrevented: false, stopped: false, preventDefault() { this.defaultPrevented = true; }, stopPropagation() { this.stopped = true; } };
        return { event, done: elements.get(id).listeners.click(event) };
    }
    return { elements, formats, fixture, revoked, click, status: () => elements.get('download-status').textContent };
}

test('Save dialog opens during the click and confirms only after writing and closing', async () => {
    for (const format of ['csv', 'json', 'xlsx']) {
        let options, written, finish;
        const closed = new Promise(resolve => { finish = resolve; });
        const state = setup(opts => {
            options = opts;
            return Promise.resolve({ name: `chosen.${format}`, createWritable: async () => ({ write: async blob => { written = blob; }, close: () => closed }) });
        }, format);
        const action = state.click();
        assert.equal(options.suggestedName, `converted-health-data.${format}`);
        assert.deepEqual(JSON.parse(JSON.stringify(options.types[0].accept)), { [state.fixture.blob.type.split(';')[0]]: [`.${format}`] });
        assert.equal(action.event.defaultPrevented, true);
        assert.equal(action.event.stopped, true);
        await new Promise(setImmediate);
        assert.equal(written, state.fixture.blob);
        assert.doesNotMatch(state.status(), /^Saved /);
        finish();
        await action.done;
        assert.equal(state.status(), `Saved chosen.${format}.`);
    }
});

test('canceling a Save dialog leaves the download retryable without a second download', async () => {
    let calls = 0;
    const state = setup(async () => { calls++; throw new DOMException('Canceled', 'AbortError'); });
    await state.click().done;
    assert.match(state.status(), /Save canceled/);
    assert.equal(state.elements.get('browser-download-link').classList.contains('hidden'), true);
    await state.click().done;
    assert.equal(calls, 2);
});

test('failed writes abort the stream and expose a browser-download fallback', async () => {
    let aborted = false;
    const state = setup(async () => ({
        createWritable: async () => ({
            write: async () => { throw new Error('Disk full'); },
            close: async () => assert.fail('A failed write must not be committed'),
            abort: async () => { aborted = true; }
        })
    }));
    await state.click().done;
    assert.equal(aborted, true);
    assert.match(state.status(), /Could not save/);
    assert.equal(state.elements.get('browser-download-link').classList.contains('hidden'), false);
    assert.equal(state.elements.get('browser-download-link').href, state.fixture.url);
    const fallback = state.click('browser-download-link');
    assert.equal(fallback.event.defaultPrevented, false);
    assert.equal(fallback.event.stopped, true);
    assert.doesNotMatch(state.status(), /^Saved /);
});

test('unsupported browsers retain the native download without claiming a saved file', async () => {
    const state = setup(undefined);
    const action = state.click();
    await action.done;
    assert.equal(action.event.defaultPrevented, false);
    assert.equal(action.event.stopped, true);
    assert.match(state.status(), /browser’s downloads or save prompt/);
});

test('repeated clicks do not open competing Save dialogs', async () => {
    let calls = 0, cancel;
    const state = setup(() => { calls++; return new Promise((resolve, reject) => { cancel = reject; }); });
    const first = state.click();
    const second = state.click();
    await second.done;
    assert.equal(calls, 1);
    assert.equal(second.event.defaultPrevented, true);
    cancel(new DOMException('Canceled', 'AbortError'));
    await first.done;
});

test('changing format clears stale links and ignores an old save completion', async () => {
    let finish;
    const state = setup(() => new Promise(resolve => { finish = resolve; }));
    const action = state.click();
    state.formats[1].listeners.click({ stopPropagation() {} });
    assert.deepEqual(state.revoked, ['blob:fixture']);
    assert.equal(state.elements.get('download-link').href, undefined);
    assert.equal(state.elements.get('browser-download-link').href, undefined);
    finish({ name: 'old.csv', createWritable: async () => ({ write: async () => {}, close: async () => {} }) });
    await action.done;
    assert.equal(state.status(), '');
    assert.equal(state.elements.get('download-status').classList.contains('hidden'), true);
    assert.equal(state.click().event.defaultPrevented, true);
});
