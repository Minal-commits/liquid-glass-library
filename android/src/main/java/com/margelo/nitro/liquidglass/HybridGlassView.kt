package com.margelo.nitro.liquidglass

import androidx.annotation.Keep
import com.facebook.proguard.annotations.DoNotStrip
import com.facebook.react.uimanager.ThemedReactContext
import com.margelo.nitro.views.RecyclableView

/**
 * The Nitro side of <GlassView>: props arrive on the UI thread in one batch and are handed to
 * the view once, in afterUpdate(). Methods arrive on the JS thread and are posted to the UI thread.
 */
@DoNotStrip
@Keep
class HybridGlassView(context: ThemedReactContext) : HybridGlassViewSpec(), RecyclableView {
  override val view = GlassAndroidView(context)

  override var glassStyle: GlassStyle = GlassStyle.REGULAR
  override var scheme: GlassScheme = GlassScheme.LIGHT
  override var cornerRadius: Double = -1.0
  override var tintColor: Double? = null
  override var tintAmount: Double = 0.0
  override var blurAmount: Double = 40.0
  override var highlight: Double = 0.9
  override var shade: Double = 0.0
  override var touchLight: Double = 1.0
  override var preferSystemGlass: Boolean = true // iOS only
  override var interactive: Boolean = false // iOS only
  override var backdropId: String = ""
  override var thickness: Double = 19.2
  override var bezel: Double = 16.0
  override var ior: Double = 1.5
  override var dispersion: Double = 0.05
  override var vibrancy: Double = 1.0
  override var onToneChange: ((dark: Boolean) -> Unit)? = null
    set(value) {
      field = value
      view.onTone = value
    }

  override fun afterUpdate() {
    view.config = GlassAndroidView.Config(
      style = glassStyle,
      dark = scheme == GlassScheme.DARK,
      cornerRadius = cornerRadius.toFloat(),
      // processColor() gives ARGB, possibly as a negative signed int
      tint = tintColor?.toLong()?.toInt(),
      tintAmount = tintAmount.toFloat(),
      blur = blurAmount.toFloat(),
      highlight = highlight.toFloat(),
      shade = shade.toFloat(),
      touchLight = touchLight.toFloat(),
      backdropId = backdropId,
      thickness = thickness.toFloat(),
      bezel = bezel.toFloat(),
      ior = ior.toFloat(),
      dispersion = dispersion.toFloat(),
      vibrancy = vibrancy.toFloat(),
    )
  }

  override fun setShape(shape: DoubleArray) {
    val s = FloatArray(shape.size) { shape[it].toFloat() }
    view.post { view.setShape(s) }
  }

  override fun touchDown(x: Double, y: Double) {
    view.post { view.touchDown(x.toFloat(), y.toFloat()) }
  }

  override fun touchMove(x: Double, y: Double) {
    view.post { view.touchMove(x.toFloat(), y.toFloat()) }
  }

  override fun touchUp() {
    view.post { view.touchUp() }
  }

  override fun prepareForRecycle() {
    view.prepareForRecycle()
  }
}
