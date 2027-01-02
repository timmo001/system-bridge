package data

import (
	"context"
	"errors"
	"math"
	"os"
	"path/filepath"
	"strconv"
	"testing"
	"time"

	"github.com/shirou/gopsutil/v4/host"
	"github.com/spf13/viper"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"github.com/timmo001/system-bridge/bus"
	"github.com/timmo001/system-bridge/services"
	"github.com/timmo001/system-bridge/types"
)

// Mock updater for testing
type mockUpdater struct {
	name types.ModuleName
	data any
	err  error
}

func (m mockUpdater) Name() types.ModuleName {
	return m.name
}

func (m mockUpdater) Update(ctx context.Context) (any, error) {
	if m.err != nil {
		return nil, m.err
	}
	return m.data, nil
}

func TestNewDataStore(t *testing.T) {
	t.Setenv("SYSTEM_BRIDGE_CONFIG_DIR", t.TempDir())

	t.Run("Create new data store", func(t *testing.T) {
		ds, err := NewDataStore()
		require.NoError(t, err)
		assert.NotNil(t, ds)
		assert.NotNil(t, ds.registry)

		// Check that default modules are registered
		expectedModules := []types.ModuleName{
			types.ModuleAudio,
			types.ModuleBattery,
			types.ModuleBluetooth,
			types.ModuleCameras,
			types.ModuleCPU,
			types.ModuleDesktop,
			types.ModuleDisks,
			types.ModuleDisplays,
			types.ModuleGPUs,
			types.ModuleMedia,
			types.ModuleMemory,
			types.ModuleNetworks,
			types.ModuleProcesses,
			types.ModuleSensors,
			types.ModuleSystem,
		}

		for _, moduleName := range expectedModules {
			_, exists := ds.registry[moduleName]
			assert.True(t, exists, "Module %s should be registered", moduleName)
		}
	})
}

func TestDataStore_Register(t *testing.T) {
	t.Run("Register new module", func(t *testing.T) {
		ds := &DataStore{registry: make(map[types.ModuleName]types.Module)}

		mockMod := mockUpdater{
			name: "test-module",
			data: map[string]string{"test": "data"},
		}

		ds.Register(mockMod)

		module, exists := ds.registry["test-module"]
		assert.True(t, exists)
		assert.Equal(t, types.ModuleName("test-module"), module.Name)
		assert.Equal(t, mockMod, module.Updater)
	})

	t.Run("Register multiple modules", func(t *testing.T) {
		ds := &DataStore{registry: make(map[types.ModuleName]types.Module)}

		mock1 := mockUpdater{name: "module1", data: "data1"}
		mock2 := mockUpdater{name: "module2", data: "data2"}

		ds.Register(mock1)
		ds.Register(mock2)

		assert.Len(t, ds.registry, 2)

		module1, exists1 := ds.registry["module1"]
		assert.True(t, exists1)
		assert.Equal(t, types.ModuleName("module1"), module1.Name)

		module2, exists2 := ds.registry["module2"]
		assert.True(t, exists2)
		assert.Equal(t, types.ModuleName("module2"), module2.Name)
	})
}

