import QtQuick
import qs.Commons
import qs.Commons as Commons

// What a list or card shows when there's nothing in it, or a short note on
// how to fill it: muted text, with an optional glyph before it.
// Docs: /desktop/panels#emptystate
Row {
  id: root

  property string text: ""
  property string icon: ""
  property color foreground: Commons.Color.foreground
  property PanelLook look: PanelLook { foreground: root.foreground }
  property color color: look.muted
  property string fontFamily: Style.font.family
  property real fontSize: Style.font.caption
  property int horizontalAlignment: Text.AlignLeft
  property real horizontalPadding: Style.space(8)
  property real verticalPadding: Style.space(8)
  // How far it sits in from each side, under a heading in a PanelCard.
  property real indent: 0

  width: parent ? parent.width : implicitWidth
  leftPadding: horizontalPadding + indent
  rightPadding: horizontalPadding + indent
  topPadding: verticalPadding
  bottomPadding: verticalPadding
  spacing: Style.space(8)

  Text {
    id: glyph
    visible: root.icon !== ""
    text: root.icon
    textFormat: Text.PlainText
    color: root.color
    font.family: root.fontFamily
    font.pixelSize: Style.font.icon
  }

  Text {
    width: Math.max(0, root.width - root.leftPadding - root.rightPadding - (glyph.visible ? glyph.width + root.spacing : 0))
    text: root.text
    textFormat: Text.PlainText
    color: root.color
    font.family: root.fontFamily
    font.pixelSize: root.fontSize
    wrapMode: Text.WordWrap
    horizontalAlignment: root.horizontalAlignment
  }
}
