import QtQuick
import qs.Commons
import qs.Commons as Commons
import qs.Ui

// A pill-shaped button in a panel: outlined by default, or plain for a quiet
// action such as a card's "Apply all". It takes a glyph, text or both, shows a
// name as its tooltip, and pulses while `pending`.
// Docs: /desktop/panels#panelbutton
Rectangle {
  id: root

  property string text: ""
  property string icon: ""
  // Shown on hover, and the button's name when it has only a glyph.
  property string tooltipText: ""
  // outlined, or plain with no border until it's under the pointer or cursor.
  property string variant: "outlined"
  // The panel's keyboard cursor is on it.
  property bool hasCursor: false
  // Waiting on what it started: it pulses until cleared, or dims under
  // reduced motion, and still takes presses.
  property bool pending: false
  property color foreground: Commons.Color.foreground
  property string fontFamily: Style.font.family
  property real fontSize: Style.font.caption
  property real iconSize: Style.font.body
  property PanelLook look: PanelLook { foreground: root.foreground }
  property real horizontalPadding: text !== "" ? Style.space(12) : 0

  signal clicked()
  signal hovered(bool isHovered)

  readonly property bool hot: area.containsMouse || hasCursor

  implicitHeight: look.controlHeight
  implicitWidth: Math.max(look.controlHeight, content.implicitWidth + horizontalPadding * 2)
  radius: look.controlRadiusFor(height)
  color: area.pressed ? Util.alpha(foreground, 0.14) : (hot ? look.hover : "transparent")
  border.width: 1
  border.color: hasCursor ? look.cursorBorder
    : (variant === "outlined" || area.containsMouse ? look.controlBorder : "transparent")
  opacity: !enabled ? 0.4 : (!pending ? 1 : (Style.reduceMotion ? 0.6 : pulse.value))
  scale: area.pressed ? 0.97 : 1

  Behavior on color { ColorAnimation { duration: Style.duration(60) } }
  Behavior on scale { NumberAnimation { duration: Style.duration(120); easing.type: Easing.OutCubic } }

  QtObject {
    id: pulse
    property real value: 1
  }

  SequentialAnimation {
    running: root.pending && !Style.reduceMotion
    loops: Animation.Infinite
    onRunningChanged: if (!running) pulse.value = 1
    NumberAnimation { target: pulse; property: "value"; to: 0.55; duration: Style.duration(600); easing.type: Easing.InOutSine }
    NumberAnimation { target: pulse; property: "value"; to: 1; duration: Style.duration(600); easing.type: Easing.InOutSine }
  }

  Row {
    id: content
    anchors.centerIn: parent
    spacing: Style.space(6)

    Text {
      visible: root.icon !== ""
      anchors.verticalCenter: parent.verticalCenter
      text: root.icon
      textFormat: Text.PlainText
      color: root.foreground
      font.family: root.fontFamily
      font.pixelSize: root.iconSize
    }

    Text {
      visible: root.text !== ""
      anchors.verticalCenter: parent.verticalCenter
      text: root.text
      textFormat: Text.PlainText
      color: root.foreground
      font.family: root.fontFamily
      font.pixelSize: root.fontSize
      font.bold: true
    }
  }

  MouseArea {
    id: area
    anchors.fill: parent
    // Undoes the press scale, so a press near the edge still counts
    scale: 1 / root.scale
    hoverEnabled: true
    cursorShape: Qt.PointingHandCursor
    onClicked: root.clicked()
    onContainsMouseChanged: root.hovered(containsMouse)
  }

  PanelToolTip {
    visible: root.tooltipText !== "" && area.containsMouse
    text: root.tooltipText
    fontFamily: root.fontFamily
  }
}
