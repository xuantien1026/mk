// Matching the common colours, on the sets tab.
'use strict';

const { cmykKey, describeChange } = require('../../color/cmyk');
const { cssColor } = require('../../color/display_rgb');
const { nearestChartCode } = require('../../chart/nearest');
const { resolveColor, unresolvedMessage } = require('../../chart/lookup');
const { colorOf } = require('../../sets/color_set');
const { targetKey, shownTargets, targetIndex, matchedCount } = require('../state/common_colors');
const { escapeHtml, swatch } = require('./html');

const LARGE_CHANGE = 40;   // % on one ink: probably a wrong code

function targetText(target) {
    const large = nearestChartCode(target.cmyk, 'DEF'), small = nearestChartCode(target.cmyk, 'ABC');
    const cell = large.exact && small.exact ? 'Ô gốc' : 'Ô gần nhất';
    return `Thiết kế ${targetKey(target)}. ${cell}: ${large.code} (bảng lớn), ${small.code} (bảng nhỏ).`;
}

// What the typed code means for the target.
function codeText(target, code) {
    if (!code.trim()) return '';
    const color = resolveColor(code);
    if (!color) return unresolvedMessage(code);
    const isLarge = color.some((v, i) => Math.abs(v - target.cmyk[i]) > LARGE_CHANGE);
    return `Sẽ in ${cmykKey(color)} (${describeChange(target.cmyk, color)}).${isLarge ? ' Lệch khá lớn, hãy kiểm tra lại mã.' : ''}`;
}

function bothColors(target, color) {
    return `linear-gradient(90deg,${cssColor(target.cmyk)} 50%,${color ? cssColor(color) : 'transparent'} 50%)`;
}

function targetHtml(target, i, isCurrent, color) {
    return `<button type="button" data-target="${targetKey(target)}" aria-current="${isCurrent}"><i style="background:${bothColors(target, color)}"></i>`
        + `<span>${i + 1}. ${escapeHtml(target.name)}${color ? `<br>${cmykKey(color)}` : ''}</span></button>`;
}

// Everything about the target being matched; code: what is typed for it.
function commonView({ targetCount, target }, set, code) {
    const targets = shownTargets(targetCount), index = targetIndex(targets, target), current = targets[index];
    return {
        progress: `Đã so ${matchedCount(targets, set)} / ${targets.length} màu`,
        title: `${index + 1}. ${current.name}`, about: targetText(current), message: codeText(current, code),
        compare: swatch(current.cmyk) + swatch(resolveColor(code) || current.cmyk),
        isMatched: colorOf(set, targetKey(current)) !== null,
        list: targets.map((t, i) => targetHtml(t, i, i === index, colorOf(set, targetKey(t)))).join('')
    };
}

module.exports = { codeText, commonView };
