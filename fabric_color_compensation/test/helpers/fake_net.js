// Fake fetch(): answers from { "METHOD path": { status, body } }, or throws if broken.
'use strict';

function fakeFetch(responses = {}, { broken } = {}) {
    const calls = [];
    const fetchFn = async (url, options) => {
        calls.push({ url, options });
        if (broken) throw new Error('network down');
        const key = `${options.method} ${url.replace(/^https?:\/\/[^/]+/, '')}`;
        const { status = 200, body = null } = responses[key] || {};
        return { ok: status >= 200 && status < 300, status, json: async () => body };
    };
    return { fetchFn, calls };
}

module.exports = { fakeFetch };
