package com.margelo.nitro.liquidglass

import android.animation.ValueAnimator
import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Matrix
import android.graphics.Outline
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RadialGradient
import android.graphics.Rect
import android.graphics.RenderEffect
import android.graphics.RenderNode
import android.graphics.RuntimeShader
import android.graphics.Shader
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.view.PixelCopy
import android.view.View
import android.view.ViewGroup
import android.view.ViewOutlineProvider
import android.view.ViewTreeObserver
import android.view.animation.DecelerateInterpolator
import androidx.annotation.RequiresApi
import com.facebook.react.bridge.ReactContext
import com.facebook.react.uimanager.RootView
import java.lang.ref.WeakReference
import kotlin.math.ceil
import kotlin.math.max
import kotlin.math.min

/**
 * The glass surface on Android.
 *
 * Android 13+ (API 33): Liquid Glass. The <GlassBackdrop> is recorded into a RenderNode (its
 * children are already display lists, so this is a cheap replay) and drawn through one AGSL
 * shader that works like a slab of glass lying on the screen:
 *   - the rim is a curved bezel. For each pixel on it, a ray is sent straight down, bent with
 *     Snell's law where it meets the curve, and followed through the glass; how far it lands
 *     from where it started is how far that pixel samples the backdrop from. The flat middle
 *     doesn't bend anything; the rim magnifies and bends, which is what the eye reads as glass.
 *   - red, green and blue bend by slightly different amounts: the faint rainbow at the rim.
 *   - a specular highlight from the same surface normals, a touch light, tint and shade.
 *   - the shape is a signed distance field, so two capsules can be blended with a smooth
 *     minimum (setShape) and melt into one piece of glass, like Apple's GlassEffectContainer.
 * A light blur (RenderEffect) runs before the lens.
 *
 * Android 12: a GPU blur of the backdrop, a rim light and a sheen (frosted glass).
 * Older, or with nothing to blur: a frosted fill.
 *
 * Nothing allocates per frame except the RenderEffect handed to the RenderThread.
 */
@SuppressLint("ViewConstructor")
class GlassAndroidView(context: Context) : View(context) {

  data class Config(
    val style: GlassStyle = GlassStyle.REGULAR,
    val dark: Boolean = false,
    /** dp; negative = capsule */
    val cornerRadius: Float = -1f,
    val tint: Int? = null,
    val tintAmount: Float = 0f,
    /** 0 … 100 */
    val blur: Float = 40f,
    val highlight: Float = 0.9f,
    val shade: Float = 0f,
    val touchLight: Float = 1f,
    val backdropId: String = "",
    /** dp, glass height at the rim; 0 = no lens */
    val thickness: Float = 19.2f,
    /** dp, width of the curved rim */
    val bezel: Float = 16f,
    val ior: Float = 1.5f,
    val dispersion: Float = 0.05f,
    val vibrancy: Float = 1f,
  )

  var config = Config()
    set(value) {
      if (value == field) return
      val backdropChanged = value.backdropId != field.backdropId
      field = value
      if (backdropChanged) {
        backdrop = null
        lastSearch = 0L
      }
      rebuildPaints()
      invalidateOutline()
      invalidate()
    }

  private val density = resources.displayMetrics.density

