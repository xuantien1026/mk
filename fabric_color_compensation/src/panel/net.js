// Calls to the shared colour profile API on printop — see
// docs/fabric-color-shared-profile-plan.md (Phase 1) in the repo root. fetch is the
// browser fetch() the panel's webview provides; kept as a parameter, the way bridge.js
// takes `cep`, so tests can fake it. The machine needs WARP connected to reach
// op.xuongmaymk.vn at all — the same thing it already needs to use printop's own pages.
//
// BASE_URL points at production unless API_BASE_URL overrides it — read here so a plain
// `npm test`/`node --test` run still sees the real default, and substituted away entirely
// by esbuild's `define` at build time (see src/build/build.js), so a built panel.js never
// references `process` at all. Set API_BASE_URL before `npm run build` to test against
// staging or a local printop instead; see README.md.
'use strict';

const PRODUCTION_URL = 'https://op.xuongmaymk.vn/api';
const BASE_URL = process.env.API_BASE_URL || PRODUCTION_URL;
const NO_TOKEN = 'Chưa có mã truy cập — lấy mã ở trang tài khoản trên printop, mục "Mã truy cập cho Bù màu vải".';
const UNAUTHORIZED = 'Mã truy cập không đúng hoặc đã bị thu hồi. Hãy lấy mã mới trên printop.';
const FAILED = 'Không kết nối được tới máy chủ. Máy này đã bật WARP và nối mạng công ty chưa?';

async function post(fetchFn, token, path, body) {
    if (!token) throw new Error(NO_TOKEN);
    let response;
    try {
        response = await fetchFn(`${BASE_URL}${path}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify(body)
        });
    } catch {
        throw new Error(FAILED);
    }
    if (response.status === 401) throw new Error(UNAUTHORIZED);
    if (!response.ok) throw new Error(FAILED);
    return response.json();
}

// Push and pull in one round trip: see Api::SharedColorSetsController#sync (printop). Gives
// back every entry the shared set has afterward, not just the ones this push touched.
function syncSet(fetchFn, token, name, entries) {
    return post(fetchFn, token, `/shared_color_sets/${encodeURIComponent(name)}/sync`, { entries });
}

module.exports = { BASE_URL, NO_TOKEN, UNAUTHORIZED, FAILED, post, syncSet };
