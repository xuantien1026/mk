// Calls to the shared colour profile API on printop — see
// docs/fabric-color-shared-profile-plan.md (Phase 1) in the repo root. fetch is the
// browser fetch() the panel's webview provides; kept as a parameter, the way bridge.js
// takes `cep`, so tests can fake it. The machine needs WARP connected to reach
// op.xuongmaymk.vn at all — the same thing it already needs to use printop's own pages.
'use strict';

const BASE_URL = 'https://op.xuongmaymk.vn/api';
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
