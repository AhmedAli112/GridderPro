#target illustrator

var GridderProHost = (function () {
    var PREVIEW_LAYER_NAME = 'CF_PREVIEW_Gridder';
    var GROUP_PREFIX = 'CF/GridderPro – ';
    var MAX_LINES = 15000;
    var PREVIEW_STROKE_WIDTH = 0.15;
    var PREVIEW_GRAY = 70;

    var applyState = null;

    function toPt(value, unit) {
        var numeric = Number(value);
        if (!isFinite(numeric)) {
            return 0;
        }
        switch (unit) {
            case 'px':
            case 'pt':
                return numeric;
            case 'mm':
                return numeric * 72 / 25.4;
            case 'cm':
                return numeric * 72 / 2.54;
            case 'in':
                return numeric * 72;
            default:
                return numeric;
        }
    }

    function ensureLayer(doc, name) {
        var targetName = name && name.length ? name : 'CF Gridder Pro';
        var layer;
        try {
            layer = doc.layers.getByName(targetName);
        } catch (err) {
            layer = doc.layers.add();
            layer.name = targetName;
        }
        layer.visible = true;
        layer.locked = false;
        layer.printable = true;
        return layer;
    }

    function removeLayerIfExists(doc, name) {
        try {
            var layer = doc.layers.getByName(name);
            layer.locked = false;
            layer.remove();
        } catch (err) {
            // Ignore missing layer
        }
    }

    function ensurePreviewLayer(doc) {
        removeLayerIfExists(doc, PREVIEW_LAYER_NAME);
        var layer = doc.layers.add();
        layer.name = PREVIEW_LAYER_NAME;
        layer.visible = true;
        layer.locked = false;
        layer.printable = false;
        return layer;
    }

    function getDocumentUnits(doc) {
        var units = 'pt';
        switch (doc.rulerUnits) {
            case RulerUnits.Points:
                units = 'pt';
                break;
            case RulerUnits.Pixels:
                units = 'px';
                break;
            case RulerUnits.Millimeters:
                units = 'mm';
                break;
            case RulerUnits.Centimeters:
                units = 'cm';
                break;
            case RulerUnits.Inches:
                units = 'in';
                break;
            default:
                units = 'pt';
        }
        return units;
    }

    function getArtboardList(doc) {
        var list = [];
        for (var i = 0; i < doc.artboards.length; i += 1) {
            var ab = doc.artboards[i];
            var name = ab.name;
            if (!name || name === '') {
                name = 'Artboard ' + (i + 1);
            }
            list.push({ index: i, name: name });
        }
        return list;
    }

    function resolveArtboardIndices(doc, scope) {
        if (!scope) {
            return [];
        }
        if (scope.scope === 'all') {
            var all = [];
            for (var i = 0; i < doc.artboards.length; i += 1) {
                all.push(i);
            }
            return all;
        }
        if (scope.scope === 'selected' && Array.isArray(scope.indices) && scope.indices.length) {
            var valid = [];
            for (var j = 0; j < scope.indices.length; j += 1) {
                var idx = scope.indices[j];
                if (idx >= 0 && idx < doc.artboards.length) {
                    valid.push(idx);
                }
            }
            return valid;
        }
        return [doc.artboards.getActiveArtboardIndex()];
    }

    function createGrayColor(gray) {
        var color = new GrayColor();
        color.gray = gray;
        return color;
    }

    function ensureLineBudget(context) {
        context.lineCount += 1;
        if (context.lineCount > context.maxLines) {
            throw new Error('Too many lines. Increase spacing or reduce repeats.');
        }
    }

    function drawLine(group, a, b, context) {
        ensureLineBudget(context);
        var path = group.pathItems.add();
        path.stroked = true;
        path.filled = false;
        path.setEntirePath([
            [a[0], a[1]],
            [b[0], b[1]]
        ]);
        path.strokeWidth = context.stroke.widthPt;
        path.strokeColor = createGrayColor(context.stroke.gray);
        path.opacity = context.stroke.opacity;
        path.strokeCap = StrokeCap.BUTTENDCAP;
        if (context.convertToGuides) {
            path.guides = true;
            path.stroked = false;
        }
        return path;
    }

    function degToRad(deg) {
        return deg * Math.PI / 180;
    }

    function drawIsometricFamily(group, rect, spacingPt, context, angleDeg) {
        var left = rect[0];
        var top = rect[1];
        var right = rect[2];
        var bottom = rect[3];
        var width = right - left;
        var height = top - bottom;
        var diag = Math.sqrt(width * width + height * height);
        var halfLength = diag * 0.8 * 2; // 1.6x diagonal for safe coverage

        var angle = degToRad(angleDeg);
        var dirX = Math.cos(angle);
        var dirY = Math.sin(angle);
        var normalX = -dirY;
        var normalY = dirX;

        var corners = [
            [left, top],
            [right, top],
            [right, bottom],
            [left, bottom]
        ];

        // Project the artboard rectangle onto the normal to obtain the range of offsets.
        var minP = Number.POSITIVE_INFINITY;
        var maxP = Number.NEGATIVE_INFINITY;
        for (var i = 0; i < corners.length; i += 1) {
            var corner = corners[i];
            var projection = corner[0] * normalX + corner[1] * normalY;
            if (projection < minP) {
                minP = projection;
            }
            if (projection > maxP) {
                maxP = projection;
            }
        }

        var padding = spacingPt * 5;
        var start = minP - padding;
        var end = maxP + padding;
        if (!isFinite(start) || !isFinite(end) || spacingPt <= 0) {
            return;
        }
        var first = Math.floor(start / spacingPt) * spacingPt;
        // Step along the normal axis in spacing-sized increments, then extend each
        // line along the direction vector by 1.6× the diagonal for complete coverage.
        for (var p = first; p <= end + spacingPt; p += spacingPt) {
            var baseX = normalX * p;
            var baseY = normalY * p;
            var ax = baseX - dirX * halfLength;
            var ay = baseY - dirY * halfLength;
            var bx = baseX + dirX * halfLength;
            var by = baseY + dirY * halfLength;
            drawLine(group, [ax, ay], [bx, by], context);
        }
    }

    function drawIsometric(group, rect, payload, context) {
        if (!payload.isometric) {
            return;
        }
        var spacingPt = toPt(payload.isometric.spacing, payload.units);
        if (spacingPt <= 0) {
            throw new Error('Spacing must be greater than zero.');
        }
        // Each family shares the same spacing; we reuse the projection math for every angle.
        if (payload.isometric.include.deg0) {
            drawIsometricFamily(group, rect, spacingPt, context, 0);
        }
        if (payload.isometric.include.deg30) {
            drawIsometricFamily(group, rect, spacingPt, context, 30);
        }
        if (payload.isometric.include.deg150) {
            drawIsometricFamily(group, rect, spacingPt, context, 150);
        }
    }

    function parseSequence(payload) {
        if (payload.ratio.sequence === 'fibonacci') {
            return [1, 1, 2, 3, 5];
        }
        var values = [];
        if (payload.ratio.custom && payload.ratio.custom.length) {
            var parts = payload.ratio.custom.split(',');
            for (var i = 0; i < parts.length; i += 1) {
                var value = parseFloat(parts[i]);
                if (isFinite(value) && value > 0) {
                    values.push(value);
                }
            }
        }
        if (!values.length) {
            values.push(1);
        }
        return values;
    }

    function buildRepeatedSequence(base, repeats) {
        var result = [];
        for (var i = 0; i < repeats; i += 1) {
            for (var j = 0; j < base.length; j += 1) {
                result.push(base[j]);
            }
        }
        return result;
    }

    function drawRatio(group, rect, payload, context) {
        if (!payload.ratio) {
            return;
        }
        var left = rect[0];
        var top = rect[1];
        var right = rect[2];
        var bottom = rect[3];
        var width = right - left;
        var height = top - bottom;
        var baseSeq = parseSequence(payload);
        var repeatsX = parseInt(payload.ratio.repeatsX, 10);
        var repeatsY = parseInt(payload.ratio.repeatsY, 10);
        if (!isFinite(repeatsX) || repeatsX < 1) {
            repeatsX = 1;
        }
        if (!isFinite(repeatsY) || repeatsY < 1) {
            repeatsY = 1;
        }
        var seqX = buildRepeatedSequence(baseSeq, repeatsX);
        var seqY = buildRepeatedSequence(baseSeq, repeatsY);

        // Normalize sequence sums to the artboard dimensions so the accumulated ratios
        // translate directly into column and row boundaries.
        var sumX = 0;
        for (var i = 0; i < seqX.length; i += 1) {
            sumX += seqX[i];
        }
        var sumY = 0;
        for (var j = 0; j < seqY.length; j += 1) {
            sumY += seqY[j];
        }
        if (sumX <= 0 || sumY <= 0) {
            return;
        }
        var scaleX = width / sumX;
        var scaleY = height / sumY;

        var xPos = left;
        for (var ix = 0; ix < seqX.length - 1; ix += 1) {
            xPos += seqX[ix] * scaleX;
            drawLine(group, [xPos, top], [xPos, bottom], context);
        }

        var yPos = top;
        for (var iy = 0; iy < seqY.length - 1; iy += 1) {
            yPos -= seqY[iy] * scaleY;
            drawLine(group, [left, yPos], [right, yPos], context);
        }
    }

    function iterateArtboards(doc, indices, payload, group, context) {
        for (var i = 0; i < indices.length; i += 1) {
            var abIndex = indices[i];
            var rect = doc.artboards[abIndex].artboardRect;
            if (payload.system === 'ratio') {
                drawRatio(group, rect, payload, context);
            } else {
                drawIsometric(group, rect, payload, context);
            }
        }
    }

    function docInfo() {
        if (!app.documents.length) {
            return JSON.stringify({
                artboards: [],
                activeArtboard: 0,
                units: 'pt'
            });
        }
        var doc = app.activeDocument;
        return JSON.stringify({
            artboards: getArtboardList(doc),
            activeArtboard: doc.artboards.getActiveArtboardIndex(),
            units: getDocumentUnits(doc)
        });
    }

    function preview(jsonString) {
        if (!app.documents.length) {
            return 'ERROR:Open a document to preview.';
        }
        var doc = app.activeDocument;
        var payload;
        try {
            payload = JSON.parse(jsonString);
        } catch (err) {
            return 'ERROR:Invalid preview payload.';
        }

        var indices = resolveArtboardIndices(doc, payload.artboards);
        if (!indices.length) {
            return 'ERROR:No artboards to preview.';
        }

        var previewLayer = ensurePreviewLayer(doc);
        var group = previewLayer.groupItems.add();
        group.name = 'CF Preview';

        var context = {
            stroke: {
                widthPt: PREVIEW_STROKE_WIDTH,
                gray: PREVIEW_GRAY,
                opacity: 60
            },
            convertToGuides: false,
            lineCount: 0,
            maxLines: MAX_LINES
        };

        try {
            iterateArtboards(doc, indices, payload, group, context);
        } catch (err) {
            removeLayerIfExists(doc, PREVIEW_LAYER_NAME);
            return 'ERROR:' + err.message;
        }

        return 'PREVIEW';
    }

    function uniqueGroupName(layer, baseName) {
        var name = baseName;
        var suffix = 1;
        while (true) {
            try {
                layer.groupItems.getByName(name);
                name = baseName + ' ' + suffix;
                suffix += 1;
            } catch (err) {
                break;
            }
        }
        return name;
    }

    function performApply() {
        if (!applyState) {
            return;
        }
        var doc = applyState.doc;
        var payload = applyState.payload;
        var indices = applyState.indices;
        clearPreviewLayer(doc);
        var layer = ensureLayer(doc, payload.constructionLayer);
        var systemLabel = payload.system === 'ratio' ? 'Ratio' : 'Isometric';
        var groupName = uniqueGroupName(layer, GROUP_PREFIX + systemLabel);
        var group = layer.groupItems.add();
        group.name = groupName;

        var strokeWidth = Number(payload.strokeWidthPt);
        if (!isFinite(strokeWidth) || strokeWidth < 0) {
            strokeWidth = 0.25;
        }
        var context = {
            stroke: {
                widthPt: strokeWidth,
                gray: payload.convertToGuides ? 50 : 20,
                opacity: 100
            },
            convertToGuides: !!payload.convertToGuides,
            lineCount: 0,
            maxLines: MAX_LINES
        };

        try {
            iterateArtboards(doc, indices, payload, group, context);
            try {
                group.note = JSON.stringify(payload);
            } catch (errNote) {
                // Ignore note errors
            }
        } catch (err) {
            try {
                group.remove();
            } catch (removeErr) {
                // ignore
            }
            throw err;
        }
    }

    function apply(jsonString) {
        if (!app.documents.length) {
            return 'ERROR:Open a document to apply a grid.';
        }
        var doc = app.activeDocument;
        var payload;
        try {
            payload = JSON.parse(jsonString);
        } catch (err) {
            return 'ERROR:Invalid apply payload.';
        }
        var indices = resolveArtboardIndices(doc, payload.artboards);
        if (!indices.length) {
            return 'ERROR:No artboards specified.';
        }
        applyState = {
            doc: doc,
            payload: payload,
            indices: indices
        };
        var result = 'APPLIED';
        try {
            if (typeof doc.suspendHistory === 'function') {
                doc.suspendHistory('Gridder Pro Apply', 'GridderProHost.__apply()');
            } else {
                GridderProHost.__apply();
            }
        } catch (err) {
            result = 'ERROR:' + err.message;
        }
        applyState = null;
        return result;
    }

    function clearPreviewLayer(doc) {
        removeLayerIfExists(doc, PREVIEW_LAYER_NAME);
    }

    function clearPreview() {
        if (!app.documents.length) {
            return 'CLEARED';
        }
        clearPreviewLayer(app.activeDocument);
        return 'CLEARED';
    }

    return {
        docInfo: docInfo,
        preview: preview,
        apply: apply,
        clearPreview: clearPreview,
        __apply: performApply
    };
})();

function HOST_DocInfo() {
    try {
        return GridderProHost.docInfo();
    } catch (err) {
        return 'ERROR:' + err.message;
    }
}

function HOST_Preview(jsonString) {
    try {
        return GridderProHost.preview(jsonString);
    } catch (err) {
        return 'ERROR:' + err.message;
    }
}

function HOST_Apply(jsonString) {
    try {
        return GridderProHost.apply(jsonString);
    } catch (err) {
        return 'ERROR:' + err.message;
    }
}

function HOST_ClearPreview() {
    try {
        return GridderProHost.clearPreview();
    } catch (err) {
        return 'ERROR:' + err.message;
    }
}
