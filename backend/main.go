package main

import (
	"bytes"
	"encoding/json"
	"io"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"sync"
	"time"
)

// ── MODELS ───────────────────────────────────────────────────────────────────

type Category struct {
	ID    string `json:"id"`
	Name  string `json:"name"`
	Color string `json:"color"`
}

type Expense struct {
	ID         string  `json:"id"`
	Year       int     `json:"year"`
	Name       string  `json:"name"`
	CategoryID string  `json:"categoryId"`
	Amount     float64 `json:"amount"`
	Frequency  string  `json:"frequency"`
	StartDate  string  `json:"startDate"`
	EndDate    string  `json:"endDate"`
	Comment    string  `json:"comment"`
}

type Income struct {
	ID               string  `json:"id"`
	Year             int     `json:"year"`
	Name             string  `json:"name"`
	IncomeType       string  `json:"incomeType"`
	Amount           float64 `json:"amount"`
	Frequency        string  `json:"frequency"`
	StartDate        string  `json:"startDate"`
	EndDate          string  `json:"endDate"`
	Comment          string  `json:"comment"`
	IsContractor     bool    `json:"isContractor"`
	DailyRate        float64 `json:"dailyRate"`
	UnpaidLeaveWeeks int     `json:"unpaidLeaveWeeks"`
}

type Settings struct {
	OpenAIKey string `json:"openaiKey"`
}

type Store struct {
	Categories []Category `json:"categories"`
	Expenses   []Expense  `json:"expenses"`
	Income     []Income   `json:"income"`
	Settings   Settings   `json:"settings"`
}

// ── STATE ────────────────────────────────────────────────────────────────────

var (
	mu      sync.RWMutex
	store   Store
	dataDir string
)

func defaultCategories() []Category {
	return []Category{
		{ID: "housing", Name: "Housing", Color: "#1a73e8"},
		{ID: "transport", Name: "Transport", Color: "#fbbc04"},
		{ID: "food", Name: "Food & Groceries", Color: "#34a853"},
		{ID: "subscriptions", Name: "Subscriptions", Color: "#9c27b0"},
		{ID: "insurance", Name: "Insurance", Color: "#ea4335"},
		{ID: "health", Name: "Health", Color: "#00bcd4"},
		{ID: "entertainment", Name: "Entertainment", Color: "#ff5722"},
		{ID: "utilities", Name: "Utilities", Color: "#607d8b"},
		{ID: "education", Name: "Education", Color: "#e91e63"},
		{ID: "other", Name: "Other", Color: "#9e9e9e"},
	}
}

func loadStore() {
	path := filepath.Join(dataDir, "vault.json")
	b, err := os.ReadFile(path)
	if err != nil {
		store = Store{Categories: defaultCategories()}
		return
	}
	if err := json.Unmarshal(b, &store); err != nil {
		store = Store{Categories: defaultCategories()}
		return
	}
	if len(store.Categories) == 0 {
		store.Categories = defaultCategories()
	}
}

func persist() {
	path := filepath.Join(dataDir, "vault.json")
	b, _ := json.MarshalIndent(store, "", "  ")
	os.WriteFile(path, b, 0644)
}

// ── MIDDLEWARE ───────────────────────────────────────────────────────────────

func cors(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next(w, r)
	}
}

func json200(w http.ResponseWriter, v any) {
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(v)
}

func jsonErr(w http.ResponseWriter, status int, msg string) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(map[string]string{"error": msg})
}

func genID() string {
	return time.Now().Format("20060102150405.000000000")
}

// ── HANDLERS ─────────────────────────────────────────────────────────────────

func handleStore(w http.ResponseWriter, r *http.Request) {
	mu.RLock()
	defer mu.RUnlock()
	// Scrub OpenAI key from full store response
	safe := store
	safe.Settings = Settings{}
	json200(w, safe)
}

func handleHealth(w http.ResponseWriter, r *http.Request) {
	json200(w, map[string]string{"status": "ok", "time": time.Now().Format(time.RFC3339)})
}

// Categories
func handleCategories(w http.ResponseWriter, r *http.Request) {
	switch r.Method {
	case http.MethodGet:
		mu.RLock()
		defer mu.RUnlock()
		json200(w, store.Categories)
	case http.MethodPost:
		var c Category
		if err := json.NewDecoder(r.Body).Decode(&c); err != nil {
			jsonErr(w, 400, err.Error())
			return
		}
		if c.ID == "" {
			c.ID = genID()
		}
		mu.Lock()
		store.Categories = append(store.Categories, c)
		persist()
		mu.Unlock()
		w.WriteHeader(201)
		json200(w, c)
	}
}

func handleCategoryByID(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	switch r.Method {
	case http.MethodPut:
		var c Category
		json.NewDecoder(r.Body).Decode(&c)
		c.ID = id
		mu.Lock()
		for i, x := range store.Categories {
			if x.ID == id {
				store.Categories[i] = c
				break
			}
		}
		persist()
		mu.Unlock()
		json200(w, c)
	case http.MethodDelete:
		mu.Lock()
		out := store.Categories[:0]
		for _, x := range store.Categories {
			if x.ID != id {
				out = append(out, x)
			}
		}
		store.Categories = out
		persist()
		mu.Unlock()
		json200(w, map[string]string{"deleted": id})
	}
}

