//
//  GlassUIView.swift
//  NitroLiquidGlass
//
//  The glass surface. On iOS 26+ it hosts the system UIGlassEffect; on older iOS it draws the
//  glass itself from Core Animation layers (blur material, tint, rim light, touch light), so
//  everything is composited by the render server and nothing is redrawn on the CPU per frame.
//

import UIKit

final class GlassUIView: UIView {
  enum Style: Equatable { case regular, clear, prominent }

  struct Config: Equatable {
    var style: Style = .regular
    var dark = false
    /// points; negative = capsule
    var cornerRadius: CGFloat = -1
    var tint: UIColor? = nil
    var tintAmount: CGFloat = 0
    /// 0 … 100
    var blur: CGFloat = 40
    var highlight: CGFloat = 0.9
    var shade: CGFloat = 0
    var touchLight: CGFloat = 1
    var preferSystem = true
    var interactive = false
  }

  /// Set it as a whole (after a batch of prop changes); only what changed is re-applied.
  var config = Config() {
    didSet { if config != oldValue { apply() } }
  }

  /// The system Liquid Glass can be used: built with the iOS 26 SDK and running on iOS 26+.
  static let systemGlassAvailable: Bool = {
    #if compiler(>=6.2)
      if #available(iOS 26.0, *) { return true }
    #endif
    return false
  }()

  private let effectView = UIVisualEffectView(effect: nil)
  private let washLayer = CALayer()
  private let tintLayer = CALayer()
  private let shadeLayer = CALayer()
  private let sheenLayer = CAGradientLayer()
  private let bandLayer = CAGradientLayer()
  private let bandMask = CAShapeLayer()
  private let rimLayer = CAGradientLayer()
  private let rimMask = CAShapeLayer()
  private let lightLayer = CAGradientLayer()

  // liquid shape: two capsules instead of the rounded box (see setShape)
  private var shape: [CGFloat]? = nil
  private let shapeLayer = CAShapeLayer()
  /// holds the drawn layers, so the shape can mask them without masking the effect view's ancestor
  private let overlay = CALayer()
  private let shapeView = ShapeMaskView()

  private var usingSystem = false
  private var lastSize = CGSize.zero
  private var lastRadius: CGFloat = -1
  private var lightOn = false

  override init(frame: CGRect) {
    super.init(frame: frame)
    // touches fall through to the React view that holds the glass and its children
    isUserInteractionEnabled = false
    effectView.isUserInteractionEnabled = false
    addSubview(effectView)
    shapeLayer.actions = Self.noActions
    overlay.actions = Self.noActions
    layer.addSublayer(overlay)

    for l in [washLayer, tintLayer, shadeLayer] as [CALayer] {
      l.actions = Self.noActions
      overlay.addSublayer(l)
    }

    sheenLayer.startPoint = CGPoint(x: 0.5, y: 0)
    sheenLayer.endPoint = CGPoint(x: 0.5, y: 1)
    sheenLayer.locations = [0, 0.45]

    // light from the top left: bright near rim, dark sides, a faint glow on the far rim
    for (g, mask, width) in [(bandLayer, bandMask, CGFloat(3)), (rimLayer, rimMask, CGFloat(1))] {
      g.startPoint = CGPoint(x: 0, y: 0)
      g.endPoint = CGPoint(x: 1, y: 1)
      g.locations = [0, 0.3, 0.7, 1]
      mask.fillColor = nil
      mask.strokeColor = UIColor.black.cgColor
      mask.lineWidth = width
      mask.actions = Self.noActions
      g.mask = mask
    }
    bandLayer.opacity = 0.35

    lightLayer.type = .radial
    lightLayer.startPoint = CGPoint(x: 0.5, y: 0.5)
    lightLayer.endPoint = CGPoint(x: 1, y: 1)
    lightLayer.colors = [
      UIColor(white: 1, alpha: 0.42).cgColor,
      UIColor(white: 1, alpha: 0.14).cgColor,
      UIColor(white: 1, alpha: 0).cgColor,
    ]
    lightLayer.locations = [0, 0.45, 1]
    lightLayer.opacity = 0

    for l in [sheenLayer, bandLayer, rimLayer, lightLayer] as [CALayer] {
      l.actions = Self.noActions
      overlay.addSublayer(l)
    }
    apply()
  }

  required init?(coder: NSCoder) {
    fatalError("init(coder:) is not supported")
  }

  private static let noActions: [String: CAAction] = [
    "position": NSNull(), "bounds": NSNull(), "frame": NSNull(), "path": NSNull(),
    "backgroundColor": NSNull(), "colors": NSNull(), "opacity": NSNull(), "hidden": NSNull(),
  ]

