// A step-by-step log beside the panel, so that when Illustrator closes suddenly the last
// line says where. It has counts and types only, nothing of the design's content.

var logFolder = null;
var logFile = null;

function setLogFolder(folder) {
    logFolder = folder;
}

function writeLogLine(mode, text) {
    if (!logFile) return;
    try {
        logFile.encoding = 'UTF-8';
        if (!logFile.open(mode)) return;
        logFile.writeln(text);
        logFile.close();
    } catch (e) {
        logFile = null;   // the work matters more than its log
    }
}

// Starts a file over, with a first line.
function startLog(name, title) {
    logFile = logFolder ? new File(logFolder + '/' + name) : null;
    writeLogLine('w', title);
}

function logStep(text) {
    writeLogLine('a', text);
}
