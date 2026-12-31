// How the panel's commands run and answer. Both directions are URI-encoded JSON, because
// Vietnamese text does not survive the trip between the panel and Illustrator otherwise.

function encodeReply(reply) {
    return encodeURIComponent(toJSON(reply));
}

// Calls command with the panel's arguments (an encoded JSON array). An error becomes a
// reply too, so the panel can show its message.
function runCommand(command, encodedArgs) {
    try {
        var args = parseJSON(decodeURIComponent(encodedArgs));
        return encodeReply({ ok: true, value: command.apply(null, args) });
    } catch (e) {
        return encodeReply({ ok: false, error: e.message });
    }
}
