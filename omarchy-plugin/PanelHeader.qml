import QtQuick
import qs.Commons
import qs.Commons as Commons
import qs.Ui

// The panel's header: its icon on a tile, the title, a short description
// (`meta`) under it, and a status chip (`detail`) and a control of the panel's
// own at the end, with a back button before it all when `backText` is set.
// Panels keep the back entry in their cursor model (flagged `navigation: true`)
// so Up from the first row reaches it, while FilterablePanel starts the cursor
// on the first real action. Docs: /desktop/panels#panelheader
Item {
  id: root

  property Component iconComponent: null
  property Component trailingControl: null
  property string title: ""
  property string meta: ""
  property string detail: ""
  // The chip's text color, such as a state's from StatusColors.
  property color detailTone: foreground
  property bool detailTinted: false
  property color foreground: Commons.Color.foreground
  property string fontFamily: Style.font.family
  property PanelLook look: PanelLook { foreground: root.foreground }
  property real iconOpacity: 1.0
  property string backText: ""
  property bool backHasCursor: false
  // The back button's glyph, for a panel on another icon font.
  property string backIcon: "󰁍"
  property real tileSize: Style.space(44)

  signal backActivated()
  signal backHovered()

  width: parent ? parent.width : implicitWidth
  implicitHeight: Math.max(tile.height, labels.implicitHeight, trailingLoader.implicitHeight)

  PanelButton {
    id: backButton
    visible: root.backText !== ""
    anchors.left: parent.left
    anchors.verticalCenter: parent.verticalCenter
    variant: "plain"
    icon: root.backIcon
    tooltipText: root.backText
    hasCursor: root.backHasCursor
    foreground: root.foreground
    fontFamily: root.fontFamily
    look: root.look
    onHovered: function(isHovered) { if (isHovered) root.backHovered() }
    onClicked: root.backActivated()

    // Also named for the keyboard cursor, since the button has no visible label
    PanelToolTip {
      visible: backButton.visible && root.backHasCursor
      text: root.backText
      fontFamily: root.fontFamily
    }
  }

  Rectangle {
    id: tile
    visible: root.iconComponent !== null
    anchors.left: backButton.visible ? backButton.right : parent.left
    anchors.leftMargin: backButton.visible ? Style.space(8) : 0
    anchors.verticalCenter: parent.verticalCenter
    width: visible ? root.tileSize : 0
    height: root.tileSize
    radius: root.look.tileRadius
    color: root.look.raised
    border.width: 1
    border.color: root.look.line

    Loader {
      anchors.centerIn: parent
      sourceComponent: root.iconComponent
      opacity: root.iconOpacity
    }
  }

  Column {
    id: labels
    anchors.left: tile.visible ? tile.right : (backButton.visible ? backButton.right : parent.left)
    anchors.leftMargin: tile.visible || backButton.visible ? Style.space(12) : 0
    anchors.right: chip.visible ? chip.left : (trailingLoader.item ? trailingLoader.left : parent.right)
    anchors.rightMargin: chip.visible || trailingLoader.item ? Style.space(10) : 0
    anchors.verticalCenter: parent.verticalCenter
    spacing: Style.space(2)

    Text {
      width: parent.width
      visible: root.title !== ""
      text: root.title
      textFormat: Text.PlainText
      color: root.foreground
      font.family: root.fontFamily
      font.pixelSize: Style.font.title
      font.bold: true
      elide: Text.ElideRight
    }

    Text {
      width: parent.width
      visible: root.meta !== ""
      text: root.meta
      textFormat: Text.PlainText
      color: root.look.muted
      font.family: root.fontFamily
      font.pixelSize: Style.font.caption
      wrapMode: Text.WordWrap
      maximumLineCount: 2
      elide: Text.ElideRight
    }
  }

  PanelChip {
    id: chip
    visible: root.detail !== ""
    anchors.right: trailingLoader.item ? trailingLoader.left : parent.right
    anchors.rightMargin: trailingLoader.item ? Style.space(8) : 0
    anchors.verticalCenter: parent.verticalCenter
    text: root.detail
    tone: root.detailTone
    tinted: root.detailTinted
    foreground: root.foreground
    fontFamily: root.fontFamily
    look: root.look
  }

  Loader {
    id: trailingLoader
    sourceComponent: root.trailingControl
    anchors.right: parent.right
    anchors.verticalCenter: parent.verticalCenter
  }
}
