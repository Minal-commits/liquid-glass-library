//
//  HybridGlassView.swift
//  NitroLiquidGlass
//
//  The Nitro side of <GlassView>: props land here on the main thread in one batch, and are
//  handed to the view once, in afterUpdate().
//

import NitroModules
import UIKit

final class HybridGlassView: HybridGlassViewSpec, RecyclableView {
  let view = GlassUIView()
  private var next = GlassUIView.Config()

  // MARK: Props

  var glassStyle: GlassStyle = .regular {
    didSet {
      switch glassStyle {
      case .clear: next.style = .clear
      case .prominent: next.style = .prominent
      default: next.style = .regular
      }
    }
  }

  var scheme: GlassScheme = .light {
    didSet { next.dark = scheme == .dark }
  }

  var cornerRadius: Double = -1 {
    didSet { next.cornerRadius = CGFloat(cornerRadius) }
  }

  var tintColor: Double? = nil {
    didSet { next.tint = tintColor.map(Self.color(argb:)) }
  }

  var tintAmount: Double = 0 {
    didSet { next.tintAmount = CGFloat(tintAmount) }
  }

  var blurAmount: Double = 40 {
    didSet { next.blur = CGFloat(blurAmount) }
  }

  var highlight: Double = 0.9 {
    didSet { next.highlight = CGFloat(highlight) }
  }

  var shade: Double = 0 {
    didSet { next.shade = CGFloat(shade) }
  }

  var touchLight: Double = 1 {
    didSet { next.touchLight = CGFloat(touchLight) }
  }

  var preferSystemGlass: Bool = true {
    didSet { next.preferSystem = preferSystemGlass }
  }

  var interactive: Bool = false {
    didSet { next.interactive = interactive }
  }

  /// Android only: iOS blurs whatever is behind the view on its own.
  var backdropId: String = ""

  // The refracting lens is drawn on Android 13+. iOS 26 bends light with the system glass;
  // the older-iOS fallback is a blur material, so these are accepted and not used there yet.
  var thickness: Double = 19.2
  var bezel: Double = 16
  var ior: Double = 1.5
  var dispersion: Double = 0.05
  var vibrancy: Double = 1
  /// Adaptive colour is measured on Android; iOS 26 system glass adapts its own content.
  var onToneChange: ((_ dark: Bool) -> Void)? = nil

  func afterUpdate() {
    view.config = next
  }

  // MARK: Methods (called on the JS thread)

  func touchDown(x: Double, y: Double) throws {
    let p = CGPoint(x: x, y: y)
    DispatchQueue.main.async { [weak view] in view?.touchDown(windowPoint: p) }
  }

  func touchMove(x: Double, y: Double) throws {
    let p = CGPoint(x: x, y: y)
    DispatchQueue.main.async { [weak view] in view?.touchMove(windowPoint: p) }
  }

  func touchUp() throws {
    DispatchQueue.main.async { [weak view] in view?.touchUp() }
  }

  /// Cut the glass to two capsules (the tab bar's drop and bubble). Called every frame while
  /// they move, so it only hops to the main thread.
  func setShape(shape: [Double]) throws {
    DispatchQueue.main.async { [weak view] in view?.setShape(shape) }
  }

  func prepareForRecycle() {
    view.prepareForRecycle()
  }

  // MARK: Helpers

  /// A processColor() value (0xAARRGGBB, possibly negative as a signed Int32) as a UIColor.
  private static func color(argb: Double) -> UIColor {
    let v = UInt32(truncatingIfNeeded: Int64(argb))
    return UIColor(
      red: CGFloat((v >> 16) & 0xFF) / 255,
      green: CGFloat((v >> 8) & 0xFF) / 255,
      blue: CGFloat(v & 0xFF) / 255,
      alpha: CGFloat((v >> 24) & 0xFF) / 255
    )
  }
}
