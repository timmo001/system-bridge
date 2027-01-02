package data

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"hash/fnv"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync"
	"time"

	"log/slog"

	"github.com/shirou/gopsutil/v4/host"
	"github.com/timmo001/system-bridge/bus"
	data_module "github.com/timmo001/system-bridge/data/module"
	"github.com/timmo001/system-bridge/services"
	"github.com/timmo001/system-bridge/types"
	"github.com/timmo001/system-bridge/utils"
)

// saveLogInterval is how often a module's failed saves are logged
const saveLogInterval = time.Hour

type DataStore struct {
	mu       sync.RWMutex
	registry map[types.ModuleName]types.Module
	// saved holds a hash of each module's data as last written to disk, so
	// an update that changed nothing does not rewrite the file.
	saved map[types.ModuleName]uint64
	// saveLogged is when each module's failed save was last logged
	saveLogged map[types.ModuleName]time.Time
	// history keeps the recent readings of the graphed metrics
	history *History
	// status keeps each module's failed updates, for diagnostics
	status map[types.ModuleName]moduleStatus
}

type moduleStatus struct {
	failures    int
	lastError   string
	lastErrorAt time.Time
}

// lazyModules register when they first receive data instead of at startup.
// Use this for integrations that only exist once the user sets them up, so
// an unused one adds no data or broadcasts.
var lazyModules = map[types.ModuleName]types.Updater{
	types.ModuleDiscord: data_module.DiscordModule{},
}

func NewDataStore() (*DataStore, error) {
	ds := &DataStore{
		registry: make(map[types.ModuleName]types.Module, 0),
		history:  NewHistory(),
	}

	modules := []types.Updater{
		data_module.AudioModule{},
		data_module.BatteryModule{},
		data_module.BluetoothModule{},
		data_module.CameraModule{},
		data_module.CPUModule{},
		data_module.DesktopModule{},
		data_module.DiskModule{},
		data_module.DisplayModule{},
		data_module.GPUModule{},
		data_module.MediaModule{},
		data_module.MemoryModule{},
		data_module.NetworkModule{},
		data_module.ProcessModule{},
		data_module.SensorModule{},
		data_module.ServicesModule{},
		data_module.SystemModule{},
	}

	for _, module := range modules {
		if module == nil {
			slog.Error("Attempting to register nil module")
			continue
		}
		ds.Register(module)
	}
	ds.restoreServices()

	return ds, nil
}

// restoreServices gives the services reader the report saved by the last run.
// Clients get that report until the first read, so if the settings can't be
// loaded by then, its providers are the ones to show as failed.
func (d *DataStore) restoreServices() {
	module := types.Module{Name: types.ModuleServices}
	if err := d.loadModuleData(&module); err != nil {
		slog.Warn("Failed to load the saved services", "error", err)
		return
	}
	saved, err := services.FromModuleData(module.Data)
	if err != nil {
		slog.Warn("Failed to read the saved services", "error", err)
		return
	}
	services.Default.Restore(saved)
}

func (d *DataStore) Register(u types.Updater) {
	d.mu.Lock()
	defer d.mu.Unlock()

	// Validate updater
	if u == nil {
		slog.Error("Cannot register nil updater")
		return
	}

	moduleName := u.Name()
	if moduleName == "" {
		slog.Error("Cannot register updater with empty name")
		return
	}

	slog.Info("Registering data module", "module", moduleName)

	d.registry[moduleName] = types.Module{Updater: u, Name: moduleName}
}

func (d *DataStore) GetModule(name types.ModuleName) (types.Module, error) {
	d.mu.Lock()
	defer d.mu.Unlock()

	// Validate module name
	if name == "" {
		return types.Module{}, fmt.Errorf("module name cannot be empty")
	}

	module, ok := d.registry[name]
	if !ok {
		return types.Module{}, fmt.Errorf("%s not found in registry", name)
	}

	// If the module data is nil, refresh the data
	if module.Data == nil {
		slog.Debug("Module data is nil, refreshing data", "module", module.Name)
		if err := d.loadModuleData(&module); err != nil {
			slog.Error("Error loading module data", "module", module.Name, "error", err)
		} else {
			// Save the updated module back to the registry
			d.registry[name] = module
		}
	}

	return module, nil
}
func (d *DataStore) SetModuleData(name types.ModuleName, data any) error {
	d.mu.Lock()
	defer d.mu.Unlock()

	// Validate module name
	if name == "" {
		return fmt.Errorf("module name cannot be empty")
	}

	module, ok := d.registry[name]
	if !ok {
		u, lazy := lazyModules[name]
		if !lazy {
			return fmt.Errorf("%s not found in registry", name)
		}
		slog.Info("Registering data module", "module", name)
		module = types.Module{Updater: u, Name: name}
	}

	// Validate module updater
	if module.Updater == nil {
		return fmt.Errorf("module updater is nil for %s", name)
	}

	return d.storeModuleData(module, data)
}

