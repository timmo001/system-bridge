package http

import (
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"sync"
	"time"

	"log/slog"
)

// CacheEntry represents a cached HTTP response
type CacheEntry struct {
	Data       []byte
	ExpiresAt  time.Time
	LastAccess time.Time
}

// defaultMaxRefusalWait is ClientConfig's default MaxRefusalWait
const defaultMaxRefusalWait = 5 * time.Minute

// refusal is a response outside 2xx, or a request that got no whole response,
// remembered so the URL isn't asked again straight away
type refusal struct {
	err   error
	until time.Time
}

// RateLimiter handles rate limiting for specific endpoints
type RateLimiter struct {
	RequestCount int
	ResetAt      time.Time
	MaxRequests  int           // Maximum requests allowed in the time window
	TimeWindow   time.Duration // Time window for rate limiting
}

// Client handles HTTP requests with caching and rate limiting
type Client struct {
	cache      map[string]*CacheEntry
	refusals   map[string]refusal
	rateLimits map[string]*RateLimiter
	cacheMutex sync.RWMutex
	client     *http.Client
	defaultTTL time.Duration
	// refusalWait is how long a URL is left alone after a refusal
	refusalWait time.Duration
	now         func() time.Time
}

// ClientConfig holds configuration for the HTTP client
type ClientConfig struct {
	DefaultTTL time.Duration
	// MaxRefusalWait is the longest a URL is left alone after a refusal. A
	// shorter DefaultTTL shortens the wait.
	MaxRefusalWait        time.Duration
	MaxRequests           int
	TimeWindow            time.Duration
	RequestTimeout        time.Duration
	DialTimeout           time.Duration
	TLSHandshakeTimeout   time.Duration
	ResponseHeaderTimeout time.Duration
	IdleConnTimeout       time.Duration
}

// NewClient creates a new HTTP client with caching and rate limiting
func NewClient(config *ClientConfig) *Client {
	if config == nil {
		config = &ClientConfig{
			DefaultTTL:            5 * time.Minute, // Default cache TTL
			MaxRequests:           30,              // Conservative default for unauthenticated requests
			TimeWindow:            time.Hour,       // Default time window
			RequestTimeout:        2 * time.Second,
			DialTimeout:           1 * time.Second,
			TLSHandshakeTimeout:   1 * time.Second,
			ResponseHeaderTimeout: 2 * time.Second,
			IdleConnTimeout:       30 * time.Second,
		}
	}

	// Apply sane defaults if fields are zero
	if config.MaxRefusalWait == 0 {
		config.MaxRefusalWait = defaultMaxRefusalWait
	}
	if config.RequestTimeout == 0 {
		config.RequestTimeout = 2 * time.Second
	}
	if config.DialTimeout == 0 {
		config.DialTimeout = 1 * time.Second
	}
	if config.TLSHandshakeTimeout == 0 {
		config.TLSHandshakeTimeout = 1 * time.Second
	}
	if config.ResponseHeaderTimeout == 0 {
		config.ResponseHeaderTimeout = 2 * time.Second
	}
	if config.IdleConnTimeout == 0 {
		config.IdleConnTimeout = 30 * time.Second
	}

	transport := &http.Transport{
		Proxy: http.ProxyFromEnvironment,
		DialContext: (&net.Dialer{
			Timeout:   config.DialTimeout,
			KeepAlive: 30 * time.Second,
		}).DialContext,
		ForceAttemptHTTP2:     true,
		MaxIdleConns:          100,
		IdleConnTimeout:       config.IdleConnTimeout,
		TLSHandshakeTimeout:   config.TLSHandshakeTimeout,
		ExpectContinueTimeout: 1 * time.Second,
		ResponseHeaderTimeout: config.ResponseHeaderTimeout,
	}

	return &Client{
		cache:      make(map[string]*CacheEntry),
		refusals:   make(map[string]refusal),
		rateLimits: make(map[string]*RateLimiter),
		client:     &http.Client{Timeout: config.RequestTimeout, Transport: transport},
		defaultTTL: config.DefaultTTL,

		refusalWait: min(config.DefaultTTL, config.MaxRefusalWait),
		now:         time.Now,
	}
}

