package event_handler

import (
	"log/slog"
	"os"

	"github.com/go-viper/mapstructure/v2"
	"github.com/timmo001/system-bridge/event"
	"github.com/timmo001/system-bridge/utils"
)

type GetFilesRequestData struct {
	BaseDirectory string `json:"base" mapstructure:"base"`
	Path          string `json:"path,omitempty" mapstructure:"path,omitempty"`
}

type GetFilesResponseData = []GetFileResponseData

func GetFiles(path string) []GetFileResponseData {
	files, err := os.ReadDir(path)
	if err != nil {
		slog.Error("Failed to read directory", "error", err)
		return nil
	}

	responseData := []GetFileResponseData{}
	for _, file := range files {
		// ReadDir lists names that Stat cannot follow, such as a broken symlink.
		// Skip those entries; dereferencing a nil result crashes the process.
		fileInfo := GetFileInfo(path, file.Name())
		if fileInfo == nil {
			continue
		}
		responseData = append(responseData, *fileInfo)
	}
	return responseData
}

func RegisterGetFilesHandler(router *event.MessageRouter) {
	router.RegisterSimpleHandler(event.EventGetFiles, func(connection string, message event.Message) event.MessageResponse {
		slog.Debug("Received get files event", "message", message)

		var data GetFilesRequestData
		if err := mapstructure.Decode(message.Data, &data); err != nil {
			return event.MessageResponse{
				ID:      message.ID,
				Type:    event.ResponseTypeError,
				Subtype: event.ResponseSubtypeBadRequest,
				Message: "Invalid request data format: " + err.Error(),
			}
		}

		// Get base directory
		baseDirectory := GetDirectory(router, data.BaseDirectory)
		if baseDirectory == nil {
			return event.MessageResponse{
				ID:      message.ID,
				Type:    event.ResponseTypeError,
				Subtype: event.ResponseSubtypeBadDirectory,
			}
		}

		// Validate base directory path is not empty
		if baseDirectory.Path == "" {
			slog.Error("Base directory path is empty", "base", data.BaseDirectory)
			return event.MessageResponse{
				ID:      message.ID,
				Type:    event.ResponseTypeError,
				Subtype: event.ResponseSubtypeBadDirectory,
				Message: "Base directory path is empty",
			}
		}

		// Get files
		directory := baseDirectory.Path
		if data.Path != "" {
			joined, err := utils.JoinWithin(baseDirectory.Path, data.Path)
			if err != nil {
				return event.MessageResponse{
					ID:      message.ID,
					Type:    event.ResponseTypeError,
					Subtype: event.ResponseSubtypeBadPath,
					Message: "Path is outside the base directory",
				}
			}
			directory = joined
		}
		files := GetFiles(directory)

		return event.MessageResponse{
			ID:      message.ID,
			Type:    event.ResponseTypeFiles,
			Subtype: event.ResponseSubtypeNone,
			Data:    files,
			Message: "Got files",
		}
	})
}
