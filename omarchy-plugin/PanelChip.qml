import QtQuick
import qs.Commons
import qs.Commons as Commons

// A short status or count in a pill, such as "Up to date" or "3 to apply",
// with an optional glyph before it. Give it a StatusColors color for a state.
// Docs: /desktop/panels#panelchip
Rectangle {
  id: root

  property string text: ""
  property string icon: ""
  // The text's color; a state's from StatusColors, or the foreground.
  property color tone: foreground
  // Tints the border with the tone too, for a state that needs noticing.
  property bool tinted: false
  property color foreground: Commons.Color.foreground
  property string fontFamily: Style.font.family
  property real fontSize: Style.font.caption
  property PanelLook look: PanelLook { foreground: root.foreground }

  implicitHeight: Math.round(label.implicitHeight + Style.space(8))
  implicitWidth: content.implicitWidth + Style.space(20)
  radius: look.controlRadiusFor(height)
  color: "transparent"
  border.width: 1
  border.color: tinted ? Util.alpha(tone, 0.35) : look.line

  Row {
    id: content
    anchors.centerIn: parent
    spacing: Style.space(5)

    Text {
      visible: root.icon !== ""
      anchors.verticalCenter: parent.verticalCenter
      text: root.icon
      textFormat: Text.PlainText
      color: root.tone
      font.family: root.fontFamily
      font.pixelSize: root.fontSize
    }

    Text {
      id: label
      anchors.verticalCenter: parent.verticalCenter
      text: root.text
      textFormat: Text.PlainText
      color: root.tone
      font.family: root.fontFamily
      font.pixelSize: root.fontSize
      font.bold: true
    }
  }
}
