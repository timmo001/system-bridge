package utils

import (
	"os"
	"path/filepath"
	"runtime"
	"testing"
	"time"

	"github.com/adrg/xdg"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// setenvXDG sets an environment variable xdg reads, so it reads it again now
// and again once the test restores it
func setenvXDG(t *testing.T, key, value string) {
	t.Helper()
	// Cleanups run last first, so this runs after Setenv restores the value
	t.Cleanup(xdg.Reload)
	t.Setenv(key, value)
	xdg.Reload()
}

func TestGetConfigPath(t *testing.T) {
	t.Run("Get config path with custom environment variable", func(t *testing.T) {
		// Create a temporary directory instead of trying to create in root
		tempDir, err := os.MkdirTemp("", "custom-config-*")
		require.NoError(t, err)
		defer func() {
			err := os.RemoveAll(tempDir)
			if err != nil {
				t.Fatalf("failed to remove temp dir: %v", err)
			}
		}()

		customPath := filepath.Join(tempDir, "config")
		t.Setenv("SYSTEM_BRIDGE_CONFIG_DIR", customPath)

		configPath, err := GetConfigPath()
		require.NoError(t, err)
		assert.Equal(t, customPath, configPath)
		assert.DirExists(t, configPath)
	})

	t.Run("Get config path with platform-specific defaults", func(t *testing.T) {
		// Clear custom config dir
		t.Setenv("SYSTEM_BRIDGE_CONFIG_DIR", "")

		switch runtime.GOOS {
		case "windows":
			t.Skip("Windows uses the LocalAppData known folder, which a test can't redirect")

		case "darwin":
			// Test macOS path
			tempHome, err := os.MkdirTemp("", "home-*")
			require.NoError(t, err)
			defer func() {
				err := os.RemoveAll(tempHome)
				if err != nil {
					t.Fatalf("failed to remove temp dir: %v", err)
				}
			}()

			setenvXDG(t, "HOME", tempHome)
			setenvXDG(t, "XDG_DATA_HOME", "") // Clear XDG to test default macOS behavior

			configPath, err := GetConfigPath()
			require.NoError(t, err)

			expectedPath := filepath.Join(tempHome, "Library", "Application Support", "system-bridge", "v5")
			assert.Equal(t, expectedPath, configPath)
			assert.DirExists(t, configPath)

		default:
			// Test Linux/Unix path
			tempHome, err := os.MkdirTemp("", "home-*")
			require.NoError(t, err)
			defer func() {
				err := os.RemoveAll(tempHome)
				if err != nil {
					t.Fatalf("failed to remove temp dir: %v", err)
				}
			}()

			setenvXDG(t, "HOME", tempHome)
			setenvXDG(t, "XDG_DATA_HOME", "") // Clear XDG to test default behavior

			configPath, err := GetConfigPath()
			require.NoError(t, err)

			expectedPath := filepath.Join(tempHome, ".local", "share", "system-bridge", "v5")
			assert.Equal(t, expectedPath, configPath)
			assert.DirExists(t, configPath)
		}
	})

	t.Run("Get config path with XDG_DATA_HOME", func(t *testing.T) {
		// This should work on all platforms
		tempXDG, err := os.MkdirTemp("", "xdg-*")
		require.NoError(t, err)
		defer func() {
			err := os.RemoveAll(tempXDG)
			if err != nil {
				t.Fatalf("failed to remove temp dir: %v", err)
			}
		}()

		t.Setenv("SYSTEM_BRIDGE_CONFIG_DIR", "")
		setenvXDG(t, "XDG_DATA_HOME", tempXDG)

		configPath, err := GetConfigPath()
		require.NoError(t, err)

		expectedPath := filepath.Join(tempXDG, "system-bridge", "v5")
		assert.Equal(t, expectedPath, configPath)
		assert.DirExists(t, configPath)
	})

	t.Run("Error when path is not absolute", func(t *testing.T) {
		// Set a relative path
		t.Setenv("SYSTEM_BRIDGE_CONFIG_DIR", "relative/path")

		_, err := GetConfigPath()
		assert.Error(t, err)
		assert.Contains(t, err.Error(), "must be absolute")
	})

	t.Run("Creates directory if it doesn't exist", func(t *testing.T) {
		tempDir, err := os.MkdirTemp("", "system-bridge-test-*")
		require.NoError(t, err)
		defer func() {
			err := os.RemoveAll(tempDir)
			if err != nil {
				t.Fatalf("failed to remove temp dir: %v", err)
			}
		}()

		configDir := filepath.Join(tempDir, "new", "config", "dir")
		t.Setenv("SYSTEM_BRIDGE_CONFIG_DIR", configDir)

		// Directory shouldn't exist initially
		assert.NoDirExists(t, configDir)

		configPath, err := GetConfigPath()
		require.NoError(t, err)

		assert.Equal(t, configDir, configPath)
		assert.DirExists(t, configPath)
	})
}

func TestGetDataPath(t *testing.T) {
	t.Run("Get data path successfully", func(t *testing.T) {
		tempDir, err := os.MkdirTemp("", "system-bridge-test-*")
		require.NoError(t, err)
		defer func() {
			err := os.RemoveAll(tempDir)
			if err != nil {
				t.Fatalf("failed to remove temp dir: %v", err)
			}
		}()

		t.Setenv("SYSTEM_BRIDGE_CONFIG_DIR", tempDir)

		dataPath, err := GetDataPath()
		require.NoError(t, err)

		expectedPath := filepath.Join(tempDir, "data")
		assert.Equal(t, expectedPath, dataPath)
		assert.DirExists(t, dataPath)
	})

	t.Run("Creates data directory if it doesn't exist", func(t *testing.T) {
		tempDir, err := os.MkdirTemp("", "system-bridge-test-*")
		require.NoError(t, err)
		defer func() {
			err := os.RemoveAll(tempDir)
			if err != nil {
				t.Fatalf("failed to remove temp dir: %v", err)
			}
		}()

		t.Setenv("SYSTEM_BRIDGE_CONFIG_DIR", tempDir)

		dataDir := filepath.Join(tempDir, "data")

		// Directory shouldn't exist initially
		assert.NoDirExists(t, dataDir)

		dataPath, err := GetDataPath()
		require.NoError(t, err)

		assert.Equal(t, dataDir, dataPath)
		assert.DirExists(t, dataPath)
	})

	t.Run("Error when config path fails", func(t *testing.T) {
		// A relative config path makes GetConfigPath fail
		t.Setenv("SYSTEM_BRIDGE_CONFIG_DIR", "relative/path")

		_, err := GetDataPath()
		assert.Error(t, err)
	})

	t.Run("Path cleaning works correctly", func(t *testing.T) {
		tempDir, err := os.MkdirTemp("", "system-bridge-test-*")
		require.NoError(t, err)
		defer func() {
			err := os.RemoveAll(tempDir)
			if err != nil {
				t.Fatalf("failed to remove temp dir: %v", err)
			}
		}()

		// Set config path with redundant separators
		configPath := tempDir + string(filepath.Separator) + string(filepath.Separator)
		t.Setenv("SYSTEM_BRIDGE_CONFIG_DIR", configPath)

		dataPath, err := GetDataPath()
		require.NoError(t, err)

		// Path should be cleaned
		expectedPath := filepath.Join(tempDir, "data")
		assert.Equal(t, expectedPath, dataPath)
		assert.DirExists(t, dataPath)
	})
}

func TestGetLogsPath(t *testing.T) {
	t.Run("Get logs path with custom environment variable", func(t *testing.T) {
		tempDir, err := os.MkdirTemp("", "custom-state-*")
		require.NoError(t, err)
		defer func() {
			err := os.RemoveAll(tempDir)
			if err != nil {
				t.Fatalf("failed to remove temp dir: %v", err)
			}
		}()

		stateDir := filepath.Join(tempDir, "state")
		t.Setenv("SYSTEM_BRIDGE_LOG_DIR", stateDir)

		statePath, err := GetLogsPath()
		require.NoError(t, err)
		assert.Equal(t, stateDir, statePath)
		assert.DirExists(t, statePath)
	})

	t.Run("Get logs path with platform-specific defaults", func(t *testing.T) {
		t.Setenv("SYSTEM_BRIDGE_LOG_DIR", "")

		switch runtime.GOOS {
		case "windows":
			t.Skip("Windows uses the LocalAppData known folder, which a test can't redirect")
		case "darwin":
			tempHome, err := os.MkdirTemp("", "home-*")
			require.NoError(t, err)
			defer func() {
				err := os.RemoveAll(tempHome)
				if err != nil {
					t.Fatalf("failed to remove temp dir: %v", err)
				}
			}()

			setenvXDG(t, "HOME", tempHome)

			statePath, err := GetLogsPath()
			require.NoError(t, err)

			expectedPath := filepath.Join(tempHome, "Library", "Logs", "system-bridge")
			assert.Equal(t, expectedPath, statePath)
			assert.DirExists(t, statePath)
		default:
			tempHome, err := os.MkdirTemp("", "home-*")
			require.NoError(t, err)
			defer func() {
				err := os.RemoveAll(tempHome)
				if err != nil {
					t.Fatalf("failed to remove temp dir: %v", err)
				}
			}()

			setenvXDG(t, "HOME", tempHome)
			setenvXDG(t, "XDG_STATE_HOME", "")

			statePath, err := GetLogsPath()
			require.NoError(t, err)

			expectedPath := filepath.Join(tempHome, ".local", "state", "system-bridge")
			assert.Equal(t, expectedPath, statePath)
			assert.DirExists(t, statePath)
		}
	})

	t.Run("Get logs path with XDG_STATE_HOME", func(t *testing.T) {
		if runtime.GOOS == "darwin" {
			t.Skip("Logs go in Library/Logs on macOS, whatever XDG_STATE_HOME says")
		}

		tempXDG, err := os.MkdirTemp("", "xdg-state-*")
		require.NoError(t, err)
		defer func() {
			err := os.RemoveAll(tempXDG)
			if err != nil {
				t.Fatalf("failed to remove temp dir: %v", err)
			}
		}()

		t.Setenv("SYSTEM_BRIDGE_LOG_DIR", "")
		setenvXDG(t, "XDG_STATE_HOME", tempXDG)

		statePath, err := GetLogsPath()
		require.NoError(t, err)

		expectedPath := filepath.Join(tempXDG, "system-bridge")
		if runtime.GOOS == "windows" {
			expectedPath = filepath.Join(expectedPath, "logs")
		}
		assert.Equal(t, expectedPath, statePath)
		assert.DirExists(t, statePath)
	})
}

func TestGetLogFilePath(t *testing.T) {
	tempDir, err := os.MkdirTemp("", "system-bridge-state-*")
	require.NoError(t, err)
	defer func() {
		err := os.RemoveAll(tempDir)
		if err != nil {
			t.Fatalf("failed to remove temp dir: %v", err)
		}
	}()

	t.Setenv("SYSTEM_BRIDGE_LOG_DIR", tempDir)

	logPath, err := GetLogFilePath(time.Date(2026, time.March, 8, 12, 0, 0, 0, time.UTC))
	require.NoError(t, err)
	assert.Equal(t, filepath.Join(tempDir, "2026-03-08.log"), logPath)
}

func TestPathIntegration(t *testing.T) {
	t.Run("Config and data paths work together", func(t *testing.T) {
		tempDir, err := os.MkdirTemp("", "system-bridge-test-*")
		require.NoError(t, err)
		defer func() {
			err := os.RemoveAll(tempDir)
			if err != nil {
				t.Fatalf("failed to remove temp dir: %v", err)
			}
		}()

		t.Setenv("SYSTEM_BRIDGE_CONFIG_DIR", tempDir)

		// Get config path
		configPath, err := GetConfigPath()
		require.NoError(t, err)
		assert.Equal(t, tempDir, configPath)
		assert.DirExists(t, configPath)

		// Get data path
		dataPath, err := GetDataPath()
		require.NoError(t, err)
		expectedDataPath := filepath.Join(tempDir, "data")
		assert.Equal(t, expectedDataPath, dataPath)
		assert.DirExists(t, dataPath)

		// Verify data path is inside config path
		relPath, err := filepath.Rel(configPath, dataPath)
		require.NoError(t, err)
		assert.Equal(t, "data", relPath)
	})
}

func TestJoinWithin(t *testing.T) {
	root := t.TempDir()
	base := filepath.Join(root, "base")
	outsideDir := filepath.Join(root, "outside")
	for _, dir := range []string{filepath.Join(base, "sub"), outsideDir} {
		require.NoError(t, os.MkdirAll(dir, 0o755))
	}
	require.NoError(t, os.WriteFile(filepath.Join(base, "..hidden.txt"), nil, 0o600))
	symlink := func(target, link string) {
		t.Helper()
		if err := os.Symlink(target, link); err != nil {
			t.Skipf("symlinks are not available: %v", err)
		}
	}
	symlink(filepath.Join(base, "sub"), filepath.Join(base, "link-in"))
	symlink(outsideDir, filepath.Join(base, "link-out"))
	symlink(filepath.Join(root, "missing"), filepath.Join(base, "link-dangling"))
	symlinkedBase := filepath.Join(root, "base-link")
	symlink(base, symlinkedBase)
	// Absolute client paths are joined onto the base, so they stay inside it
	absolute := string(filepath.Separator) + "etc"

	for _, test := range []struct {
		name, base, path string
		want             string
		outside          bool
	}{
		{"empty", base, "", base, false},
		{"dot", base, ".", base, false},
		{"subfolder", base, "sub", filepath.Join(base, "sub"), false},
		{"file named with leading dots", base, "..hidden.txt", filepath.Join(base, "..hidden.txt"), false},
		{"missing path", base, "missing/file", filepath.Join(base, "missing", "file"), false},
		{"absolute path joined onto the base", base, absolute, filepath.Join(base, "etc"), false},
		{"up and back in", base, "sub/../sub", filepath.Join(base, "sub"), false},
		{"parent", base, "..", "", true},
		{"parent with slash", base, "../", "", true},
		{"sibling with the base's name as prefix", base, "../base-other", "", true},
		{"up out of a subfolder", base, "sub/../..", "", true},
		{"symlink inside the base", base, "link-in", filepath.Join(base, "link-in"), false},
		{"symlink out of the base", base, "link-out", "", true},
		{"below a symlink out of the base", base, "link-out/new", "", true},
		{"dangling symlink", base, "link-dangling", filepath.Join(base, "link-dangling"), false},
		{"symlinked base", symlinkedBase, "sub", filepath.Join(symlinkedBase, "sub"), false},
		{"symlinked base, out of it", symlinkedBase, "link-out", "", true},
		{"base that doesn't exist", filepath.Join(root, "nope"), "sub", filepath.Join(root, "nope", "sub"), false},
	} {
		t.Run(test.name, func(t *testing.T) {
			got, err := JoinWithin(test.base, test.path)
			if test.outside {
				require.ErrorIs(t, err, ErrOutsideBase)
				return
			}
			require.NoError(t, err)
			assert.Equal(t, test.want, got)
		})
	}
}

func TestPathPermissions(t *testing.T) {
	t.Run("Created directories have correct permissions", func(t *testing.T) {
		if runtime.GOOS == "windows" {
			t.Skip("Permission bits are not enforced on Windows; skipping test.")
		}
		tempDir, err := os.MkdirTemp("", "system-bridge-test-*")
		require.NoError(t, err)
		defer func() {
			err := os.RemoveAll(tempDir)
			if err != nil {
				t.Fatalf("failed to remove temp dir: %v", err)
			}
		}()

		configDir := filepath.Join(tempDir, "config")
		t.Setenv("SYSTEM_BRIDGE_CONFIG_DIR", configDir)

		// Get config path (should create directory)
		configPath, err := GetConfigPath()
		require.NoError(t, err)

		// Check permissions
		info, err := os.Stat(configPath)
		require.NoError(t, err)
		assert.Equal(t, os.FileMode(0755), info.Mode().Perm())

		// Get data path (should create directory)
		dataPath, err := GetDataPath()
		require.NoError(t, err)

		// Check permissions
		info, err = os.Stat(dataPath)
		require.NoError(t, err)
		assert.Equal(t, os.FileMode(0755), info.Mode().Perm())

		logsDir := filepath.Join(tempDir, "logs")
		t.Setenv("SYSTEM_BRIDGE_LOG_DIR", logsDir)

		logsPath, err := GetLogsPath()
		require.NoError(t, err)

		info, err = os.Stat(logsPath)
		require.NoError(t, err)
		assert.Equal(t, os.FileMode(0700), info.Mode().Perm())
	})
}