  private var radius: CGFloat {
    let half = min(bounds.width, bounds.height) / 2
    return config.cornerRadius < 0 ? half : min(config.cornerRadius, half)
  }

  // MARK: Layout

  override func layoutSubviews() {
    super.layoutSubviews()
    let r = radius
    guard bounds.size != lastSize || r != lastRadius else { return }
    lastSize = bounds.size
    lastRadius = r

    CATransaction.begin()
    CATransaction.setDisableActions(true)
    layer.cornerRadius = r
    layer.cornerCurve = .continuous
    effectView.frame = bounds
    overlay.frame = bounds
    effectView.layer.cornerRadius = r
    effectView.layer.cornerCurve = .continuous
    effectView.clipsToBounds = !usingSystem
    for l in [washLayer, tintLayer, shadeLayer, sheenLayer, bandLayer, rimLayer] as [CALayer] {
      l.frame = bounds
    }
    bandMask.frame = bounds
    rimMask.frame = bounds
    bandMask.path = UIBezierPath(roundedRect: bounds.insetBy(dx: 1.5, dy: 1.5), cornerRadius: max(0, r - 1.5)).cgPath
    rimMask.path = UIBezierPath(roundedRect: bounds.insetBy(dx: 0.5, dy: 0.5), cornerRadius: max(0, r - 0.5)).cgPath
    CATransaction.commit()
    applyShape()
  }

  // MARK: Liquid shape

  /// [ax, ay, aw, ah, bx, by, bw, bh, k] in points: the glass is cut to two capsules. Fewer than
  /// 9 values goes back to the rounded box. (Android blends the two with a smooth minimum; here
  /// they are a plain union, which is what the eye sees once they're apart.)
  func setShape(_ values: [Double]) {
    shape = values.count >= 9 ? values.map { CGFloat($0) } : nil
    applyShape()
  }

  private func applyShape() {
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    defer { CATransaction.commit() }

    // the rim light follows the rounded box, so it only shows without a shape
    for l in [sheenLayer, bandLayer, rimLayer] as [CALayer] {
      l.isHidden = usingSystem || shape != nil
    }

    guard let s = shape else {
      if overlay.mask === shapeLayer { overlay.mask = nil }
      if effectView.mask === shapeView { effectView.mask = nil }
      return
    }
    let path = UIBezierPath()
    for i in 0..<2 {
      let r = CGRect(x: s[i * 4], y: s[i * 4 + 1], width: s[i * 4 + 2], height: s[i * 4 + 3])
      if r.width > 0, r.height > 0 {
        path.append(UIBezierPath(roundedRect: r, cornerRadius: min(r.width, r.height) / 2))
      }
    }
    shapeLayer.frame = bounds
    shapeLayer.path = path.cgPath
    shapeView.frame = bounds
    shapeView.shapeLayer.path = path.cgPath

    // a mask on a visual effect view's ancestor breaks the effect, so the effect view and the
    // drawn layers are masked separately
    if overlay.mask !== shapeLayer { overlay.mask = shapeLayer }
    if effectView.mask !== shapeView { effectView.mask = shapeView }
  }

  // MARK: Appearance

  private func apply() {
    let c = config
    let system = c.preferSystem && Self.systemGlassAvailable
    usingSystem = system

    CATransaction.begin()
    CATransaction.setDisableActions(true)
    UIView.performWithoutAnimation {
      if system {
        applySystemGlass(c)
      } else {
        effectView.effect = c.blur > 0 ? UIBlurEffect(style: material(c)) : nil
      }
    }

    // the drawn layers only show when the system glass doesn't
    for l in [washLayer, tintLayer, shadeLayer] as [CALayer] {
      l.isHidden = system
    }
    layer.masksToBounds = !system
    effectView.clipsToBounds = !system
    isUserInteractionEnabled = system && c.interactive
    effectView.isUserInteractionEnabled = system && c.interactive

    if !system {
      if c.blur > 0 {
        let washAlpha: CGFloat = c.style == .clear ? 0.03 : (c.dark ? 0.06 : 0.14)
        washLayer.backgroundColor = UIColor(white: 1, alpha: washAlpha).cgColor
      } else {
        // no blur: keep the glass legible with a frosted fill instead
        let a: CGFloat = c.style == .clear ? 0.25 : 0.7
        washLayer.backgroundColor = (c.dark
          ? UIColor(red: 0.11, green: 0.11, blue: 0.12, alpha: a)
          : UIColor(white: 0.97, alpha: a)).cgColor
      }

      if let t = c.tint, c.tintAmount > 0 {
        tintLayer.backgroundColor = t.withAlphaComponent(1).cgColor
        tintLayer.opacity = Float(min(1, c.tintAmount))
      } else {
        tintLayer.opacity = 0
      }
      shadeLayer.backgroundColor = UIColor.black.cgColor
      shadeLayer.opacity = Float(max(0, min(0.6, c.shade)))

      let s = max(0, min(1.5, c.highlight * (c.style == .clear ? 0.8 : 1)))
      let w = { (a: CGFloat) in UIColor(white: 1, alpha: min(1, a * s)).cgColor }
      sheenLayer.colors = [w(0.16), w(0)]
      let rim = [w(0.95), w(0.18), w(0.1), w(0.55)]
      rimLayer.colors = rim
      bandLayer.colors = rim
    }
    CATransaction.commit()

    if system || c.touchLight <= 0 { setLight(on: false, animated: false) }
    lastSize = .zero // corner handling differs between modes
    setNeedsLayout()
    applyShape()
  }

