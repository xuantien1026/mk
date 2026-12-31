// Carrying out the planned changes.

function changeApplier(kind) {
    switch (kind) {
        case 'path': return applyPath;
        case 'appearance': return applyAppearance;
        case 'text': return applyText;
        case 'gradient': return applyGradient;
        default: return applyTextGradient;
    }
}

// Applies a change; when that fails on something locked, unlocks it and tries again.
function applyChange(context, change) {
    var apply = changeApplier(change.use.kind);
    try {
        apply(context, change);
    } catch (e) {
        if (!unlockWithParents(change.use.item, context.unlocked)) throw e;
        apply(context, change);
    }
}

// { items, failed }: how many items changed, and how many changes did not work.
function applyChanges(context, changes) {
    var changedIds = {}, items = 0, failed = 0;
    for (var i = 0; i < changes.length; i++) {
        var use = changes[i].use;
        logStep(i + ' ' + use.item.typename + ' ' + use.kind + ' ' + use.property);
        try {
            applyChange(context, changes[i]);
            if (!changedIds[use.id]) items++;
            changedIds[use.id] = true;
        } catch (e) {
            failed++;
            logStep('  loi: ' + e.message);
        }
    }
    return { items: items, failed: failed };
}
