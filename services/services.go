package services

import (
	"context"
	"encoding/json"
	"fmt"
	"log/slog"
	"sync"
	"time"

	"github.com/timmo001/system-bridge/settings"
	"github.com/timmo001/system-bridge/types"
	"github.com/timmo001/system-bridge/utils"
)

// Reader reads the providers, keeping each one's last good read so a
// provider that fails still shows what it last reported
type Reader struct {
	mu   sync.Mutex
	last map[string]lastReading
	// providers are the ones in the last report
	providers []settings.SettingsServiceProvider
	// started counts the calls to Read and Fail, and reported is the newest
	// call to have finished: its report, and its error when it was a Fail
	started  int
	reported int
	latest   types.ServicesData
	failure  error
	// list runs a provider's list command; tests replace it
	list func(context.Context, []string) ([]byte, error)
	now  func() time.Time
}

type lastReading struct {
	reading
	updated int64
}

// outcome is what came of reading a provider
type outcome struct {
	reading reading
	err     error
}

// Default is the reader the services module and actions share
var Default = NewReader()

func NewReader() *Reader {
	return &Reader{last: map[string]lastReading{}, list: list, now: time.Now}
}

// Restore takes the report saved by the last run as the last good read, so the
// providers are known before the first read. It does nothing after that read.
// The items have no actions, as a provider's act command isn't saved.
func (r *Reader) Restore(saved types.ServicesData) {
	r.mu.Lock()
	defer r.mu.Unlock()
	if r.started > 0 {
		return
	}
	r.providers = nil
	for _, provider := range saved.Providers {
		r.providers = append(r.providers, settings.SettingsServiceProvider{ID: provider.ID})
		// Without this it has never been read
		if provider.Updated == nil {
			continue
		}
		last := lastReading{updated: *provider.Updated}
		for _, item := range saved.Items {
			if item.Provider == provider.ID {
				last.items = append(last.items, item)
			}
		}
		for _, busy := range saved.Busy {
			if busy.Provider == provider.ID {
				last.busy = append(last.busy, busy)
			}
		}
		for _, reported := range saved.Errors {
			if reported.Provider == provider.ID {
				last.errors = append(last.errors, reported)
			}
		}
		r.last[provider.ID] = last
	}
}

// Read runs every provider's list command at once and merges what they
// report, in the order the providers are set. When a later call finished
// first, its report stands: a slow read mustn't replace a newer one, or hide
// that the settings have since failed.
func (r *Reader) Read(ctx context.Context, providers []settings.SettingsServiceProvider) types.ServicesData {
	r.mu.Lock()
	r.started++
	call := r.started
	r.mu.Unlock()

	outcomes := make([]outcome, len(providers))
	var wg sync.WaitGroup
	for i, provider := range providers {
		wg.Add(1)
		go func() {
			defer wg.Done()
			raw, err := r.list(ctx, provider.List)
			if err != nil {
				outcomes[i].err = err
				return
			}
			outcomes[i].reading, outcomes[i].err = decode(provider.ID, raw)
		}()
	}
	wg.Wait()

	r.mu.Lock()
	defer r.mu.Unlock()
	if call < r.reported {
		// A Fail with no providers known then had no report, so make it now,
		// from what this read found
		if r.failure != nil && len(r.providers) == 0 {
			r.report(providers, outcomes)
			r.latest = r.report(providers, failed(r.failure, len(providers)))
		}
		return r.latest
	}
	r.reported, r.failure = call, nil
	r.latest = r.report(providers, outcomes)
	return r.latest
}

// failed is the outcome of count providers that all failed with err
func failed(err error, count int) []outcome {
	outcomes := make([]outcome, count)
	for i := range outcomes {
		outcomes[i].err = err
	}
	return outcomes
}

// Fail is the last report with every provider failed for the same reason,
// for when the providers themselves can't be known. It's false when there
// are none to mark as failed: a report without providers would look like
// nothing is configured.
func (r *Reader) Fail(err error) (types.ServicesData, bool) {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.started++
	r.reported, r.failure = r.started, err
	if len(r.providers) == 0 {
		return types.ServicesData{}, false
	}
	r.latest = r.report(r.providers, failed(err, len(r.providers)))
	return r.latest, true
}

// report merges what came of reading each provider, showing a failed one's
// last good read. It needs the lock held.
func (r *Reader) report(providers []settings.SettingsServiceProvider, outcomes []outcome) types.ServicesData {
	data := types.ServicesData{
		Providers: make([]types.ServiceProvider, 0, len(providers)),
		Items:     []types.ServiceItem{},
		Busy:      []types.ServiceBusy{},
		Errors:    []types.ServiceError{},
	}
	current := make(map[string]bool, len(providers))
	for i, provider := range providers {
		current[provider.ID] = true
		status := types.ServiceProvider{ID: provider.ID}
		got := outcomes[i]

		var shown reading
		if got.err == nil {
			updated := r.now().UnixMilli()
			r.last[provider.ID] = lastReading{reading: got.reading, updated: updated}
			status.Updated = &updated
			shown = got.reading
		} else {
			message := utils.MaskUserPaths(got.err.Error())
			slog.Warn("Failed to read services provider", "provider", provider.ID, "error", message)
			status.Error = &message
			if last, ok := r.last[provider.ID]; ok {
				updated := last.updated
				status.Updated = &updated
				shown = stale(last.reading)
			}
		}

		items := shown.items
		if len(provider.Act) == 0 {
			items = withoutActions(items)
		}
		data.Providers = append(data.Providers, status)
		data.Items = append(data.Items, items...)
		data.Busy = append(data.Busy, shown.busy...)
		data.Errors = append(data.Errors, shown.errors...)
	}

	// Forget providers taken out of the settings
	for id := range r.last {
		if !current[id] {
			delete(r.last, id)
		}
	}
	r.providers = providers

	return data
}

// FromModuleData is the services module's data as stored. After a restart
// it's the JSON loaded from disk, until the next read replaces it.
func FromModuleData(data any) (types.ServicesData, error) {
	empty := types.ServicesData{
		Providers: []types.ServiceProvider{},
		Items:     []types.ServiceItem{},
		Busy:      []types.ServiceBusy{},
		Errors:    []types.ServiceError{},
	}
	switch v := data.(type) {
	case nil:
		return empty, nil
	case types.ServicesData:
		return v, nil
	}
	raw, err := json.Marshal(data)
	if err != nil {
		return empty, fmt.Errorf("encode services data: %w", err)
	}
	if err := json.Unmarshal(raw, &empty); err != nil {
		return empty, fmt.Errorf("decode services data: %w", err)
	}
	return empty, nil
}

// stale is a reading from a provider that has since failed: each item is
// stale unless it was worse already. The busy list stays, as a provider that
// can't be read mustn't look like it has nothing busy.
func stale(last reading) reading {
	items := make([]types.ServiceItem, len(last.items))
	for i, item := range last.items {
		if healthRank[item.Health] > healthRank[types.ServiceHealthStale] {
			item.Health = types.ServiceHealthStale
		}
		items[i] = item
	}
	return reading{items: items, busy: last.busy, errors: last.errors}
}

// withoutActions drops the actions of a provider with no act command, which
// couldn't run them
func withoutActions(items []types.ServiceItem) []types.ServiceItem {
	out := make([]types.ServiceItem, len(items))
	for i, item := range items {
		item.Actions = []types.ServiceAction{}
		out[i] = item
	}
	return out
}
