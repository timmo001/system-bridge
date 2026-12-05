import QtQuick
import qs.Commons
import qs.Commons as Commons
import qs.Ui

// A group's heading, first in its PanelCard: the title, with an optional
// glyph, detail text, refresh button, collapse toggle and a control of the
// panel's own at the end. Docs: /desktop/panels#sectionheading
Rectangle {
  id: root

  required property string title
  // Optional glyph shown before the title.
  property string icon: ""
  property color foreground: Commons.Color.foreground
  property string fontFamily: Style.font.family
  property PanelLook look: PanelLook { foreground: root.foreground }
  property bool refreshable: false
  property bool refreshing: false
  // The panel's keyboard cursor is on the refresh button.
  property bool hasCursor: false
  property Component trailingControl: null
  // Collapsible headings show a chevron and toggle when clicked; the owner keeps the state.
  property bool collapsible: false
  property bool expanded: true
  // The panel's keyboard cursor is on the heading, to fold or unfold it.
  property bool toggleHasCursor: false
  // Short text at the end, such as a count or what's chosen ("corner · top").
  property string detail: ""
  property color titleColor: foreground
  property color detailColor: look.muted
  // Capitals and wide letters, for a panel that wants the older look.
  property bool uppercase: false
  // Tells a PanelCard to leave the heading at full width.
  readonly property bool isSectionHeading: true
  // A rounded outline and a faint fill, so the heading reads as one; off for
  // a plain title.
  property bool outlined: true
  property color fill: outlined ? Util.alpha(foreground, 0.06) : "transparent"
  // Stronger than the lines between rows, so the heading stands out on a
  // card or straight on the panel
  property color outline: Util.alpha(foreground, 0.25)
  // Room between the outline and what's inside it, the same as a PanelRow's,
  // so the title lines up with the rows under it.
  readonly property real inset: Style.space(8)
  // The refresh button's tooltip, for a panel in another language.
  property string refreshLabel: "Refresh " + title.toLowerCase()
  property string refreshingLabel: "Refreshing " + title.toLowerCase()
  // The glyphs, for a panel on another icon font.
  property string refreshIcon: "󰑐"
  property string expandedIcon: "󰅀"
  property string collapsedIcon: "󰅂"

  signal refreshRequested()
  signal refreshHovered()
  signal toggleRequested()
  // Sends the global pointer position, so a panel can ignore hover from the
  // heading moving under a still pointer (FilterablePanel.pointerMovedTo).
  signal toggleHovered(point globalPoint)

  width: parent ? parent.width : implicitWidth
  implicitHeight: Math.max(look.controlHeight, titleText.implicitHeight, trailingLoader.implicitHeight) + Style.space(6)
  radius: look.rowRadius
  color: toggleHasCursor ? look.hover : fill
  border.width: toggleHasCursor || outlined ? 1 : 0
  border.color: toggleHasCursor ? look.cursorBorder : outline

  // Where the title and detail end: before the trailing control or the
  // refresh button, whichever comes first.
  readonly property Item endAnchor: trailingLoader.item ? trailingLoader
    : (refreshButton.visible ? refreshButton : null)

  MouseArea {
    id: toggleArea
    anchors.fill: parent
    visible: root.collapsible
    hoverEnabled: true
    cursorShape: Qt.PointingHandCursor
    onPositionChanged: function(mouse) { root.toggleHovered(toggleArea.mapToGlobal(mouse.x, mouse.y)) }
    onClicked: root.toggleRequested()
  }

  Text {
    id: titleText
    anchors.left: parent.left
    anchors.leftMargin: root.inset
    anchors.right: detailText.visible ? detailText.left : (root.endAnchor ? root.endAnchor.left : parent.right)
    anchors.rightMargin: Style.space(10)
    anchors.verticalCenter: parent.verticalCenter
    text: (root.collapsible ? (root.expanded ? root.expandedIcon : root.collapsedIcon) + " " : "")
      + (root.icon ? root.icon + "  " : "")
      + (root.uppercase ? root.title.toUpperCase() : root.title)
    textFormat: Text.PlainText
    elide: Text.ElideRight
    color: root.titleColor
    font.family: root.fontFamily
    font.pixelSize: root.uppercase ? Style.font.caption : Style.font.body
    font.bold: true
    font.letterSpacing: root.uppercase ? 1.2 : 0
  }

  Text {
    id: detailText
    visible: root.detail !== ""
    anchors.right: root.endAnchor ? root.endAnchor.left : parent.right
    anchors.rightMargin: root.endAnchor ? Style.space(8) : root.inset
    anchors.verticalCenter: parent.verticalCenter
    text: root.detail
    textFormat: Text.PlainText
    color: root.detailColor
    font.family: root.fontFamily
    font.pixelSize: Style.font.caption
  }

  Loader {
    id: trailingLoader
    sourceComponent: root.trailingControl
    anchors.right: refreshButton.visible ? refreshButton.left : parent.right
    anchors.rightMargin: refreshButton.visible ? Style.space(4) : (root.outlined ? Style.space(4) : 0)
    anchors.verticalCenter: parent.verticalCenter
  }

  PanelButton {
    id: refreshButton
    anchors.right: parent.right
    anchors.rightMargin: root.outlined ? Style.space(4) : 0
    anchors.verticalCenter: parent.verticalCenter
    visible: root.refreshable
    variant: "plain"
    icon: root.refreshIcon
    tooltipText: root.refreshing ? root.refreshingLabel : root.refreshLabel
    hasCursor: root.hasCursor
    pending: root.refreshing
    foreground: root.foreground
    fontFamily: root.fontFamily
    look: root.look
    onHovered: function(isHovered) { if (isHovered) root.refreshHovered() }
    // It pulses while refreshing and a press then does nothing
    onClicked: if (!root.refreshing) root.refreshRequested()
  }
}
