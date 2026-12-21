package event_handler

import (
	"os"
	"path/filepath"
	"testing"

	"github.com/spf13/viper"
	"github.com/stretchr/testify/require"
	"github.com/timmo001/system-bridge/event"
	"github.com/timmo001/system-bridge/settings"
)

func TestGetFilesStaysInsideBase(t *testing.T) {
	t.Setenv("SYSTEM_BRIDGE_CONFIG_DIR", t.TempDir())
	viper.Reset()
	t.Cleanup(viper.Reset)

	root := t.TempDir()
	base := filepath.Join(root, "base")
	require.NoError(t, os.MkdirAll(filepath.Join(base, "sub"), 0o755))
	require.NoError(t, os.WriteFile(filepath.Join(base, "sub", "song.mp3"), []byte("audio"), 0o600))
	require.NoError(t, os.MkdirAll(filepath.Join(root, "base-other"), 0o755))
	require.NoError(t, os.Symlink(filepath.Join(root, "base-other"), filepath.Join(base, "link-out")))

	cfg, err := settings.Load()
	require.NoError(t, err)
	cfg.Media.Directories = []settings.SettingsMediaDirectory{{Name: "testbase", Path: base}}
	require.NoError(t, cfg.Save())

	router := event.NewMessageRouter()
	RegisterGetFilesHandler(router)
	list := func(path string) event.MessageResponse {
		return router.HandleMessage("test", event.Message{
			ID: "files", Event: event.EventGetFiles,
			Data: map[string]any{"base": "testbase", "path": path},
		})
	}

	response := list("sub")
	require.Equal(t, event.ResponseTypeFiles, response.Type)
	files, ok := response.Data.([]GetFileResponseData)
	require.True(t, ok)
	require.Len(t, files, 1)
	require.Equal(t, "song.mp3", files[0].Name)

	for _, escape := range []string{"..", "../", "../..", "sub/../..", "../base-other", "link-out"} {
		response := list(escape)
		require.Equal(t, event.ResponseTypeError, response.Type, escape)
		require.Equal(t, event.ResponseSubtypeBadPath, response.Subtype, escape)
	}
}
