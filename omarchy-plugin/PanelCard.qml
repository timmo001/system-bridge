import QtQuick
import qs.Commons
import qs.Commons as Commons

// A group of a panel's content: a SectionHeading first, then its rows,
// settings or anything else, stacked close, as the rows draw their own
// dividers. Flat by default, with the heading at full width and what's under
// it indented by `rowIndent`; `raised` puts the group on a raised, rounded
// card instead. Docs: /desktop/panels#panelcard
Rectangle {
  id: root

  property color foreground: Commons.Color.foreground
  property PanelLook look: PanelLook { foreground: root.foreground }
  // On a card of its own, rather than flat with its rows indented.
  property bool raised: false
  // How far rows, settings and notes sit in from the heading; each piece with
  // an `indent` takes it.
  property real rowIndent: raised ? 0 : Style.space(8)
  property real horizontalPadding: raised ? Style.space(12) : 0
  property real verticalPadding: raised ? Style.space(6) : 0
  property alias spacing: column.spacing
  default property alias content: column.data

  // Hands the indent to every piece under the heading that takes one
  function applyIndent() {
    for (var i = 0; i < column.children.length; i++) {
      var child = column.children[i]
      if (child && child.indent !== undefined && child.isSectionHeading !== true) child.indent = rowIndent
    }
  }

  onRowIndentChanged: applyIndent()
  Component.onCompleted: applyIndent()

  width: parent ? parent.width : implicitWidth
  implicitHeight: column.implicitHeight + verticalPadding * 2
  radius: look.cardRadius
  color: raised ? look.raised : "transparent"
  border.width: raised ? 1 : 0
  border.color: look.line

  Column {
    id: column
    x: root.horizontalPadding
    y: root.verticalPadding
    width: root.width - root.horizontalPadding * 2
    // Just enough that an outlined heading and a row under the cursor don't touch
    spacing: Style.space(3)
    onChildrenChanged: root.applyIndent()
  }
}