func TestDataStore_GetModule(t *testing.T) {
	// Create a temporary directory for testing
	tempDir, err := os.MkdirTemp("", "system-bridge-test-*")
	require.NoError(t, err)
	defer func() {
		if err := os.RemoveAll(tempDir); err != nil {
			t.Logf("failed to remove temp dir: %v", err)
		}
	}()

	// Set the config directory to our temp directory
	t.Setenv("SYSTEM_BRIDGE_CONFIG_DIR", tempDir)

	t.Run("Get existing module with data", func(t *testing.T) {
		ds := &DataStore{registry: make(map[types.ModuleName]types.Module)}

		testData := map[string]string{"key": "value"}
		mockMod := mockUpdater{
			name: "test-module",
			data: testData,
		}

		ds.Register(mockMod)

		// Set module data using SetModuleData so it is persisted
		err := ds.SetModuleData("test-module", testData)
		require.NoError(t, err)

		retrievedModule, err := ds.GetModule("test-module")
		require.NoError(t, err)
		assert.Equal(t, types.ModuleName("test-module"), retrievedModule.Name)
		assert.Equal(t, testData, retrievedModule.Data)
		assert.NotEmpty(t, retrievedModule.Updated)
	})

	t.Run("Get module that doesn't exist", func(t *testing.T) {
		ds := &DataStore{registry: make(map[types.ModuleName]types.Module)}

		_, err := ds.GetModule("non-existent")
		assert.Error(t, err)
		assert.Contains(t, err.Error(), "not found in registry")
	})

	t.Run("Get module with nil data triggers refresh", func(t *testing.T) {
		ds := &DataStore{registry: make(map[types.ModuleName]types.Module)}

		mockMod := mockUpdater{
			name: "test-module",
			data: map[string]string{"refreshed": "data"},
		}

		ds.Register(mockMod)

		// Module should have nil data initially
		module, err := ds.GetModule("test-module")
		require.NoError(t, err)
		assert.Equal(t, types.ModuleName("test-module"), module.Name)
		// Data might still be nil if loading from file fails, which is expected in this test
	})
}

func TestDataStore_SetModuleData(t *testing.T) {
	// Create a temporary directory for testing
	tempDir, err := os.MkdirTemp("", "system-bridge-test-*")
	require.NoError(t, err)
	defer func() {
		if err := os.RemoveAll(tempDir); err != nil {
			t.Logf("failed to remove temp dir: %v", err)
		}
	}()

	// Set the config directory to our temp directory
	t.Setenv("SYSTEM_BRIDGE_CONFIG_DIR", tempDir)

	t.Run("Set module data successfully", func(t *testing.T) {
		ds := &DataStore{registry: make(map[types.ModuleName]types.Module)}

		mockMod := mockUpdater{
			name: "test-module",
		}

		ds.Register(mockMod)

		testData := map[string]interface{}{
			"cpu_usage": 45.5,
			"cores":     8,
		}

		err := ds.SetModuleData("test-module", testData)
		require.NoError(t, err)

		// Verify data was set
		module := ds.registry["test-module"]
		assert.Equal(t, testData, module.Data)
		assert.NotEmpty(t, module.Updated)

		// Verify data file was created
		dataPath := filepath.Join(tempDir, "data", "test-module.json")
		assert.FileExists(t, dataPath)
	})

	t.Run("Set data for non-existent module", func(t *testing.T) {
		ds := &DataStore{registry: make(map[types.ModuleName]types.Module)}

		err := ds.SetModuleData("non-existent", map[string]string{"test": "data"})
		assert.Error(t, err)
		assert.Contains(t, err.Error(), "not found in registry")
	})

	t.Run("Set data registers a lazy module", func(t *testing.T) {
		ds, err := NewDataStore()
		require.NoError(t, err)
		assert.NotContains(t, ds.registry, types.ModuleDiscord)

		err = ds.SetModuleData(types.ModuleDiscord, types.DiscordData{})
		require.NoError(t, err)
		assert.Contains(t, ds.registry, types.ModuleDiscord)
	})

	t.Run("Set module data updates timestamp", func(t *testing.T) {
		ds := &DataStore{registry: make(map[types.ModuleName]types.Module)}

		mockMod := mockUpdater{name: "test-module"}
		ds.Register(mockMod)

		// Set data first time
		err := ds.SetModuleData("test-module", "data1")
		require.NoError(t, err)

		firstUpdate := ds.registry["test-module"].Updated
		assert.NotEmpty(t, firstUpdate)

		// Wait a bit and set data again
		time.Sleep(1100 * time.Millisecond) // Ensure RFC3339 timestamp changes

		err = ds.SetModuleData("test-module", "data2")
		require.NoError(t, err)

		secondUpdate := ds.registry["test-module"].Updated
		assert.NotEmpty(t, secondUpdate)
		assert.NotEqual(t, firstUpdate, secondUpdate)
	})
}