// Expenses
func handleExpenses(w http.ResponseWriter, r *http.Request) {
	switch r.Method {
	case http.MethodGet:
		mu.RLock()
		defer mu.RUnlock()
		json200(w, store.Expenses)
	case http.MethodPost:
		var e Expense
		if err := json.NewDecoder(r.Body).Decode(&e); err != nil {
			jsonErr(w, 400, err.Error())
			return
		}
		if e.ID == "" {
			e.ID = genID()
		}
		mu.Lock()
		store.Expenses = append(store.Expenses, e)
		persist()
		mu.Unlock()
		w.WriteHeader(201)
		json200(w, e)
	}
}

func handleExpenseByID(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	switch r.Method {
	case http.MethodPut:
		var e Expense
		json.NewDecoder(r.Body).Decode(&e)
		e.ID = id
		mu.Lock()
		for i, x := range store.Expenses {
			if x.ID == id {
				store.Expenses[i] = e
				break
			}
		}
		persist()
		mu.Unlock()
		json200(w, e)
	case http.MethodDelete:
		mu.Lock()
		out := store.Expenses[:0]
		for _, x := range store.Expenses {
			if x.ID != id {
				out = append(out, x)
			}
		}
		store.Expenses = out
		persist()
		mu.Unlock()
		json200(w, map[string]string{"deleted": id})
	}
}

// Income
func handleIncomes(w http.ResponseWriter, r *http.Request) {
	switch r.Method {
	case http.MethodGet:
		mu.RLock()
		defer mu.RUnlock()
		json200(w, store.Income)
	case http.MethodPost:
		var inc Income
		if err := json.NewDecoder(r.Body).Decode(&inc); err != nil {
			jsonErr(w, 400, err.Error())
			return
		}
		if inc.ID == "" {
			inc.ID = genID()
		}
		mu.Lock()
		store.Income = append(store.Income, inc)
		persist()
		mu.Unlock()
		w.WriteHeader(201)
		json200(w, inc)
	}
}

func handleIncomeByID(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	switch r.Method {
	case http.MethodPut:
		var inc Income
		json.NewDecoder(r.Body).Decode(&inc)
		inc.ID = id
		mu.Lock()
		for i, x := range store.Income {
			if x.ID == id {
				store.Income[i] = inc
				break
			}
		}
		persist()
		mu.Unlock()
		json200(w, inc)
	case http.MethodDelete:
		mu.Lock()
		out := store.Income[:0]
		for _, x := range store.Income {
			if x.ID != id {
				out = append(out, x)
			}
		}
		store.Income = out
		persist()
		mu.Unlock()
		json200(w, map[string]string{"deleted": id})
	}
}

// Settings - key stored server-side only
func handleSettings(w http.ResponseWriter, r *http.Request) {
	switch r.Method {
	case http.MethodGet:
		mu.RLock()
		hasKey := store.Settings.OpenAIKey != ""
		mu.RUnlock()
		json200(w, map[string]bool{"hasKey": hasKey})
	case http.MethodPost:
		var s Settings
		json.NewDecoder(r.Body).Decode(&s)
		mu.Lock()
		store.Settings = s
		persist()
		mu.Unlock()
		json200(w, map[string]string{"status": "saved"})
	}
}

// AI Proxy - injects API key server-side, never exposes to client
func handleAIProxy(w http.ResponseWriter, r *http.Request) {
	mu.RLock()
	key := store.Settings.OpenAIKey
	mu.RUnlock()

	if key == "" {
		jsonErr(w, 400, "OpenAI API key not configured. Go to ⚙️ Settings.")
		return
	}

	bodyBytes, err := io.ReadAll(r.Body)
	if err != nil {
		jsonErr(w, 400, err.Error())
		return
	}

	req, err := http.NewRequestWithContext(r.Context(), "POST",
		"https://api.openai.com/v1/chat/completions",
		bytes.NewReader(bodyBytes))
	if err != nil {
		jsonErr(w, 500, err.Error())
		return
	}
	req.Header.Set("Authorization", "Bearer "+key)
	req.Header.Set("Content-Type", "application/json")

	client := &http.Client{Timeout: 90 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		jsonErr(w, 502, "OpenAI request failed: "+err.Error())
		return
	}
	defer resp.Body.Close()

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(resp.StatusCode)
	io.Copy(w, resp.Body)
}

// ── MAIN ─────────────────────────────────────────────────────────────────────

func main() {
	dataDir = os.Getenv("DATA_DIR")
	if dataDir == "" {
		dataDir = "./data"
	}
	os.MkdirAll(dataDir, 0755)
	loadStore()

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	mux := http.NewServeMux()
	mux.HandleFunc("/api/health",            cors(handleHealth))
	mux.HandleFunc("/api/store",             cors(handleStore))
	mux.HandleFunc("/api/categories",        cors(handleCategories))
	mux.HandleFunc("/api/categories/{id}",   cors(handleCategoryByID))
	mux.HandleFunc("/api/expenses",          cors(handleExpenses))
	mux.HandleFunc("/api/expenses/{id}",     cors(handleExpenseByID))
	mux.HandleFunc("/api/income",            cors(handleIncomes))
	mux.HandleFunc("/api/income/{id}",       cors(handleIncomeByID))
	mux.HandleFunc("/api/settings",          cors(handleSettings))
	mux.HandleFunc("/api/ai",                cors(handleAIProxy))

	log.Printf("🔐 Vault backend listening on :%s", port)
	log.Fatal(http.ListenAndServe(":"+port, mux))
}
