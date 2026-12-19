//go:build windows

package system

import (
	"testing"
	"unsafe"
)

func TestWtsInfoExLayout(t *testing.T) {
	if got := unsafe.Offsetof(wtsInfoEx{}.Level); got != 0 {
		t.Errorf("Level offset = %d, want 0", got)
	}
	if got := unsafe.Offsetof(wtsInfoEx{}.SessionID); got != 8 {
		t.Errorf("SessionID offset = %d, want 8", got)
	}
	if got := unsafe.Offsetof(wtsInfoEx{}.SessionState); got != 12 {
		t.Errorf("SessionState offset = %d, want 12", got)
	}
	if got := unsafe.Offsetof(wtsInfoEx{}.SessionFlags); got != 16 {
		t.Errorf("SessionFlags offset = %d, want 16", got)
	}
	if got := unsafe.Sizeof(wtsInfoEx{}); got != 20 {
		t.Errorf("wtsInfoEx size = %d, want 20", got)
	}
}