// storeModuleData stores new data, broadcasts it and saves it to disk. It
// needs the lock held. Only data that can't be encoded is an error, as no
// client could be sent it. Data that can't be saved still reaches every
// client, and the failed save is logged and kept for ModuleDiagnostics.
func (d *DataStore) storeModuleData(module types.Module, data any) error {
	encoded, err := json.Marshal(data)
	if err != nil {
		err = fmt.Errorf("error encoding data file: %w", err)
		d.recordFailure(module.Name, err)
		return err
	}

	now := time.Now()
	module.Data = data
	module.Updated = now.Format(time.RFC3339)
	d.registry[module.Name] = module

	// Record before broadcasting, so a client that asks for the history
	// when the update arrives gets this reading too
	d.history.Record(data, now)

	// Broadcast the module data update event
	if eb := bus.GetInstance(); eb != nil {
		// Create a safe copy of the module for broadcasting
		safeModule := types.Module{
			Name:    module.Name,
			Data:    module.Data,
			Updated: module.Updated,
		}

		eb.Publish(bus.Event{
			Type: bus.EventDataModuleUpdate,
			Data: safeModule,
		})
	}

	if err := d.saveModuleData(module, encoded); err != nil {
		d.recordFailure(module.Name, err)
		// A full disk fails every save, and each module saves every minute or so
		if last, ok := d.saveLogged[module.Name]; !ok || now.Sub(last) >= saveLogInterval {
			if d.saveLogged == nil {
				d.saveLogged = make(map[types.ModuleName]time.Time)
			}
			d.saveLogged[module.Name] = now
			slog.Error("Failed to save module data, clients still get it", "module", module.Name, "error", err)
		}
		return nil
	}
	d.recordSuccess(module.Name)

	return nil
}

func (d *DataStore) GetRegisteredModules() []types.Updater {
	d.mu.Lock()
	defer d.mu.Unlock()

	updaters := make([]types.Updater, 0)
	for _, module := range d.registry {
		// Skip modules with nil updaters
		if module.Updater == nil {
			slog.Warn("Skipping module with nil updater", "module", module.Name)
			continue
		}
		updaters = append(updaters, module.Updater)
	}
	return updaters
}

func (d *DataStore) GetAllModuleData() map[types.ModuleName]any {
	d.mu.RLock()
	defer d.mu.RUnlock()

	data := make(map[types.ModuleName]any, len(d.registry))

	for _, module := range d.registry {
		// Skip modules with nil updaters
		if module.Updater == nil {
			slog.Warn("Skipping module with nil updater in GetAllModuleData", "module", module.Name)
			continue
		}
		data[module.Updater.Name()] = module.Data
	}

	return data
}

// GetHistory returns the graphed metrics' readings taken after a time, in
// Unix milliseconds. Zero returns them all. With modules, only those
// modules' readings are returned.
func (d *DataStore) GetHistory(since int64, modules ...types.ModuleName) types.MetricHistory {
	return d.history.Since(since, modules...)
}

// History is the store's history, for saving it
func (d *DataStore) History() *History {
	return d.history
}

// persistedModule is the on-disk shape of a module's last data. It matches
// the files written by earlier releases, so existing data files still load.
type persistedModule struct {
	Name    types.ModuleName `json:"module"`
	Data    json.RawMessage  `json:"data"`
	Updated string           `json:"updated"`
}

func moduleDataFile(name types.ModuleName) (string, error) {
	dataPath, err := utils.GetDataPath()
	if err != nil {
		return "", fmt.Errorf("could not get data path: %w", err)
	}
	return filepath.Join(dataPath, string(name)+".json"), nil
}

// loadModuleData loads the module data from a JSON file
func (d *DataStore) loadModuleData(m *types.Module) error {
	if m == nil {
		return fmt.Errorf("module is nil")
	}

	if m.Name == "" {
		return fmt.Errorf("module name cannot be empty")
	}

	file, err := moduleDataFile(m.Name)
	if err != nil {
		return err
	}

	b, err := os.ReadFile(file)
	if err != nil {
		if errors.Is(err, os.ErrNotExist) {
			// No data saved yet, use default values
			return nil
		}
		return fmt.Errorf("error reading data file: %w", err)
	}

	var stored persistedModule
	if err := json.Unmarshal(b, &stored); err != nil {
		return fmt.Errorf("unable to decode data file: %w", err)
	}
	if len(stored.Data) > 0 {
		if err := json.Unmarshal(stored.Data, &m.Data); err != nil {
			return fmt.Errorf("unable to decode data file: %w", err)
		}
	}
	if m.Name == types.ModuleSystem && m.Data != nil {
		if err := setBootTime(m.Data); err != nil {
			m.Data = nil
			return fmt.Errorf("saved system data not used: %w", err)
		}
	}
	m.Updated = stored.Updated

	return nil
}