// Get performs a GET request with caching and rate limiting
func (c *Client) Get(url string) ([]byte, error) {
	// Check cache first
	if data := c.getFromCache(url); data != nil {
		return data, nil
	}

	// A recent refusal stands in for asking again
	if err := c.getRefusal(url); err != nil {
		if data := c.getExpiredFromCache(url); data != nil {
			return data, nil
		}
		return nil, err
	}

	// Check rate limit
	if err := c.checkRateLimit(url); err != nil {
		// If rate limited and we have cached data, return it even if expired
		if data := c.getExpiredFromCache(url); data != nil {
			return data, nil
		}
		return nil, err
	}

	// Perform request
	resp, err := c.client.Get(url)
	if err != nil {
		err := fmt.Errorf("failed to fetch URL %s: %w", url, err)
		// A request that never connected cost the server nothing, so it can
		// be tried again as soon as the network is back. Any other may have
		// counted towards the server's limit.
		if !isDialError(err) {
			c.setRefusal(url, err)
		}
		// On error, try to return cached data even if expired
		if data := c.getExpiredFromCache(url); data != nil {
			return data, nil
		}
		return nil, err
	}
	defer func() {
		if err := resp.Body.Close(); err != nil {
			slog.Error("Error closing response body", "error", err)
		}
	}()

	// A refusal's body isn't an answer, so it's never cached
	if resp.StatusCode < http.StatusOK || resp.StatusCode >= http.StatusMultipleChoices {
		err := fmt.Errorf("failed to fetch URL %s: %s", url, resp.Status)
		c.setRefusal(url, err)
		if data := c.getExpiredFromCache(url); data != nil {
			return data, nil
		}
		return nil, err
	}

	// Read response body
	body, err := io.ReadAll(resp.Body)
	if err != nil {
		err := fmt.Errorf("failed to read response body from %s: %w", url, err)
		c.setRefusal(url, err)
		// On error, try to return cached data even if expired
		if data := c.getExpiredFromCache(url); data != nil {
			return data, nil
		}
		return nil, err
	}
	c.clearRefusal(url)

	// Update cache
	c.updateCache(url, body)

	return body, nil
}

// getFromCache retrieves valid cached data
func (c *Client) getFromCache(url string) []byte {
	c.cacheMutex.RLock()
	defer c.cacheMutex.RUnlock()

	if entry, exists := c.cache[url]; exists {
		if c.now().Before(entry.ExpiresAt) {
			entry.LastAccess = c.now()
			return entry.Data
		}
	}
	return nil
}

// getExpiredFromCache retrieves cached data even if expired
func (c *Client) getExpiredFromCache(url string) []byte {
	c.cacheMutex.RLock()
	defer c.cacheMutex.RUnlock()

	if entry, exists := c.cache[url]; exists {
		entry.LastAccess = c.now()
		return entry.Data
	}
	return nil
}

// getRefusal returns the error of a refusal that's still being waited out
func (c *Client) getRefusal(url string) error {
	c.cacheMutex.RLock()
	defer c.cacheMutex.RUnlock()

	if r, exists := c.refusals[url]; exists && c.now().Before(r.until) {
		return r.err
	}
	return nil
}

// setRefusal remembers a refusal for refusalWait
func (c *Client) setRefusal(url string, err error) {
	c.cacheMutex.Lock()
	defer c.cacheMutex.Unlock()

	c.refusals[url] = refusal{
		err:   err,
		until: c.now().Add(c.refusalWait),
	}
}

// clearRefusal forgets a URL's refusal once it answers
func (c *Client) clearRefusal(url string) {
	c.cacheMutex.Lock()
	defer c.cacheMutex.Unlock()

	delete(c.refusals, url)
}

// isDialError reports whether err failed while dialing a connection,
// including a configured proxy, before any request was sent
func isDialError(err error) bool {
	for {
		var opErr *net.OpError
		if !errors.As(err, &opErr) {
			return false
		}
		if opErr.Op == "dial" {
			return true
		}
		if opErr.Op != "proxyconnect" {
			return false
		}
		err = opErr.Err
	}
}

// updateCache stores response data in cache
func (c *Client) updateCache(url string, data []byte) {
	c.cacheMutex.Lock()
	defer c.cacheMutex.Unlock()

	c.cache[url] = &CacheEntry{
		Data:       data,
		ExpiresAt:  c.now().Add(c.defaultTTL),
		LastAccess: c.now(),
	}
}

// checkRateLimit verifies if the request is allowed under rate limiting
func (c *Client) checkRateLimit(url string) error {
	c.cacheMutex.Lock()
	defer c.cacheMutex.Unlock()

	limiter, exists := c.rateLimits[url]
	if !exists {
		limiter = &RateLimiter{
			RequestCount: 0,
			ResetAt:      c.now().Add(time.Hour),
			MaxRequests:  30, // Conservative default for unauthenticated requests
			TimeWindow:   time.Hour,
		}
		c.rateLimits[url] = limiter
	}

	// Reset counter if time window has passed
	if c.now().After(limiter.ResetAt) {
		limiter.RequestCount = 0
		limiter.ResetAt = c.now().Add(limiter.TimeWindow)
	}

	if limiter.RequestCount >= limiter.MaxRequests {
		return fmt.Errorf("rate limit exceeded for %s, resets at %s", url, limiter.ResetAt)
	}

	limiter.RequestCount++
	return nil
}
