//go:build windows

package displays

import (
	"testing"

	"github.com/stretchr/testify/assert"
)

func TestParseDisplayDeviceID(t *testing.T) {
	tests := []struct {
		name     string
		deviceID string
		want     string
	}{
		{
			name:     "samsung interface name",
			deviceID: `\\?\DISPLAY#SAM1015#5&12345678&0&UID4353#{e6f07b5f-ee97-4a90-b076-33f57bf4eaa7}`,
			want:     `DISPLAY\SAM1015\5&12345678&0&UID4353`,
		},
		{
			name:     "arzon interface name without guid",
			deviceID: `\\?\DISPLAY#ARZ2701#5&abcdef01&0&UID4354`,
			want:     `DISPLAY\ARZ2701\5&abcdef01&0&UID4354`,
		},
		{
			name:     "without device path prefix",
			deviceID: `DISPLAY#SAM1015#5&12345678&0&UID4353#{e6f07b5f-ee97-4a90-b076-33f57bf4eaa7}`,
			want:     `DISPLAY\SAM1015\5&12345678&0&UID4353`,
		},
		{
			name:     "empty",
			deviceID: "",
			want:     "",
		},
		{
			name:     "too few segments",
			deviceID: `\\?\DISPLAY#SAM1015`,
			want:     "",
		},
		{
			name:     "empty segment",
			deviceID: `\\?\DISPLAY##5&12345678&0&UID4353#{e6f07b5f-ee97-4a90-b076-33f57bf4eaa7}`,
			want:     "",
		},
		{
			name:     "legacy device id format without hashes",
			deviceID: `MONITOR\SAM1015\{4d36e96e-e325-11ce-bfc1-08002be10318}\0001`,
			want:     "",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			assert.Equal(t, tt.want, parseDisplayDeviceID(tt.deviceID))
		})
	}
}

func TestShortDisplayIDs(t *testing.T) {
	tests := []struct {
		name string
		ids  []string
		want []string
	}{
		{
			name: "identical monitors on one graphics card",
			ids:  []string{`DISPLAY\SAM1015\5&12345678&0&UID4353`, `DISPLAY\SAM1015\5&12345678&0&UID4354`},
			want: []string{"SAM1015-UID4353", "SAM1015-UID4354"},
		},
		{
			name: "identical monitors on the same port of two graphics cards",
			ids:  []string{`DISPLAY\SAM1015\5&12345678&0&UID4353`, `DISPLAY\SAM1015\5&abcdef01&0&UID4353`, `DISPLAY\ARZ2701\5&12345678&0&UID4354`},
			want: []string{"SAM1015-5-12345678-0-UID4353", "SAM1015-5-abcdef01-0-UID4353", "ARZ2701-UID4354"},
		},
		{
			name: "instance without a UID",
			ids:  []string{`DISPLAY\SAM1015\5&12345678&0&0`},
			want: []string{"SAM1015-5-12345678-0-0"},
		},
		{
			name: "GDI name",
			ids:  []string{"DISPLAY1"},
			want: []string{"DISPLAY1"},
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			assert.Equal(t, tt.want, shortDisplayIDs(tt.ids))
		})
	}
}
