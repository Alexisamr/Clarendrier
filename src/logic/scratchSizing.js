/**
 * Pure responsive sizing math for scratch cards across portrait and landscape cards
 * in both portrait (primary phone mode) and landscape viewports.
 */

export function parseAspectRatio(aspectRatio) {
    if (typeof aspectRatio === 'number' && Number.isFinite(aspectRatio) && aspectRatio > 0) {
        return aspectRatio;
    }
    if (typeof aspectRatio === 'string') {
        const parts = aspectRatio.split('/').map((n) => parseFloat(n.trim()));
        if (parts.length === 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1]) && parts[0] > 0 && parts[1] > 0) {
            return parts[0] / parts[1];
        }
        const single = parseFloat(aspectRatio);
        if (Number.isFinite(single) && single > 0) {
            return single;
        }
    }
    return 0.75; // default 3 / 4
}

export function computeScratchViewportBox({
    stageWidth,
    stageHeight,
    aspectRatio,
    hasTabs = true,
    hasCaption = false
}) {
    const ratio = parseAspectRatio(aspectRatio);

    // Stage horizontal padding (10px * 2 = 20) + card padding/border (8px * 2 + 3px = 19)
    const maxDesktopWidth = stageWidth > stageHeight ? 540 : 460;
    const availW = Math.max(180, Math.min(maxDesktopWidth, stageWidth - 39));

    // Vertical budget reserved for tabs, card footer/padding, done CTA button, and optional caption
    const isShortLandscape = stageHeight < 480;
    const tabsOverhead = hasTabs ? (isShortLandscape ? 38 : 44) : 0;
    const cardOverhead = isShortLandscape ? 38 : 48; // padding + footer line
    const doneBtnOverhead = isShortLandscape ? 40 : 58; // reserve space so done CTA stays in view
    const captionOverhead = hasCaption ? (isShortLandscape ? 48 : 64) : 0;
    const stagePaddingAndMargin = isShortLandscape ? 16 : 32;

    const availH = Math.max(
        140,
        stageHeight - tabsOverhead - cardOverhead - doneBtnOverhead - captionOverhead - stagePaddingAndMargin
    );

    let width = availW;
    let height = width / ratio;

    if (height > availH) {
        height = availH;
        width = height * ratio;
    }

    return {
        width: Math.round(width),
        height: Math.round(height),
        ratio
    };
}
