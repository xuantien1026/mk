// Unlocking what has to change, only while it changes.

function isContainer(parent) {
    return Boolean(parent) && parent.typename !== 'Document' && parent.typename !== 'Application';
}

// Whether an item, or a group or layer it is in, is locked or hidden.
function isOutOfReach(item) {
    for (var it = item; isContainer(it); it = it.parent) if (it.locked || it.hidden) return true;
    return false;
}

// Unlocks one item or layer and adds it to `unlocked`; false when it was not locked.
function unlockOne(item, unlocked) {
    try {
        if (!item.locked) return false;
        item.locked = false;
        unlocked.push(item);
        return true;
    } catch (e) {
        return false;   // some parents cannot be asked
    }
}

// Unlocks an item and the groups and layers it is in. Whether any was locked.
function unlockWithParents(item, unlocked) {
    var any = false;
    for (var it = item; isContainer(it); it = it.parent) any = unlockOne(it, unlocked) || any;
    return any;
}

// Locks them again, the outer ones last to be unlocked first.
function relock(unlocked) {
    for (var i = unlocked.length - 1; i >= 0; i--) {
        try { unlocked[i].locked = true; } catch (e) { logStep('khong khoa lai duoc: ' + e.message); }
    }
}
