package utils

import (
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"time"

	"github.com/adrg/xdg"
)

const logDirPermissions os.FileMode = 0700

// ErrOutsideBase is returned for a path that leaves its base directory
var ErrOutsideBase = errors.New("path is outside the base directory")

// outside reports whether path is not base or inside it, by name alone
func outside(base, path string) bool {
	rel, err := filepath.Rel(base, path)
	return err != nil || rel == ".." || strings.HasPrefix(rel, ".."+string(filepath.Separator)) || filepath.IsAbs(rel)
}

// resolveExisting resolves the symlinks in the part of a path that exists,
// and keeps the rest as it is
func resolveExisting(path string) (string, error) {
	resolved, err := filepath.EvalSymlinks(path)
	if err == nil {
		return resolved, nil
	}
	parent := filepath.Dir(path)
	if !errors.Is(err, fs.ErrNotExist) || parent == path {
		return "", err
	}
	resolvedParent, err := resolveExisting(parent)
	if err != nil {
		return "", err
	}
	return filepath.Join(resolvedParent, filepath.Base(path)), nil
}

// JoinWithin joins a path a client gave onto a base directory, and refuses a
// result outside it, such as "../../etc" or a symlink in the base that leads
// out of it. The base may itself be a symlink, and a symlink that stays
// inside the base is fine. It returns the joined path, not the resolved one.
// A symlink made between this check and the use of the path isn't caught.
func JoinWithin(base, path string) (string, error) {
	full := filepath.Join(base, path)
	if outside(base, full) {
		return "", ErrOutsideBase
	}
	realBase, err := resolveExisting(base)
	if err != nil {
		return "", ErrOutsideBase
	}
	realFull, err := resolveExisting(full)
	if err != nil || outside(realBase, realFull) {
		return "", ErrOutsideBase
	}
	return full, nil
}

// GetConfigPath returns the path to the config directory: in the user's data
// directory, such as ~/.local/share on Linux, ~/Library/Application Support
// on macOS and LocalAppData on Windows, unless SYSTEM_BRIDGE_CONFIG_DIR sets
// one
func GetConfigPath() (string, error) {
	configDirPath := os.Getenv("SYSTEM_BRIDGE_CONFIG_DIR")
	if configDirPath == "" {
		configDirPath = filepath.Join(xdg.DataHome, "system-bridge", "v5")
	}

	// Ensure the path is absolute
	if !filepath.IsAbs(configDirPath) {
		return "", fmt.Errorf("config directory path must be absolute")
	}

	// Clean the path and create the config directory if it doesn't exist
	configDirPath = filepath.Clean(configDirPath)
	if err := os.MkdirAll(configDirPath, 0755); err != nil {
		return "", fmt.Errorf("could not create config directory: %w", err)
	}

	return configDirPath, nil
}

// GetDataPath returns the path to the data directory
func GetDataPath() (string, error) {
	configPath, err := GetConfigPath()
	if err != nil {
		return "", err
	}

	dataPath := filepath.Join(configPath, "data")
	dataPath = filepath.Clean(dataPath)

	// Create the data directory if it doesn't exist
	if err := os.MkdirAll(dataPath, 0755); err != nil {
		return "", fmt.Errorf("could not create data directory: %w", err)
	}

	return dataPath, nil
}

// GetLogsPath returns the path to the logs directory.
func GetLogsPath() (string, error) {
	logsDirPath := os.Getenv("SYSTEM_BRIDGE_LOG_DIR")
	if logsDirPath == "" {
		switch runtime.GOOS {
		case "windows":
			logsDirPath = filepath.Join(xdg.StateHome, "system-bridge", "logs")
		case "darwin":
			// xdg's state directory on macOS is Application Support, but
			// logs belong in Library/Logs
			logsDirPath = filepath.Join(xdg.Home, "Library", "Logs", "system-bridge")
		default:
			logsDirPath = filepath.Join(xdg.StateHome, "system-bridge")
		}
	}

	if !filepath.IsAbs(logsDirPath) {
		return "", fmt.Errorf("logs directory path must be absolute")
	}

	logsDirPath = filepath.Clean(logsDirPath)
	if err := os.MkdirAll(logsDirPath, logDirPermissions); err != nil {
		return "", fmt.Errorf("could not create logs directory: %w", err)
	}
	if err := os.Chmod(logsDirPath, logDirPermissions); err != nil {
		return "", fmt.Errorf("could not set logs directory permissions: %w", err)
	}

	return logsDirPath, nil
}

// GetLogFilePath returns the path to the daily log file.
func GetLogFilePath(now time.Time) (string, error) {
	logsPath, err := GetLogsPath()
	if err != nil {
		return "", err
	}

	return filepath.Join(logsPath, now.Format("2006-01-02")+".log"), nil
}
