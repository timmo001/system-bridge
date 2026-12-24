//go:build windows

package displays

import (
	"context"
	"fmt"
	"regexp"
	"strings"
	"sync"
	"syscall"
	"unsafe"

	"log/slog"

	"github.com/timmo001/system-bridge/types"
)

var (
	user32              = syscall.NewLazyDLL("user32.dll")
	enumDisplayMonitors = user32.NewProc("EnumDisplayMonitors")
	enumDisplayDevices  = user32.NewProc("EnumDisplayDevicesW")
	getMonitorInfo      = user32.NewProc("GetMonitorInfoW")
	displayPathRegex    = regexp.MustCompile(`^\\\\.\\|^\\\\\?\\`)
	displayNameRegex    = regexp.MustCompile(`^DISPLAY(\d+)$`)
)

const (
	displayDeviceActive       = 0x00000001
	eddGetDeviceInterfaceName = 0x00000001
)

// DISPLAY_DEVICE is DISPLAY_DEVICEW.
type DISPLAY_DEVICE struct {
	Cb           uint32
	DeviceName   [32]uint16
	DeviceString [128]uint16
	StateFlags   uint32
	DeviceID     [128]uint16
	DeviceKey    [128]uint16
}

type RECT struct {
	Left, Top, Right, Bottom int32
}

type MONITORINFOEX struct {
	CbSize     uint32
	Monitor    RECT
	WorkArea   RECT
	Flags      uint32
	DeviceName [32]uint16
}

func formatDisplayName(id string) string {
	matches := displayNameRegex.FindStringSubmatch(id)
	if len(matches) == 2 {
		return fmt.Sprintf("Display %s", matches[1])
	}
	return id
}

// parseDisplayDeviceID extracts the Windows device instance ID (such as
// DISPLAY\SAM1015\5&12345678&0&UID4353) from a monitor device interface name
// returned by EnumDisplayDevicesW with EDD_GET_DEVICE_INTERFACE_NAME.
func parseDisplayDeviceID(deviceID string) string {
	trimmed := displayPathRegex.ReplaceAllString(deviceID, "")
	parts := strings.Split(trimmed, "#")
	if len(parts) < 3 || parts[0] == "" || parts[1] == "" || parts[2] == "" {
		return ""
	}
	return strings.Join(parts[:3], `\`)
}

// shortDisplayIDs turns device instance IDs into IDs such as SAM1015-UID4353,
// as clients show them. The UID is the port the monitor is on, which can be the
// same on two graphics cards, so monitors that would share an ID keep the rest
// of the instance in theirs. Other IDs, such as GDI names, stay as they are.
func shortDisplayIDs(ids []string) []string {
	short := make([]string, len(ids))
	full := make([]string, len(ids))
	count := make(map[string]int, len(ids))
	for i, id := range ids {
		short[i], full[i] = id, id
		if parts := strings.Split(id, `\`); len(parts) == 3 {
			full[i] = parts[1] + "-" + strings.ReplaceAll(parts[2], "&", "-")
			short[i] = full[i]
			if uid := parts[2][strings.LastIndex(parts[2], "&")+1:]; strings.HasPrefix(uid, "UID") {
				short[i] = parts[1] + "-" + uid
			}
		}
		count[short[i]]++
	}
	for i := range short {
		if count[short[i]] > 1 {
			short[i] = full[i]
		}
	}
	return short
}

// monitorDeviceID returns the stable device instance ID for the first active
// monitor attached to a GDI display device name (such as \\.\DISPLAY1).
func monitorDeviceID(deviceName [32]uint16) string {
	var dd DISPLAY_DEVICE
	dd.Cb = uint32(unsafe.Sizeof(dd))

	for i := uint32(0); ; i++ {
		ret, _, _ := enumDisplayDevices.Call(
			uintptr(unsafe.Pointer(&deviceName[0])),
			uintptr(i),
			uintptr(unsafe.Pointer(&dd)),
			eddGetDeviceInterfaceName,
		)
		if ret == 0 {
			return ""
		}
		if dd.StateFlags&displayDeviceActive == 0 {
			continue
		}
		if id := parseDisplayDeviceID(syscall.UTF16ToString(dd.DeviceID[:])); id != "" {
			return id
		}
	}
}

// enumState carries the result of one EnumDisplayMonitors pass. The callback
// is created once because syscall.NewCallback never frees a callback and
// Windows allows only a limited number per process; creating one per update
// leaked them and would eventually panic.
var (
	enumMu       sync.Mutex
	enumMonitors []monitor
	enumCallback = syscall.NewCallback(func(handle syscall.Handle, dc syscall.Handle, rect *RECT, data uintptr) uintptr {
		var info MONITORINFOEX
		info.CbSize = uint32(unsafe.Sizeof(info))

		ret, _, _ := getMonitorInfo.Call(
			uintptr(handle),
			uintptr(unsafe.Pointer(&info)),
		)

		if ret == 0 {
			return 1
		}

		width := info.Monitor.Right - info.Monitor.Left
		height := info.Monitor.Bottom - info.Monitor.Top
		x := int(info.Monitor.Left)
		y := int(info.Monitor.Top)
		isPrimary := (info.Flags & 0x1) != 0 // MONITORINFOF_PRIMARY
		pixelClock := 0.0
		refreshRate := 0.0

		displayName := syscall.UTF16ToString(info.DeviceName[:])
		cleanID := displayPathRegex.ReplaceAllString(displayName, "")
		id := monitorDeviceID(info.DeviceName)
		if id == "" {
			id = cleanID
		}
		display := types.Display{
			ID:                   id,
			Name:                 formatDisplayName(cleanID),
			ResolutionHorizontal: int(width),
			ResolutionVertical:   int(height),
			X:                    &x,
			Y:                    &y,
			IsPrimary:            &isPrimary,
			PixelClock:           &pixelClock,
			RefreshRate:          &refreshRate,
		}

		enumMonitors = append(enumMonitors, monitor{display: display, handle: handle})
		return 1
	})
)

// monitor is a display with the HMONITOR that its controls are reached through
type monitor struct {
	display types.Display
	handle  syscall.Handle
}

func monitors() ([]monitor, error) {
	// EnumDisplayMonitors calls back synchronously, so the shared result
	// slice is only touched while this lock is held.
	enumMu.Lock()
	defer enumMu.Unlock()
	enumMonitors = nil

	ret, _, err := enumDisplayMonitors.Call(0, 0, enumCallback, 0)
	if ret == 0 {
		return nil, fmt.Errorf("EnumDisplayMonitors failed: %v", err)
	}

	found := enumMonitors
	enumMonitors = nil

	ids := make([]string, len(found))
	for i, m := range found {
		ids[i] = m.display.ID
	}
	for i, id := range shortDisplayIDs(ids) {
		found[i].display.ID = id
	}
	return found, nil
}

func GetDisplays(_ context.Context) ([]types.Display, error) {
	found, err := monitors()
	if err != nil {
		return nil, err
	}

	displays := make([]types.Display, 0, len(found))
	for _, m := range found {
		m.display.Brightness, m.display.PowerState = readControls(m.handle)
		displays = append(displays, m.display)
	}

	if len(displays) == 0 {
		slog.Info("No displays found")
		return displays, nil
	}

	addPanelBrightness(displays)
	return displays, nil
}