func TestDataStore_GetRegisteredModules(t *testing.T) {
	t.Run("Get registered modules", func(t *testing.T) {
		ds := &DataStore{registry: make(map[types.ModuleName]types.Module)}

		mock1 := mockUpdater{name: "module1"}
		mock2 := mockUpdater{name: "module2"}
		mock3 := mockUpdater{name: "module3"}

		ds.Register(mock1)
		ds.Register(mock2)
		ds.Register(mock3)

		updaters := ds.GetRegisteredModules()
		assert.Len(t, updaters, 3)

		// Check that all updaters are present
		names := make(map[types.ModuleName]bool)
		for _, updater := range updaters {
			names[updater.Name()] = true
		}

		assert.True(t, names["module1"])
		assert.True(t, names["module2"])
		assert.True(t, names["module3"])
	})

	t.Run("Get registered modules from empty store", func(t *testing.T) {
		ds := &DataStore{registry: make(map[types.ModuleName]types.Module)}

		updaters := ds.GetRegisteredModules()
		assert.Len(t, updaters, 0)
		assert.NotNil(t, updaters)
	})
}

func TestDataStore_GetAllModuleData(t *testing.T) {
	t.Run("Get all module data", func(t *testing.T) {
		ds := &DataStore{registry: make(map[types.ModuleName]types.Module)}

		// Register modules with data
		mock1 := mockUpdater{name: "module1"}
		mock2 := mockUpdater{name: "module2"}

		ds.Register(mock1)
		ds.Register(mock2)

		// Set data for modules
		module1 := ds.registry["module1"]
		module1.Data = "data1"
		ds.registry["module1"] = module1

		module2 := ds.registry["module2"]
		module2.Data = "data2"
		ds.registry["module2"] = module2

		allData := ds.GetAllModuleData()
		assert.Len(t, allData, 2)
		assert.Equal(t, "data1", allData["module1"])
		assert.Equal(t, "data2", allData["module2"])
	})

	t.Run("Get all module data with nil data", func(t *testing.T) {
		ds := &DataStore{registry: make(map[types.ModuleName]types.Module)}

		mock := mockUpdater{name: "module-with-nil-data"}
		ds.Register(mock)

		allData := ds.GetAllModuleData()
		assert.Len(t, allData, 1)
		assert.Nil(t, allData["module-with-nil-data"])
	})
}

func TestDataStore_ConcurrentAccess(t *testing.T) {
	t.Run("Concurrent register and get operations", func(t *testing.T) {
		ds := &DataStore{registry: make(map[types.ModuleName]types.Module)}

		// Number of goroutines to run concurrently
		numGoroutines := 10
		done := make(chan bool, numGoroutines*2)

		// Register modules concurrently
		for i := 0; i < numGoroutines; i++ {
			go func(id int) {
				mock := mockUpdater{
					name: types.ModuleName("module-" + strconv.Itoa(id)),
					data: "data-" + strconv.Itoa(id),
				}
				ds.Register(mock)
				done <- true
			}(i)
		}

		// Get registered modules concurrently
		for i := 0; i < numGoroutines; i++ {
			go func() {
				ds.GetRegisteredModules()
				done <- true
			}()
		}

		// Wait for all goroutines to complete
		for i := 0; i < numGoroutines*2; i++ {
			<-done
		}

		// Verify all modules were registered
		updaters := ds.GetRegisteredModules()
		assert.Len(t, updaters, numGoroutines)
	})
}

