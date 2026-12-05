import QtQuick
import qs.Commons

// A filtered list with a keyboard cursor over its rows. Panels hand it a
// model and react to its signals; it owns filtering and cursor movement.
Item {
  id: root

  property var model: []
  property var navigationModel: null
  property string filterText: ""
  property int cursorIndex: 0
  property string cursorKey: ""
  property bool cursorStartsActive: true
  property bool cursorActive: cursorStartsActive
  property bool backOnEmptyFilter: false
  property bool keyboardEnabled: true
  property bool bypassFilter: false
  // Off for a panel with nothing to filter, such as one of settings: typing
  // then does nothing rather than hiding its rows.
  property bool filterEnabled: true

  // Where the pointer last was on screen. Rows that slide under a still
  // pointer, as when a section opens, mustn't take the cursor from the keys.
  property point lastPointer: Qt.point(-1, -1)

  readonly property var filteredModel: bypassFilter ? (model || []) : filterModel(model, filterText)
  readonly property var navigationEntries: navigationModel === null ? filteredModel : navigationModel
  readonly property int count: filteredModel.length

  signal activateRequested(var entry, int modifiers)
  signal menuRequested(var entry)
  signal closeRequested()
  signal backRequested()
  signal refreshRequested()
  signal tabRequested(int direction)
  signal revealRequested()
  // Left (-1) or Right (1) on an entry flagged `adjustable: true`, such as a
  // stepper or a choice, so the arrows change it without leaving the row.
  signal adjustRequested(var entry, int direction)

  focus: true
  Keys.priority: Keys.BeforeItem
  Keys.enabled: keyboardEnabled

  onCursorIndexChanged: cursorKey = navigationEntries?.[cursorIndex]?.key || ""
  // Rows change when the data does, so these keep the selection but don't
  // scroll to it. Only moving the cursor or changing the filter does.
  onFilteredModelChanged: clampCursor()
  onNavigationEntriesChanged: {
    var index = indexForKey(cursorKey)
    if (index >= 0) cursorIndex = index
    else clampCursor()
    cursorKey = navigationEntries?.[cursorIndex]?.key || ""
  }

  function filterModel(entries, query) {
    var term = String(query || "").trim().toLowerCase()
    if (!term) return entries || []
    var source = entries || []
    var matches = source.filter(function(entry) {
      return entry.navigation === true
        || [entry.primaryText, entry.secondaryText, entry.tertiaryText].join(" ").toLowerCase().indexOf(term) >= 0
    })
    return matches.sort(function(a, b) {
      var aSection = String(a.section || "")
      var bSection = String(b.section || "")
      if (aSection !== bSection) {
        const aSectionIndex = source.findIndex(function(entry) { return String(entry.section || "") === aSection })
        const bSectionIndex = source.findIndex(function(entry) { return String(entry.section || "") === bSection })
        return aSectionIndex - bSectionIndex
      }
      var aPrimary = String(a.primaryText || "").toLowerCase().indexOf(term) >= 0
      var bPrimary = String(b.primaryText || "").toLowerCase().indexOf(term) >= 0
      if (aPrimary !== bPrimary) return aPrimary ? -1 : 1
      return source.indexOf(a) - source.indexOf(b)
    })
  }

  function firstCursorIndex() {
    var index = navigationEntries.findIndex(function(entry) { return entry.navigation !== true })
    return index < 0 ? 0 : index
  }

  // Whether the pointer really moved to `globalPoint`, from a row's hover. The
  // first sample after opening only notes where it is.
  function pointerMovedTo(globalPoint) {
    var moved = lastPointer.x >= 0
      && (Math.abs(globalPoint.x - lastPointer.x) > 1 || Math.abs(globalPoint.y - lastPointer.y) > 1)
    lastPointer = globalPoint
    return moved
  }

  // Moves the cursor to the row with `key` when the pointer really moved
  // there, for a row's hover handler.
  function hoverKey(key, globalPoint) {
    if (!pointerMovedTo(globalPoint)) return
    selectIndex(indexForKey(key))
  }

  function reset() {
    lastPointer = Qt.point(-1, -1)
    filterText = ""
    cursorIndex = firstCursorIndex()
    cursorActive = cursorStartsActive
  }

  function setFilter(nextFilter) {
    filterText = nextFilter
    cursorIndex = firstCursorIndex()
    cursorActive = cursorStartsActive
    revealRequested()
  }

  function clampCursor() {
    cursorIndex = Math.max(0, Math.min(cursorIndex, Math.max(0, (navigationEntries || []).length - 1)))
  }

  function moveCursor(delta) {
    if (navigationEntries.length <= 0) return
    if (!cursorActive) cursorIndex = delta < 0 ? navigationEntries.length - 1 : 0
    else cursorIndex = Math.max(0, Math.min(cursorIndex + delta, navigationEntries.length - 1))
    cursorActive = true
    revealRequested()
  }

  function selectIndex(index) {
    if (index < 0 || index >= navigationEntries.length) return
    cursorIndex = index
    cursorActive = true
  }

  function selectedEntry() {
    return cursorActive && cursorIndex >= 0 && cursorIndex < navigationEntries.length
      ? navigationEntries[cursorIndex] : null
  }

  function indexForKey(key) {
    // A row can ask while the panel is still being built
    const entries = navigationEntries || []
    for (let i = 0; i < entries.length; i++) {
      if (entries[i].key === key) return i
    }
    return -1
  }

  function deletesLastCharacter(text) {
    var end = text.length - 1
    if (end > 0) {
      const trailingCode = text.charCodeAt(end)
      const precedingCode = text.charCodeAt(end - 1)
      if (trailingCode >= 0xDC00 && trailingCode <= 0xDFFF
          && precedingCode >= 0xD800 && precedingCode <= 0xDBFF) end--
    }
    return text.slice(0, Math.max(0, end))
  }

  Keys.onPressed: function(event) {
    if (event.key === Qt.Key_Escape) {
      if (root.filterText) root.setFilter("")
      else root.closeRequested()
      event.accepted = true
    } else if (event.key === Qt.Key_Tab || event.key === Qt.Key_Backtab) {
      root.tabRequested((event.modifiers & Qt.ShiftModifier) || event.key === Qt.Key_Backtab ? -1 : 1)
      event.accepted = true
    } else if (event.key === Qt.Key_Backspace && !root.filterText && root.backOnEmptyFilter) {
      root.backRequested()
      event.accepted = true
    } else if ((event.key === Qt.Key_Left || event.key === Qt.Key_Right)
        && root.selectedEntry() && root.selectedEntry().adjustable === true) {
      // Along the reading direction, so a right-to-left panel mirrors them
      root.adjustRequested(root.selectedEntry(), Util.readingKey(event, false) === Qt.Key_Left ? -1 : 1)
      event.accepted = true
    } else if (root.filterEnabled && Util.editsFilter(event, root.filterText)) {
      root.setFilter(event.key === Qt.Key_Backspace && !(event.modifiers & Qt.ControlModifier)
        ? root.deletesLastCharacter(root.filterText)
        : Util.editedFilter(event, root.filterText))
      event.accepted = true
    } else if (event.key === Qt.Key_Up) {
      root.moveCursor(-1)
      event.accepted = true
    } else if (event.key === Qt.Key_Down) {
      root.moveCursor(1)
      event.accepted = true
    } else if (event.key === Qt.Key_Return || event.key === Qt.Key_Enter) {
      const entry = root.selectedEntry()
      if (entry) root.activateRequested(entry, event.modifiers)
      event.accepted = true
    } else if (event.key === Qt.Key_Menu
        || (event.key === Qt.Key_F10 && event.modifiers === Qt.ShiftModifier)) {
      const menuEntry = root.selectedEntry()
      if (menuEntry) root.menuRequested(menuEntry)
      event.accepted = true
    } else if (event.key === Qt.Key_R && event.modifiers === Qt.ControlModifier) {
      root.refreshRequested()
      event.accepted = true
    } else if (root.filterEnabled && event.text && !/[\u0000-\u001f\u007f]/.test(event.text)
        && (event.modifiers === Qt.NoModifier || event.modifiers === Qt.ShiftModifier)) {
      root.setFilter(root.filterText + event.text)
      event.accepted = true
    }
  }
}
