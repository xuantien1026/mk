// Text as outlines (Illustrator's createOutline()).
'use strict';

const { commandsToPath } = require('./glyph_path');

// The outline of `text` set at font size 1 (1 em = 1 pt), y up, starting at the
// origin on the baseline.
function textPath(font, text) {
    return commandsToPath(font.getPath(text, 0, 0, 1).commands);
}

module.exports = { textPath };