// setBootTime replaces the boot time in saved system data with this boot's.
// The computer may have restarted since it was saved, and clients use the boot
// time to tell a restart from a sleep.
func setBootTime(saved any) error {
	data, ok := saved.(map[string]any)
	if !ok {
		return fmt.Errorf("unexpected type %T", saved)
	}
	bootTime, err := host.BootTime()
	if err != nil {
		return fmt.Errorf("could not get the boot time: %w", err)
	}
	data["boot_time"] = bootTime
	return nil
}

// saveModuleData saves the module's data, already encoded, to a JSON file. It
// replaces the file atomically, which is far cheaper than going through a
// configuration library for every update, and skips the write when the data is
// the same as last time.
func (d *DataStore) saveModuleData(m types.Module, data json.RawMessage) error {
	hash := fnv.New64a()
	_, _ = hash.Write(data)
	sum := hash.Sum64()
	if prev, ok := d.saved[m.Name]; ok && prev == sum {
		return nil
	}

	file, err := moduleDataFile(m.Name)
	if err != nil {
		return err
	}

	b, err := json.Marshal(persistedModule{Name: m.Name, Data: data, Updated: m.Updated})
	if err != nil {
		return fmt.Errorf("error encoding data file: %w", err)
	}

	tmp := file + ".tmp"
	if err := os.WriteFile(tmp, b, 0o600); err != nil {
		return fmt.Errorf("error writing data file: %w", err)
	}
	if err := os.Rename(tmp, file); err != nil {
		_ = os.Remove(tmp)
		return fmt.Errorf("error writing data file: %w", err)
	}

	if d.saved == nil {
		d.saved = make(map[types.ModuleName]uint64)
	}
	d.saved[m.Name] = sum

	return nil
}

// TriggerModuleUpdate triggers an update for a specific module and broadcasts the update
func (d *DataStore) TriggerModuleUpdate(name types.ModuleName) error {
	d.mu.Lock()
	defer d.mu.Unlock()

	// Validate module name
	if name == "" {
		return fmt.Errorf("module name cannot be empty")
	}

	module, ok := d.registry[name]
	if !ok {
		return fmt.Errorf("%s not found in registry", name)
	}

	// Validate module updater
	if module.Updater == nil {
		return fmt.Errorf("module updater is nil for %s", name)
	}

	// Update the module data
	ctx := context.Background()
	data, err := module.Updater.Update(ctx)
	if err != nil {
		d.recordFailure(name, err)
		return fmt.Errorf("failed to update module %s: %w", name, err)
	}

	return d.storeModuleData(module, data)
}

// RecordModuleFailure notes a module's failed update, for diagnostics
func (d *DataStore) RecordModuleFailure(name types.ModuleName, err error) {
	d.mu.Lock()
	defer d.mu.Unlock()
	d.recordFailure(name, err)
}

// recordFailure needs the lock held
func (d *DataStore) recordFailure(name types.ModuleName, err error) {
	if d.status == nil {
		d.status = make(map[types.ModuleName]moduleStatus)
	}
	status := d.status[name]
	status.failures++
	status.lastError = utils.MaskUserPaths(err.Error())
	status.lastErrorAt = time.Now()
	d.status[name] = status
}

// recordSuccess needs the lock held. It keeps the last error, which still
// explains an earlier gap in the data.
func (d *DataStore) recordSuccess(name types.ModuleName) {
	if status, ok := d.status[name]; ok && status.failures > 0 {
		status.failures = 0
		d.status[name] = status
	}
}

// ModuleDiagnostics reports how each registered module's updates are going,
// sorted by name
func (d *DataStore) ModuleDiagnostics() []types.DiagnosticsModule {
	d.mu.RLock()
	defer d.mu.RUnlock()

	modules := make([]types.DiagnosticsModule, 0, len(d.registry))
	for name, module := range d.registry {
		diagnostics := types.DiagnosticsModule{Name: name, HasData: module.Data != nil}
		if module.Updated != "" {
			updated := module.Updated
			diagnostics.Updated = &updated
		}
		if status, ok := d.status[name]; ok {
			diagnostics.Failures = status.failures
			lastError := status.lastError
			lastErrorAt := status.lastErrorAt.Unix()
			diagnostics.LastError = &lastError
			diagnostics.LastErrorAt = &lastErrorAt
		}
		modules = append(modules, diagnostics)
	}
	slices.SortFunc(modules, func(a, b types.DiagnosticsModule) int {
		return strings.Compare(string(a.Name), string(b.Name))
	})
	return modules
}
