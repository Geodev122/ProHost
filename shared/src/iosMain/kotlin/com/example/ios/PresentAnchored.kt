package com.example.ios

import kotlinx.cinterop.ExperimentalForeignApi
import kotlinx.cinterop.useContents
import platform.CoreGraphics.CGRectMake
import platform.UIKit.UIApplication
import platform.UIKit.UIViewController
import platform.UIKit.popoverPresentationController

/** The view controller on top of the window (the root's last presented one); null before the window exists. */
fun topViewController(): UIViewController? {
    var top = UIApplication.sharedApplication.keyWindow?.rootViewController ?: return null
    while (true) top = top.presentedViewController ?: break
    return top
}

/**
 * Presents [controller] over [top]. On iPad a share sheet opens as a popover, which needs an anchor: it opens in the middle of the
 * screen with no arrow (no single button opened it). iPhone ignores the anchor and slides the sheet up as before.
 */
@OptIn(ExperimentalForeignApi::class)
fun presentAnchored(top: UIViewController, controller: UIViewController) {
    controller.popoverPresentationController?.let { pop ->
        val view = top.view
        pop.sourceView = view
        pop.sourceRect = view.bounds.useContents { CGRectMake(size.width / 2, size.height / 2, 0.0, 0.0) }
        pop.permittedArrowDirections = 0uL
    }
    top.presentViewController(controller, animated = true, completion = null)
}