  private val washPaint = Paint()
  private val tintPaint = Paint()
  private val shadePaint = Paint()
  private val sheenPaint = Paint(Paint.ANTI_ALIAS_FLAG)
  private val rimPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE }
  private val bandPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE }
  private val lightPaint = Paint(Paint.ANTI_ALIAS_FLAG)
  private val lightMatrix = Matrix()

  // liquid shape: [ax, ay, aw, ah, bx, by, bw, bh, k] in dp, or null for the rounded box
  private var shape: FloatArray? = null
  private val shapePath = Path()

  // touch light
  private var lightX = 0f
  private var lightY = 0f
  private var lightRadius = 0f
  private var lightAlpha = 0f
  private var lightAnimator: ValueAnimator? = null

  // backdrop
  // a RenderNode (API 29+), typed loosely so older devices never load the class
  private var node: Any? = null
  private var appliedBlurRadius = -1f
  private var backdrop: WeakReference<View>? = null
  private var lastSearch = 0L
  private var lastDx = Int.MIN_VALUE
  private var lastDy = Int.MIN_VALUE
  private val locSelf = IntArray(2)
  private val locOther = IntArray(2)
  private val visible = Rect()

  init {
    setWillNotDraw(false)
    importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS
    outlineProvider = object : ViewOutlineProvider() {
      override fun getOutline(view: View, outline: Outline) {
        if (shape != null) outline.setRect(0, 0, view.width, view.height)
        else outline.setRoundRect(0, 0, view.width, view.height, radiusPx())
      }
    }
    clipToOutline = true
    rebuildPaints()
  }

  private fun radiusPx(): Float {
    val half = min(width, height) / 2f
    return if (config.cornerRadius < 0) half else min(config.cornerRadius * density, half)
  }

  /** Two capsules blended into one: see setShape in the spec. Empty = the rounded box. */
  fun setShape(s: FloatArray) {
    val next = if (s.size >= 9) s else null
    val modeChanged = (next == null) != (shape == null)
    shape = next
    if (modeChanged) {
      clipToOutline = next == null
      invalidateOutline()
    }
    invalidate()
  }

  // ---------------------------------------------------------------- paints

  private fun white(a: Float) = Color.argb((a.coerceIn(0f, 1f) * 255).toInt(), 255, 255, 255)

  private fun washAlpha() = when {
    config.style == GlassStyle.CLEAR -> 0.03f
    config.dark -> 0.06f
    else -> 0.12f
  }

  private fun rebuildPaints() {
    val c = config
    washPaint.color = white(washAlpha())
    val t = c.tint
    if (t != null && c.tintAmount > 0f) {
      tintPaint.color = t or (0xFF shl 24)
      tintPaint.alpha = (min(1f, c.tintAmount) * 255).toInt()
    } else {
      tintPaint.color = Color.TRANSPARENT
    }
    shadePaint.color = Color.argb((c.shade.coerceIn(0f, 0.6f) * 255).toInt(), 0, 0, 0)
    rimPaint.strokeWidth = 1f * density
    bandPaint.strokeWidth = 3f * density
    rebuildShaders()
  }

  private fun rebuildShaders() {
    val w = width.toFloat()
    val h = height.toFloat()
    if (w <= 0f || h <= 0f) return
    val s = (config.highlight * if (config.style == GlassStyle.CLEAR) 0.8f else 1f).coerceIn(0f, 1.5f)
    val rim = intArrayOf(white(0.95f * s), white(0.18f * s), white(0.1f * s), white(0.55f * s))
    val stops = floatArrayOf(0f, 0.3f, 0.7f, 1f)
    rimPaint.shader = LinearGradient(0f, 0f, w, h, rim, stops, Shader.TileMode.CLAMP)
    bandPaint.shader = LinearGradient(0f, 0f, w, h, rim, stops, Shader.TileMode.CLAMP)
    bandPaint.alpha = (0.35f * 255).toInt()
    sheenPaint.shader = LinearGradient(0f, 0f, 0f, h * 0.45f, white(0.16f * s), white(0f), Shader.TileMode.CLAMP)

    lightRadius = max(46f, min(130f, min(w, h) / density * 1.6f)) * density
    lightPaint.shader = RadialGradient(
      0f, 0f, lightRadius,
      intArrayOf(white(0.42f), white(0.14f), white(0f)),
      floatArrayOf(0f, 0.45f, 1f),
      Shader.TileMode.CLAMP,
    )
  }

  override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
    super.onSizeChanged(w, h, oldw, oldh)
    rebuildShaders()
    invalidateOutline()
  }

  // ---------------------------------------------------------------- drawing

  override fun onDraw(canvas: Canvas) {
    if (recordingBackdrop) return // we're being captured as part of someone's backdrop
    val w = width.toFloat()
    val h = height.toFloat()
    if (w <= 0f || h <= 0f) return
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && canvas.isHardwareAccelerated && drawLiquid(canvas)) return
    drawFrosted(canvas, w, h)
  }

  /** Android 12 and older: blur (or a frosted fill), tint, sheen, rim light, touch light. */
  private fun drawFrosted(canvas: Canvas, w: Float, h: Float) {
    val c = config
    val save = canvas.save()
    val s = shape
    if (s != null) {
      // no smooth union here: two capsules
      shapePath.rewind()
      for (i in 0..1) {
        val x = s[i * 4] * density
        val y = s[i * 4 + 1] * density
        val sw = s[i * 4 + 2] * density
        val sh = s[i * 4 + 3] * density
        if (sw > 0f && sh > 0f) shapePath.addRoundRect(x, y, x + sw, y + sh, sh / 2f, sh / 2f, Path.Direction.CW)
      }
      canvas.clipPath(shapePath)
    }

    val blurred = c.blur > 0f &&
      Build.VERSION.SDK_INT >= Build.VERSION_CODES.S &&
      canvas.isHardwareAccelerated &&
      drawBlur(canvas)

    if (blurred) {
      canvas.drawRect(0f, 0f, w, h, washPaint)
    } else {
      // frosted fill keeps labels legible where there's nothing to blur
      val a = if (c.style == GlassStyle.CLEAR) 0.25f else 0.72f
      canvas.drawColor(
        if (c.dark) Color.argb((a * 255).toInt(), 28, 28, 30)
        else Color.argb((a * 255).toInt(), 246, 246, 248),
      )
    }
    if (tintPaint.color != Color.TRANSPARENT) canvas.drawRect(0f, 0f, w, h, tintPaint)
    if (c.shade > 0f) canvas.drawRect(0f, 0f, w, h, shadePaint)

    if (c.highlight > 0f && s == null) {
      val r = radiusPx()
      canvas.drawRect(0f, 0f, w, h, sheenPaint)
      val bi = 1.5f * density
      canvas.drawRoundRect(bi, bi, w - bi, h - bi, max(0f, r - bi), max(0f, r - bi), bandPaint)
      val ri = 0.5f * density
      canvas.drawRoundRect(ri, ri, w - ri, h - ri, max(0f, r - ri), max(0f, r - ri), rimPaint)
    }

    if (lightAlpha > 0f) {
      lightMatrix.setTranslate(lightX, lightY)
      lightPaint.shader?.setLocalMatrix(lightMatrix)
      lightPaint.alpha = (lightAlpha * 255).toInt()
      canvas.drawCircle(lightX, lightY, lightRadius, lightPaint)
    }
    canvas.restoreToCount(save)
  }

  /** Record the backdrop, offset so it lines up with this view, into the node. */
  @RequiresApi(Build.VERSION_CODES.Q)
  private fun record(n: RenderNode, source: View, nw: Int, nh: Int, scale: Float, margin: Int) {
    source.getLocationOnScreen(locOther)
    getLocationOnScreen(locSelf)
    val dx = locOther[0] - locSelf[0]
    val dy = locOther[1] - locSelf[1]
    lastDx = dx
    lastDy = dy
    val rc = n.beginRecording(nw, nh)
    try {
      rc.scale(1f / scale, 1f / scale)
      rc.translate((dx + margin).toFloat(), (dy + margin).toFloat())
      recordingBackdrop = true
      source.draw(rc)
    } finally {
      recordingBackdrop = false
      n.endRecording()
    }
  }

  @RequiresApi(Build.VERSION_CODES.S)
  private fun drawBlur(canvas: Canvas): Boolean {
    val source = findBackdrop() ?: return false
    if (source.width == 0 || source.height == 0 || isInside(source)) return false

    // blur radius in px; record a margin around the glass so the edges blur from real content
    val radius = config.blur.coerceIn(0f, 100f) / 100f * 30f * density
    val margin = ceil(radius).toInt()
    // downsample: the blur hides it, and the GPU blurs far fewer pixels
    val scale = (radius / (6f * density)).coerceIn(1f, 4f)
    val nw = max(1, ceil((width + margin * 2) / scale).toInt())
    val nh = max(1, ceil((height + margin * 2) / scale).toInt())

    val n = (node as? RenderNode) ?: RenderNode("LiquidGlass").also { node = it }
    n.setPosition(0, 0, nw, nh)
    val scaledRadius = max(0.5f, radius / scale)
    if (scaledRadius != appliedBlurRadius) {
      n.setRenderEffect(RenderEffect.createBlurEffect(scaledRadius, scaledRadius, Shader.TileMode.CLAMP))
      appliedBlurRadius = scaledRadius
    }
    record(n, source, nw, nh, scale, margin)

    val save = canvas.save()
    canvas.translate(-margin.toFloat(), -margin.toFloat())
    canvas.scale(scale, scale)
    canvas.drawRenderNode(n)
    canvas.restoreToCount(save)
    return true
  }

  /** Android 13+: the refracting lens. false = nothing to draw through, use the frosted path. */
  @RequiresApi(Build.VERSION_CODES.TIRAMISU)
  private fun drawLiquid(canvas: Canvas): Boolean {
    val source = findBackdrop() ?: return false
    if (source.width == 0 || source.height == 0 || isInside(source)) return false
    val c = config
    val w = width.toFloat()
    val h = height.toFloat()

    // a lighter blur than frosted glass: the bend does the work
    val blurPx = c.blur.coerceIn(0f, 100f) / 100f * 22f * density
    val margin = ceil(blurPx * 1.5f).toInt() + 2
    val nw = width + margin * 2
    val nh = height + margin * 2

    val n = (node as? RenderNode) ?: RenderNode("LiquidGlass").also { node = it }
    n.setPosition(0, 0, nw, nh)
    record(n, source, nw, nh, 1f, margin)

    val sh = lensShader()
    sh.setFloatUniform("size", w, h)
    sh.setFloatUniform("margin", margin.toFloat())
    sh.setFloatUniform("dp", density)

    // the shape, and how wide its rim is (no wider than its corner)
    val s = shape
    val corner: Float
    if (s == null) {
      corner = radiusPx()
      sh.setFloatUniform("mode", 0f)
      sh.setFloatUniform("radius", corner)
      sh.setFloatUniform("capA", 0f, 0f, 0f, 0f)
      sh.setFloatUniform("capB", 0f, 0f, 0f, 0f)
      sh.setFloatUniform("k", 0f)
    } else {
      val ah = s[3] * density
      val bh = s[7] * density
      corner = min(ah, if (s[6] > 0f && bh > 0f) bh else ah) / 2f
      sh.setFloatUniform("mode", 1f)
      sh.setFloatUniform("radius", corner)
      // as x0, x1, cy, r
      sh.setFloatUniform("capA", s[0] * density, (s[0] + s[2]) * density, (s[1] + s[3] / 2f) * density, ah / 2f)
      sh.setFloatUniform("capB", s[4] * density, (s[4] + s[6]) * density, (s[5] + s[7] / 2f) * density, bh / 2f)
      sh.setFloatUniform("k", s[8] * density)
    }
    val bezelPx = max(1f, min(c.bezel * density, min(corner, min(w, h) / 2f)))
    val bezelScale = if (c.bezel > 0f) bezelPx / (c.bezel * density) else 0f
    sh.setFloatUniform("bezel", bezelPx)
    sh.setFloatUniform("thick", max(0f, c.thickness * density * bezelScale))
    sh.setFloatUniform("ior", c.ior.coerceIn(1.0001f, 2.5f))
    sh.setFloatUniform("disp", c.dispersion.coerceIn(0f, 0.3f))

    // colour: wash, tint, shade, saturation, and a base under see-through backdrops
    val clear = c.style == GlassStyle.CLEAR
    val wa = washAlpha()
    sh.setFloatUniform("wash", wa, wa, wa, wa)
    val t = c.tint
    if (t != null && c.tintAmount > 0f) {
      val ta = min(1f, c.tintAmount)
      sh.setFloatUniform("tint", Color.red(t) / 255f * ta, Color.green(t) / 255f * ta, Color.blue(t) / 255f * ta, ta)
    } else {
      sh.setFloatUniform("tint", 0f, 0f, 0f, 0f)
    }
    sh.setFloatUniform("shade", c.shade.coerceIn(0f, 0.6f))
    sh.setFloatUniform("sat", 1f + (if (clear) 0.1f else 0.25f) * c.vibrancy)
    val ba = if (clear) 0.2f else 0.6f
    if (c.dark) sh.setFloatUniform("base", 28f / 255f * ba, 28f / 255f * ba, 30f / 255f * ba, ba)
    else sh.setFloatUniform("base", 246f / 255f * ba, 246f / 255f * ba, 248f / 255f * ba, ba)
    sh.setFloatUniform("highlight", (c.highlight * if (clear) 0.8f else 1f).coerceIn(0f, 1.5f))
    sh.setFloatUniform("light", lightX, lightY, lightAlpha)
    sh.setFloatUniform("lightR", lightRadius.coerceAtLeast(1f))

    val lens = RenderEffect.createRuntimeShaderEffect(sh, "content")
    n.setRenderEffect(
      if (blurPx >= 0.5f) RenderEffect.createChainEffect(lens, RenderEffect.createBlurEffect(blurPx, blurPx, Shader.TileMode.CLAMP))
      else lens,
    )
    appliedBlurRadius = -1f // the frosted path must set its own effect again

    val save = canvas.save()
    canvas.translate(-margin.toFloat(), -margin.toFloat())
    canvas.drawRenderNode(n)
    canvas.restoreToCount(save)
    return true
  }

  // ---------------------------------------------------------------- backdrop

  /**
   * Glass inside the view it draws through (a switch on a scrolling page) can't record it: its
   * ancestors are being recorded right now, and Android allows one recording per node. It draws
   * the frosted fill instead.
   */
  private fun isInside(source: View): Boolean {
    var p = parent
    while (p is View) {
      if (p === source) return true
      p = p.parent
    }
    return false
  }

  private fun findBackdrop(): View? {
    val id = config.backdropId
    if (id.isEmpty()) return null
    backdrop?.get()?.let { if (it.isAttachedToWindow) return it }
    // don't walk the tree every frame while there's nothing to find
    val now = SystemClock.uptimeMillis()
    if (now - lastSearch < 500) return null
    lastSearch = now
    // glass in a Modal lives in its own window: look in the app's main window too
    val found = search(rootView, id)
      ?: (context as? ReactContext)?.currentActivity?.window?.decorView?.let { if (it !== rootView) search(it, id) else null }
    backdrop = found?.let { WeakReference(it) }
    return found
  }

  private fun search(v: View, id: String): View? {
    if (v.getTag(com.facebook.react.R.id.view_tag_native_id) == id) return v
    if (v is ViewGroup) {
      for (i in 0 until v.childCount) search(v.getChildAt(i), id)?.let { return it }
    }
    return null
  }

  private fun drawsBackdrop() = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S &&
    (config.blur > 0f || (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && (config.thickness > 0f || shape != null)))

  /**
   * Redraw only when what we draw through may have changed: the backdrop (or anything in it)
   * was invalidated, or the glass moved relative to it. Otherwise a static screen stays idle.
   */
  private val preDraw = ViewTreeObserver.OnPreDrawListener {
    if (drawsBackdrop()) {
      val source = backdrop?.get()
      if (source == null) {
        if (config.backdropId.isNotEmpty() && findBackdrop() != null) invalidate()
      } else if (!isInside(source)) {
        source.getLocationOnScreen(locOther)
        getLocationOnScreen(locSelf)
        val moved = locOther[0] - locSelf[0] != lastDx || locOther[1] - locSelf[1] != lastDy
        // glass scrolled out of sight (a card off screen) costs nothing: it's redrawn, with its
        // backdrop where it is by then, when it comes back (it has moved, so `moved` is true)
        if ((moved || source.isDirty) && getGlobalVisibleRect(visible)) {
          invalidate()
          scheduleProbe()
        }
      }
    }
    true
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    viewTreeObserver.addOnPreDrawListener(preDraw)
    lastSearch = 0L
    scheduleProbe()
  }

  override fun onDetachedFromWindow() {
    viewTreeObserver.removeOnPreDrawListener(preDraw)
    removeCallbacks(probeRunnable)
    probePending = false
    lightAnimator?.cancel()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) (node as? RenderNode)?.discardDisplayList()
    super.onDetachedFromWindow()
  }

  // ---------------------------------------------------------------- adaptive colour

  /**
   * Called with true when what's under the glass is clearly dark, false when clearly light.
   * Measured from the pixels on screen where the glass is, a few times a second while things
   * move: the average brightness, with a gap between the thresholds (light text below 0.6,
   * dark text above 0.72, in between keep what it had) so a passing edge doesn't flicker it.
   * The gap leans towards white, like iOS: dark text only goes over things that are clearly light.
   */
  var onTone: ((Boolean) -> Unit)? = null
    set(value) {
      field = value
      toneDark = null
      if (value != null) scheduleProbe()
    }
  private var toneDark: Boolean? = null
  private var probePending = false
  private var probeBusy = false
  private var probeBitmap: Bitmap? = null
  private val probeRect = Rect()
  private val probeRunnable = Runnable {
    probePending = false
    probe()
  }

  private var probeSince = 0L

  /**
   * Measure once things have been still for a moment: a PixelCopy reads back the screen, so doing
   * it while scrolling costs frames. During a long movement it still measures every 400 ms, so the
   * tab bar's labels keep up with the page under them.
   */
  private fun scheduleProbe() {
    if (onTone == null || !isAttachedToWindow) return
    val now = SystemClock.uptimeMillis()
    if (probePending) {
      if (now - probeSince >= 400L) return // overdue: let the pending one run
      removeCallbacks(probeRunnable)
    } else {
      probeSince = now
    }
    probePending = true
    postDelayed(probeRunnable, 160L)
  }

  private fun probe() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O || probeBusy || width == 0 || height == 0) return
    val window = (context as? ReactContext)?.currentActivity?.window ?: return
    // in the activity window's coordinates: glass in a Modal lives in another window, and the
    // activity window is exactly what's under it
    getLocationOnScreen(locSelf)
    window.decorView.getLocationOnScreen(locOther)
    val left = locSelf[0] - locOther[0]
    val top = locSelf[1] - locOther[1]
    // the middle band of the glass, away from the rim
    val inset = (min(width, height) * 0.2f).toInt()
    probeRect.set(left + inset, top + inset, left + width - inset, top + height - inset)
    if (probeRect.width() <= 0 || probeRect.height() <= 0) return
    val bmp = probeBitmap ?: Bitmap.createBitmap(24, 6, Bitmap.Config.ARGB_8888).also { probeBitmap = it }
    probeBusy = true
    try {
      PixelCopy.request(window, probeRect, bmp, { result ->
        probeBusy = false
        if (result != PixelCopy.SUCCESS) return@request
        var sum = 0f
        for (y in 0 until bmp.height) for (x in 0 until bmp.width) {
          val c = bmp.getPixel(x, y)
          sum += (0.2126f * Color.red(c) + 0.7152f * Color.green(c) + 0.0722f * Color.blue(c)) / 255f
        }
        val luma = underneath(sum / (bmp.width * bmp.height))
        val was = toneDark
        val dark = when {
          luma < 0.6f -> true
          luma > 0.72f -> false
          else -> was ?: (luma < 0.66f)
        }
        if (dark != was) {
          toneDark = dark
          onTone?.invoke(dark)
        }
      }, probeHandler)
    } catch (e: IllegalArgumentException) {
      probeBusy = false // the window has no surface yet
    }
  }

  /**
   * The screen shows the glass itself, and its tint and shade change with the tone (the tab bar
   * greys over light pages, glass dims under light labels). Measured as is, that feeds back and
   * flickers, so undo the glass's own layers (in reverse order of drawing) to get the brightness
   * of what's under it.
   */
  private fun underneath(measured: Float): Float {
    val c = config
    var l = measured
    val t = c.tint
    if (t != null && c.tintAmount > 0f) {
      val ta = min(0.95f, c.tintAmount)
      val tl = (0.2126f * Color.red(t) + 0.7152f * Color.green(t) + 0.0722f * Color.blue(t)) / 255f
      l = (l - tl * ta) / (1f - ta)
    }
    val wa = washAlpha()
    l = (l - wa) / (1f - wa)
    val shade = c.shade.coerceIn(0f, 0.6f)
    if (shade > 0f) l /= (1f - shade)
    return l.coerceIn(0f, 1f)
  }

  // ---------------------------------------------------------------- touch light

  /** (x, y) in dp relative to the React root view: pageX / pageY. */
  fun touchDown(x: Float, y: Float) {
    if (config.touchLight <= 0f || width == 0) return
    moveLight(x, y)
    fadeLight(min(1f, config.touchLight), 140L)
  }

  fun touchMove(x: Float, y: Float) {
    if (lightAlpha <= 0f && lightAnimator?.isRunning != true) return
    moveLight(x, y)
    invalidate()
  }

  fun touchUp() {
    fadeLight(0f, 520L)
  }

  fun prepareForRecycle() {
    lightAnimator?.cancel()
    lightAlpha = 0f
    backdrop = null
    lastSearch = 0L
    shape = null
    clipToOutline = true
    toneDark = null
  }

  private fun moveLight(x: Float, y: Float) {
    var root: View? = null
    var p = parent
    while (p is View) {
      if (p is RootView) {
        root = p
        break
      }
      p = p.parent
    }
    getLocationInWindow(locSelf)
    var rx = 0
    var ry = 0
    if (root != null) {
      root.getLocationInWindow(locOther)
      rx = locOther[0]
      ry = locOther[1]
    }
    lightX = x * density + rx - locSelf[0]
    lightY = y * density + ry - locSelf[1]
  }

  private fun fadeLight(to: Float, duration: Long) {
    lightAnimator?.cancel()
    if (lightAlpha == to) return
    lightAnimator = ValueAnimator.ofFloat(lightAlpha, to).apply {
      this.duration = duration
      interpolator = DecelerateInterpolator()
      addUpdateListener {
        lightAlpha = it.animatedValue as Float
        invalidate()
      }
      start()
    }
  }

  companion object {
    /** true while some glass records its backdrop: other glass inside it skips drawing. */
    private var recordingBackdrop = false

    private val probeHandler by lazy { Handler(Looper.getMainLooper()) }

    // one compiled shader for every surface: uniforms are copied into each RenderEffect
    private var shared: Any? = null

    @RequiresApi(Build.VERSION_CODES.TIRAMISU)
    private fun lensShader(): RuntimeShader =
      (shared as? RuntimeShader) ?: RuntimeShader(LENS_AGSL).also { shared = it }

    /*
      The lens, per pixel of the node (the view plus a margin on each side).
      p is in view pixels. field() is the signed distance to the glass shape (< 0 inside).
    */
    private const val LENS_AGSL = """
uniform shader content;
uniform float2 size;
uniform float margin;
uniform float dp;
uniform float mode;
uniform float radius;
uniform float4 capA;
uniform float4 capB;
uniform float k;
uniform float bezel;
uniform float thick;
uniform float ior;
uniform float disp;
uniform float4 wash;
uniform float4 tint;
uniform float shade;
uniform float sat;
uniform float4 base;
uniform float highlight;
uniform float3 light;
uniform float lightR;

float sdBox(float2 p) {
  float2 q = abs(p - size * 0.5) - (size * 0.5 - radius);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
}

float sdCap(float2 p, float4 c) {
  float rr = max(0.5, min(c.w, (c.y - c.x) * 0.5));
  float cx = clamp(p.x, c.x + rr, c.y - rr);
  return length(float2(p.x - cx, p.y - c.z)) - rr;
}

float field(float2 p) {
  if (mode < 0.5) return sdBox(p);
  float a = sdCap(p, capA);
  if (capB.y - capB.x < 0.5) return a;
  float b = sdCap(p, capB);
  if (k <= 0.0) return min(a, b);
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}

// the bezel's height, t = 0 at the rim … 1 where it turns flat: a convex squircle
float surf(float t) { return pow(1.0 - pow(1.0 - t, 4.0), 0.25); }

float slopeAt(float t) {
  float e = 0.002;
  return (surf(min(1.0, t + e)) - surf(max(0.0, t - e))) / (2.0 * e);
}

// how far (px, toward the inside) the ray through this point lands from where it started
float bend(float t) {
  float slope = slopeAt(t) * (thick / bezel);
  float nl = sqrt(slope * slope + 1.0);
  float nx = -slope / nl;
  float ny = 1.0 / nl;
  float eta = 1.0 / ior;
  float kk = 1.0 - eta * eta * (1.0 - ny * ny);
  float c = eta * ny - sqrt(max(kk, 0.0));
  float tx = c * nx;
  float ty = -eta + c * ny;
  return (tx / max(-ty, 0.0001)) * thick * surf(t);
}

half4 over(half4 dst, half4 src) { return src + dst * (1.0 - src.a); }

half4 main(float2 fc) {
  float2 p = fc - margin;
  float d = field(p);
  float cov = clamp(0.5 - d, 0.0, 1.0);
  if (cov <= 0.0) return half4(0.0);
  float inside = -d;

  float2 off = float2(0.0);
  float spec = 0.0;
  if (inside < bezel && thick > 0.0) {
    float2 n = float2(field(p + float2(0.5, 0.0)) - field(p - float2(0.5, 0.0)),
                      field(p + float2(0.0, 0.5)) - field(p - float2(0.0, 0.5)));
    n = n / max(length(n), 0.0001);
    float t = clamp(max(inside, 0.0) / bezel, 0.0, 0.999);
    off = -n * bend(t);

    // specular from the same surface, light from the top left
    float tilt = min(1.0, slopeAt(t) / 6.0);
    float facing = dot(n, float2(-0.7071, -0.7071));
    spec = pow(max(0.0, facing), 3.0) * tilt + pow(max(0.0, -facing), 4.0) * tilt * 0.55;
    if (inside < 1.2 * dp) spec += 0.3 * (0.4 + 0.6 * abs(facing));
    spec = min(1.0, spec * 0.9 * highlight);
  } else if (inside < 1.2 * dp) {
    spec = 0.25 * highlight;
  }

  half4 col = content.eval(fc + off);
  if (disp > 0.0) {
    col.r = content.eval(fc + off * (1.0 - disp)).r;
    col.b = content.eval(fc + off * (1.0 + disp * 2.0)).b;
  }

  // see-through backdrops get a frosted base under them
  col = over(base, col);
  float luma = dot(col.rgb, half3(0.2126, 0.7152, 0.0722));
  col.rgb = clamp(mix(half3(luma), col.rgb, sat), 0.0, col.a);
  col.rgb *= 1.0 - shade;
  col = over(col, half4(wash));
  col = over(col, half4(tint));
  if (spec > 0.0) col = over(col, half4(spec, spec, spec, spec));
  if (light.z > 0.0) {
    float f = clamp(1.0 - length(p - light.xy) / lightR, 0.0, 1.0);
    float la = light.z * 0.42 * f * f;
    col = over(col, half4(la, la, la, la));
  }
  return col * cov;
}
"""
  }
}
