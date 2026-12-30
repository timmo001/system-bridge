package data_module

import (
	"context"
	"encoding/json"
	"os"
	"path/filepath"
	"testing"

	"github.com/spf13/viper"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"github.com/timmo001/system-bridge/services"
	"github.com/timmo001/system-bridge/types"
)

const busyProvider = `{"version":1,"busy":[{"item":"backup","label":"Backup"}],` +
	`"items":[{"id":"backup","label":"Backup","kind":"timer","health":"running","busy":true}]}`

// servicesSettings points the settings at a temporary directory, with a new
// reader, and returns a function that writes settings.json
func servicesSettings(t *testing.T) func(content string) {
	t.Helper()
	dir := t.TempDir()
	t.Setenv("SYSTEM_BRIDGE_CONFIG_DIR", dir)

	// Viper keeps every directory it has been given and reads the first with
	// a settings.json, so without this an earlier test's directory, which can
	// be the real one, would be read instead
	viper.Reset()

	before := services.Default
	services.Default = services.NewReader()
	t.Cleanup(func() {
		services.Default = before
		viper.Reset()
	})

	return func(content string) {
		t.Helper()
		require.NoError(t, os.WriteFile(filepath.Join(dir, "settings.json"), []byte(content), 0o600))
	}
}

// providerSettings is a settings.json with one provider that's busy
func providerSettings(t *testing.T) string {
	t.Helper()
	content, err := json.Marshal(map[string]any{"services": map[string]any{"providers": []map[string]any{
		{"id": "dot", "list": []string{"sh", "-c", "echo '" + busyProvider + "'"}},
	}}})
	require.NoError(t, err)
	return string(content)
}

func updateServices(t *testing.T) types.ServicesData {
	t.Helper()
	data, err := ServicesModule{}.Update(context.Background())
	require.NoError(t, err)
	require.IsType(t, types.ServicesData{}, data)
	return data.(types.ServicesData)
}

func TestServicesUnreadableSettingsFailEveryProvider(t *testing.T) {
	for name, broken := range map[string]string{
		"not JSON": `{"services":`,
		"invalid":  `{"services":{"providers":[{"id":"dot","list":[]}]}}`,
	} {
		t.Run(name, func(t *testing.T) {
			write := servicesSettings(t)
			write(providerSettings(t))
			good := updateServices(t)
			require.Len(t, good.Providers, 1)
			require.Nil(t, good.Providers[0].Error)
			require.Len(t, good.Items, 1)

			write(broken)
			failed := updateServices(t)
			require.Len(t, failed.Providers, 1)
			assert.Equal(t, "dot", failed.Providers[0].ID)
			require.NotNil(t, failed.Providers[0].Error)
			assert.Contains(t, *failed.Providers[0].Error, "load settings")
			assert.Equal(t, good.Providers[0].Updated, failed.Providers[0].Updated, "keeps when it last read")
			require.Len(t, failed.Items, 1)
			assert.Equal(t, types.ServiceHealthStale, failed.Items[0].Health)
			assert.Equal(t, good.Busy, failed.Busy, "still busy, rather than reading as idle")

			write(providerSettings(t))
			recovered := updateServices(t)
			require.Len(t, recovered.Providers, 1)
			assert.Nil(t, recovered.Providers[0].Error)
			assert.Equal(t, good.Items, recovered.Items)
		})
	}
}

func TestServicesUnreadableSettingsWithNoProvidersToFail(t *testing.T) {
	write := servicesSettings(t)
	write(`{"services":`)
	_, err := ServicesModule{}.Update(context.Background())
	require.Error(t, err, "nothing read yet")

	// An empty report would look like nothing is configured
	write(`{}`)
	assert.Empty(t, updateServices(t).Providers)
	write(`{"services":`)
	_, err = ServicesModule{}.Update(context.Background())
	require.Error(t, err, "no providers to mark as failed")
}