  private func material(_ c: Config) -> UIBlurEffect.Style {
    switch c.blur {
    case ..<25: return c.dark ? .systemUltraThinMaterialDark : .systemUltraThinMaterialLight
    case ..<50: return c.dark ? .systemThinMaterialDark : .systemThinMaterialLight
    case ..<75: return c.dark ? .systemMaterialDark : .systemMaterialLight
    default: return c.dark ? .systemThickMaterialDark : .systemThickMaterialLight
    }
  }

  private func applySystemGlass(_ c: Config) {
    #if compiler(>=6.2)
      if #available(iOS 26.0, *) {
        let effect = UIGlassEffect(style: c.style == .clear ? .clear : .regular)
        if c.style == .prominent {
          effect.tintColor = (c.tint ?? .systemBlue).withAlphaComponent(1)
        } else if let t = c.tint, c.tintAmount > 0 {
          effect.tintColor = t.withAlphaComponent(min(1, c.tintAmount))
        }
        effect.isInteractive = c.interactive
        effectView.effect = effect
        overrideUserInterfaceStyle = c.dark ? .dark : .light
      }
    #endif
  }

  // MARK: Touch light

  /// (x, y) in window coordinates: React Native's pageX / pageY for a full-screen root view.
  func touchDown(windowPoint: CGPoint) {
    guard !usingSystem, config.touchLight > 0, bounds.width > 0 else { return }
    let r = max(46, min(130, min(bounds.width, bounds.height) * 1.6))
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    lightLayer.bounds = CGRect(x: 0, y: 0, width: r * 2, height: r * 2)
    lightLayer.position = convert(windowPoint, from: nil)
    CATransaction.commit()
    setLight(on: true, animated: true)
  }

  func touchMove(windowPoint: CGPoint) {
    guard lightOn else { return }
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    lightLayer.position = convert(windowPoint, from: nil)
    CATransaction.commit()
  }

  func touchUp() {
    setLight(on: false, animated: true)
  }

  private func setLight(on: Bool, animated: Bool) {
    lightOn = on
    let target: Float = on ? Float(min(1, config.touchLight)) : 0
    let current = lightLayer.presentation()?.opacity ?? lightLayer.opacity
    lightLayer.removeAnimation(forKey: "fade")
    lightLayer.opacity = target
    guard animated, current != target else { return }
    let a = CABasicAnimation(keyPath: "opacity")
    a.fromValue = current
    a.toValue = target
    a.duration = on ? 0.14 : 0.52
    a.timingFunction = CAMediaTimingFunction(name: on ? .easeOut : .easeInEaseOut)
    lightLayer.add(a, forKey: "fade")
  }

  func prepareForRecycle() {
    setLight(on: false, animated: false)
    shape = nil
    applyShape()
  }
}

/// A view whose layer is a shape: UIVisualEffectView takes its mask as a view.
private final class ShapeMaskView: UIView {
  override class var layerClass: AnyClass { CAShapeLayer.self }
  var shapeLayer: CAShapeLayer { layer as! CAShapeLayer }

  override init(frame: CGRect) {
    super.init(frame: frame)
    shapeLayer.fillColor = UIColor.black.cgColor
    shapeLayer.actions = ["path": NSNull(), "position": NSNull(), "bounds": NSNull()]
  }

  required init?(coder: NSCoder) {
    fatalError("init(coder:) is not supported")
  }
}
