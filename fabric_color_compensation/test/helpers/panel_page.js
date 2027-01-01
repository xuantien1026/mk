// The real panel page in jsdom, with an Illustrator that gives the answers a test asks for.
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const { ROOT } = require('./host_env');
const { start } = require('../../src/panel/main');

const HTML = fs.readFileSync(path.join(ROOT, 'assets', 'index.html'), 'utf8');
const TIME = new Date(2026, 11, 31, 9, 5).getTime();

// An Illustrator whose commands answer from { command: value or (...args) => value }.
function answeringCep(answers) {
    const calls = [];
    const reply = (command, args) => {
        try {
            const answer = answers[command];
            return { ok: true, value: (typeof answer === 'function' ? answer(...args) : answer) ?? null };
        } catch (e) {
            return { ok: false, error: e.message };
        }
    };
    const run = script => {
        const [, command, args] = script.match(/^runCommand\((\w+),"(.*)"\)$/) || [];
        if (!command) return 'OK';
        calls.push([command, ...JSON.parse(decodeURIComponent(args))]);
        return encodeURIComponent(JSON.stringify(reply(...[command, calls.at(-1).slice(1)])));
    };
    return { calls, getSystemPath: () => 'file:///C:/panel', evalScript: (script, done) => done(run(script)) };
}

function fakeStorage(stored = {}) {
    return { stored, getItem: key => stored[key] ?? null, setItem: (key, text) => { stored[key] = text; } };
}

// The files of the colour sets, over a plain { name: text }.
function fakeFiles(saved) {
    return { ...fakeStorage(saved), folder: 'C:/Data/Bu mau vai' };
}

// Until everything that was started has finished.
const settle = () => new Promise(resolve => { setImmediate(resolve); });

async function openPanel({
    answers = {}, stored, saved, files = fakeFiles(saved), fetch = async () => { throw new Error('no fake fetch given'); },
    cep = answeringCep({ hostInfo: { message: 'AI 27' }, ...answers })
} = {}) {
    const { window } = new JSDOM(HTML), page = window.document;
    const time = { now: TIME }, storage = fakeStorage(stored), reloads = [];
    window.Element.prototype.scrollIntoView = () => {};
    const app = await start(page, {
        cep, files, storage, fetch, now: () => time.now, wait: async ms => { time.now += ms; }, reload: () => { reloads.push(1); }
    });
    const find = selector => page.querySelector(selector);
    const send = async (target, type, more) => {
        const element = typeof target === 'string' ? find(target) : target;
        element.dispatchEvent(new window.Event(type, { bubbles: true, cancelable: true, ...more }));
        await settle();
    };
    return {
        app, page, window, time, files, storage, reloads, find, send, calls: cep && cep.calls,
        text: selector => find(selector).textContent,
        notice: place => find(`[data-notice=${place}]`).textContent,
        click: target => send(target, 'click'),
        type: async (target, text) => {
            const input = typeof target === 'string' ? find(target) : target;
            input.focus();
            input.value = text;
            await send(input, 'input');
        },
        change: async (selector, value) => {
            const input = find(selector);
            if (typeof value === 'boolean') input.checked = value; else input.value = value;
            await send(input, 'change');
        },
        leave: async () => { page.activeElement.blur(); await settle(); }
    };
}

module.exports = { TIME, answeringCep, fakeStorage, fakeFiles, settle, openPanel };
