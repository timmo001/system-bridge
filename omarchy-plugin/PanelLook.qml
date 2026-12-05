import QtQuick
import qs.Commons
import qs.Commons as Commons

// Groundwork's look for a panel, in the Omarchy theme's colors: the surfaces,
// lines and text tones every panel piece draws with, worked out from the
// theme's foreground, background and accent, and the shapes. A panel makes
// one and hands it to each piece as `look`, so changing it here changes them
// all; a piece without one makes its own from its `foreground`.
// Docs: /desktop/panels#panellook
QtObject {
  id: root

  property color foreground: Commons.Color.foreground
  property color background: Commons.Color.background
  property color accent: Commons.Color.accent

  // Text that says less, such as a description or a detail: the foreground
  // blended towards the background, so it reads quieter on light and dark
  // themes alike and stays readable on both.
  property color muted: Util.mix(foreground, background, mutedBlend)
  property real mutedBlend: 0.38
  // A card's surface, raised a little off the panel.
  property color raised: Util.mix(background, foreground, 0.05)
  // The lines between rows and around cards.
  property color line: Util.alpha(foreground, 0.1)
  // A row or control under the pointer or the keyboard cursor.
  property color hover: Util.alpha(foreground, 0.08)
  property color cursorBorder: Util.alpha(accent, 0.7)
  // An outlined button's border, and a quieter one for groups of options.
  property color controlBorder: Util.alpha(foreground, 0.45)
  property color quietBorder: Util.alpha(foreground, 0.3)
  // The chosen option in a choice or picker.
  property color selectedFill: Util.alpha(accent, 0.22)

  // Shapes, in pixels. A control's radius is half its height, a pill, unless
  // `controlRadius` is set to 0 or more.
  property real cardRadius: Style.space(12)
  property real rowRadius: Style.space(8)
  property real tileRadius: Style.space(10)
  property real controlRadius: -1
  // Every control is at least this tall and wide, so a finger can hit it.
  property real controlHeight: Style.spacing.controlHeight

  function controlRadiusFor(height) {
    return controlRadius >= 0 ? controlRadius : height / 2
  }
}