func TestDataStore_ModuleLifecycle(t *testing.T) {
	// Create a temporary directory for testing
	tempDir, err := os.MkdirTemp("", "system-bridge-test-*")
	require.NoError(t, err)
	defer func() {
		if err := os.RemoveAll(tempDir); err != nil {
			t.Logf("failed to remove temp dir: %v", err)
		}
	}()

	// Set the config directory to our temp directory
	t.Setenv("SYSTEM_BRIDGE_CONFIG_DIR", tempDir)

	t.Run("Complete module lifecycle", func(t *testing.T) {
		ds := &DataStore{registry: make(map[types.ModuleName]types.Module)}

		// 1. Register module
		mockMod := mockUpdater{
			name: "lifecycle-test",
			data: map[string]interface{}{"initial": "data"},
		}
		ds.Register(mockMod)

		// 2. Set initial data
		initialData := map[string]interface{}{
			"status": "active",
			"value":  100,
		}
		err := ds.SetModuleData("lifecycle-test", initialData)
		require.NoError(t, err)

		// 3. Get module and verify data
		module, err := ds.GetModule("lifecycle-test")
		require.NoError(t, err)
		assert.Equal(t, initialData, module.Data)
		assert.NotEmpty(t, module.Updated)

		// 4. Update data
		updatedData := map[string]interface{}{
			"status": "updated",
			"value":  200,
		}
		err = ds.SetModuleData("lifecycle-test", updatedData)
		require.NoError(t, err)

		// 5. Verify updated data
		module, err = ds.GetModule("lifecycle-test")
		require.NoError(t, err)
		assert.Equal(t, updatedData, module.Data)

		// 6. Verify in all module data
		allData := ds.GetAllModuleData()
		assert.Equal(t, updatedData, allData["lifecycle-test"])
	})
}

func TestDataStore_TriggerModuleUpdate(t *testing.T) {
	t.Setenv("SYSTEM_BRIDGE_CONFIG_DIR", t.TempDir())

	t.Run("Trigger module update successfully", func(t *testing.T) {
		ds := &DataStore{registry: make(map[types.ModuleName]types.Module)}

		mockMod := mockUpdater{
			name: types.ModuleMedia,
			data: map[string]string{"status": "playing", "title": "Test Song"},
		}

		ds.Register(mockMod)

		// Trigger the update
		err := ds.TriggerModuleUpdate(types.ModuleMedia)
		require.NoError(t, err)

		// Verify the module data was updated
		module, exists := ds.registry[types.ModuleMedia]
		assert.True(t, exists)
		assert.Equal(t, mockMod.data, module.Data)
		assert.NotEmpty(t, module.Updated)
	})

	t.Run("Trigger module update for non-existent module", func(t *testing.T) {
		ds := &DataStore{registry: make(map[types.ModuleName]types.Module)}

		err := ds.TriggerModuleUpdate("non-existent-module")
		assert.Error(t, err)
		assert.Contains(t, err.Error(), "not found in registry")
	})

	t.Run("Trigger module update with empty module name", func(t *testing.T) {
		ds := &DataStore{registry: make(map[types.ModuleName]types.Module)}

		err := ds.TriggerModuleUpdate("")
		assert.Error(t, err)
		assert.Contains(t, err.Error(), "module name cannot be empty")
	})
}

func TestDataStore_ModuleDiagnostics(t *testing.T) {
	t.Setenv("SYSTEM_BRIDGE_CONFIG_DIR", t.TempDir())

	ds := &DataStore{registry: make(map[types.ModuleName]types.Module)}
	ds.Register(mockUpdater{name: "b-failing", err: errors.New("no devices")})
	ds.Register(mockUpdater{name: "a-working", data: "data"})

	require.Error(t, ds.TriggerModuleUpdate("b-failing"))
	ds.RecordModuleFailure("b-failing", errors.New("still no devices"))
	require.NoError(t, ds.TriggerModuleUpdate("a-working"))

	modules := ds.ModuleDiagnostics()
	require.Len(t, modules, 2)

	working := modules[0]
	assert.Equal(t, types.ModuleName("a-working"), working.Name)
	assert.True(t, working.HasData)
	assert.NotNil(t, working.Updated)
	assert.Zero(t, working.Failures)
	assert.Nil(t, working.LastError)

	failing := modules[1]
	assert.Equal(t, types.ModuleName("b-failing"), failing.Name)
	assert.False(t, failing.HasData)
	assert.Nil(t, failing.Updated)
	assert.Equal(t, 2, failing.Failures)
	require.NotNil(t, failing.LastError)
	assert.Equal(t, "still no devices", *failing.LastError)
	assert.NotNil(t, failing.LastErrorAt)

	// A success resets the count but keeps the last error
	require.NoError(t, ds.SetModuleData("b-failing", "recovered"))
	failing = ds.ModuleDiagnostics()[1]
	assert.True(t, failing.HasData)
	assert.Zero(t, failing.Failures)
	require.NotNil(t, failing.LastError)
	assert.Equal(t, "still no devices", *failing.LastError)

	// Data that can't be encoded counts as a failure, however it arrives
	ds.Register(mockUpdater{name: "c-unencodable", data: math.NaN()})
	require.Error(t, ds.TriggerModuleUpdate("c-unencodable"))
	require.Error(t, ds.SetModuleData("c-unencodable", math.NaN()))
	unencodable := ds.ModuleDiagnostics()[2]
	assert.False(t, unencodable.HasData)
	assert.Equal(t, 2, unencodable.Failures)
	require.NotNil(t, unencodable.LastError)
	assert.Contains(t, *unencodable.LastError, "unsupported value: NaN")
}

