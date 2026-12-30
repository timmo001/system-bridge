package data_module

import (
	"context"
	"fmt"

	"github.com/timmo001/system-bridge/services"
	"github.com/timmo001/system-bridge/settings"
	"github.com/timmo001/system-bridge/types"
)

// ServicesModule reads the services providers in the settings. With none it
// reports empty lists. When the settings can't be loaded, it reports the last
// known providers as failed, so clients don't take an old report as current.
type ServicesModule struct{}

func (ServicesModule) Name() types.ModuleName { return types.ModuleServices }

func (ServicesModule) Update(ctx context.Context) (any, error) {
	cfg, err := settings.Load()
	if err != nil {
		err = fmt.Errorf("couldn't load settings: %w", err)
		if data, ok := services.Default.Fail(err); ok {
			return data, nil
		}
		return nil, err
	}
	return services.Default.Read(ctx, cfg.Services.Providers), nil
}