// Clients ask for the system data before its first update, when only the file
// from the last run is there. A boot time from before a restart would tell
// them the computer had only slept.
func TestDataStore_SavedSystemDataHasThisBootTime(t *testing.T) {
	t.Setenv("SYSTEM_BRIDGE_CONFIG_DIR", t.TempDir())

	file, err := moduleDataFile(types.ModuleSystem)
	require.NoError(t, err)
	require.NoError(t, os.WriteFile(file, []byte(`{"module":"system","data":{"boot_time":1700000000,"hostname":"saved"},"updated":"2023-11-14T22:13:20Z"}`), 0o600))
	bootTime, err := host.BootTime()
	require.NoError(t, err)

	ds, err := NewDataStore()
	require.NoError(t, err)
	module, err := ds.GetModule(types.ModuleSystem)
	require.NoError(t, err)

	data, ok := module.Data.(map[string]any)
	require.True(t, ok)
	assert.Equal(t, "saved", data["hostname"])
	// The clock being set can move it by a second between the two readings
	assert.InDelta(t, bootTime, data["boot_time"], 2)
}

// Clients get the last run's services until the first read. If the settings
// can't be loaded by then, that report mustn't keep looking current.
func TestDataStore_SavedServicesFailWithUnreadableSettings(t *testing.T) {
	dir := t.TempDir()
	t.Setenv("SYSTEM_BRIDGE_CONFIG_DIR", dir)
	// Viper keeps every directory it has been given, so forget them all
	viper.Reset()
	before := services.Default
	services.Default = services.NewReader()
	t.Cleanup(func() {
		services.Default = before
		viper.Reset()
	})

	file, err := moduleDataFile(types.ModuleServices)
	require.NoError(t, err)
	require.NoError(t, os.WriteFile(file, []byte(`{"module":"services","data":{"providers":[{"id":"dot","updated":1000,"error":null}],`+
		`"items":[{"provider":"dot","id":"backup","label":"Backup","kind":"timer","health":"ok"}],`+
		`"busy":[{"provider":"dot","item":"backup","label":"Backup","since":null}],"errors":[]},"updated":"2023-11-14T22:13:20Z"}`), 0o600))
	settingsFile := filepath.Join(dir, "settings.json")
	require.NoError(t, os.WriteFile(settingsFile, []byte(`{"services":`), 0o600))

	ds, err := NewDataStore()
	require.NoError(t, err)
	read := func() types.ServicesData {
		require.NoError(t, ds.TriggerModuleUpdate(types.ModuleServices))
		data, ok := ds.GetAllModuleData()[types.ModuleServices].(types.ServicesData)
		require.True(t, ok)
		return data
	}

	failed := read()
	require.Len(t, failed.Providers, 1)
	require.NotNil(t, failed.Providers[0].Error)
	assert.Contains(t, *failed.Providers[0].Error, "load settings")
	require.NotNil(t, failed.Providers[0].Updated)
	assert.Equal(t, int64(1000), *failed.Providers[0].Updated, "keeps when it last read")
	require.Len(t, failed.Items, 1)
	assert.Equal(t, types.ServiceHealthStale, failed.Items[0].Health)
	assert.Len(t, failed.Busy, 1, "still busy, rather than reading as idle")

	require.NoError(t, os.WriteFile(settingsFile, []byte(`{"services":{"providers":[{"id":"dot","list":["echo","{\"version\":1,\"items\":[]}"]}]}}`), 0o600))
	recovered := read()
	require.Len(t, recovered.Providers, 1)
	assert.Nil(t, recovered.Providers[0].Error)
}

// A full or read-only disk must not stop live data
func TestDataStore_FailedSaveStillUpdatesClients(t *testing.T) {
	dir := t.TempDir()
	t.Setenv("SYSTEM_BRIDGE_CONFIG_DIR", dir)
	// A file where the data directory goes fails every save, even for root
	dataPath := filepath.Join(dir, "data")
	require.NoError(t, os.WriteFile(dataPath, nil, 0o600))

	updates := make(chan any, 2)
	bus.GetInstance().Subscribe(bus.EventDataModuleUpdate, "failed-save-test", func(event bus.Event) {
		if module, ok := event.Data.(types.Module); ok && module.Name == "unsaved" {
			updates <- module.Data
		}
	})
	t.Cleanup(func() { bus.GetInstance().Unsubscribe(bus.EventDataModuleUpdate, "failed-save-test") })
	received := func() any {
		select {
		case data := <-updates:
			return data
		case <-time.After(5 * time.Second):
			return "no update"
		}
	}

	ds := &DataStore{registry: make(map[types.ModuleName]types.Module)}
	ds.Register(mockUpdater{name: "unsaved", data: "triggered"})
	require.NoError(t, ds.SetModuleData("unsaved", "set"))
	assert.Equal(t, "set", received())
	require.NoError(t, ds.TriggerModuleUpdate("unsaved"))
	assert.Equal(t, "triggered", received())
	assert.Equal(t, "triggered", ds.GetAllModuleData()["unsaved"])

	diagnostics := ds.ModuleDiagnostics()[0]
	assert.Equal(t, 2, diagnostics.Failures)
	require.NotNil(t, diagnostics.LastError)

	// The same data is saved once the disk works again
	require.NoError(t, os.Remove(dataPath))
	require.NoError(t, ds.TriggerModuleUpdate("unsaved"))
	loaded := types.Module{Name: "unsaved"}
	require.NoError(t, ds.loadModuleData(&loaded))
	assert.Equal(t, "triggered", loaded.Data)
	assert.Zero(t, ds.ModuleDiagnostics()[0].Failures)
}

func TestDataStore_SaveModuleDataSkipsUnchangedData(t *testing.T) {
	t.Setenv("SYSTEM_BRIDGE_CONFIG_DIR", t.TempDir())

	ds := &DataStore{registry: make(map[types.ModuleName]types.Module)}
	ds.Register(mockUpdater{name: "test-module"})

	require.NoError(t, ds.SetModuleData("test-module", map[string]string{"key": "value"}))
	file, err := moduleDataFile("test-module")
	require.NoError(t, err)
	first, err := os.Stat(file)
	require.NoError(t, err)

	// Same data: the file is left alone
	time.Sleep(20 * time.Millisecond)
	require.NoError(t, ds.SetModuleData("test-module", map[string]string{"key": "value"}))
	second, err := os.Stat(file)
	require.NoError(t, err)
	assert.Equal(t, first.ModTime(), second.ModTime())

	// Changed data: the file is rewritten and loads back
	require.NoError(t, ds.SetModuleData("test-module", map[string]string{"key": "other"}))
	third, err := os.Stat(file)
	require.NoError(t, err)
	assert.True(t, third.ModTime().After(first.ModTime()))

	loaded := types.Module{Name: "test-module"}
	require.NoError(t, ds.loadModuleData(&loaded))
	assert.Equal(t, map[string]any{"key": "other"}, loaded.Data)
}
