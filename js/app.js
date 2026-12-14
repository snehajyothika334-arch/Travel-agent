import { ALL_AMENITIES, DESTINATIONS, HOTELS, getInitialDemoBookings } from './data.js';
import { PLANNER_INTERESTS, generateTripPlan } from './planner.js';
import {
  addDays,
  calculateStayPricing,
  escapeHtml,
  formatDateRange,
  formatDateReadable,
  formatINR,
  generateBookingId,
  getDefaultDates,
  getTodayISO,
  loadJSON,
  nightsBetween,
  saveJSON,
  validateStayDates,
} from './utils.js';

const STORAGE_KEYS = {
  BOOKINGS: 'travelmart_demo_bookings_v1',
  USER: 'travelmart_demo_user_v1',
  PLAN: 'travelmart_demo_plan_v1',
};

const defaultDates = getDefaultDates();

const state = {
  route: 'home',
  routeParam: null,
  search: {
    destination: '',
    checkIn: defaultDates.checkIn,
    checkOut: defaultDates.checkOut,
    guests: 2,
  },
  destFilter: {
    category: 'All',
    query: '',
  },
  hotelFilters: {
    maxPrice: 18000,
    stars: [],
    amenities: [],
    minGuestRating: 0,
    sortBy: 'recommended',
    mobileOpen: false,
  },
  hotelDetail: {
    selectedRoomId: null,
    activePhotoIndex: 0,
    roomsCount: 1,
  },
  bookingsTab: 'upcoming',
  bookings: [],
  user: null,
  authMode: 'signin',
  plannerForm: {
    destination: 'Jaipur',
    startDate: defaultDates.checkIn,
    endDate: defaultDates.checkOut,
    travelers: 2,
    pace: 'Balanced',
    budgetAmount: 45000,
    interests: ['Heritage & Forts', 'Food & Culinary', 'Photography'],
    revisionNote: '',
    variant: 0,
  },
  currentPlan: null,
};

function initState() {
  const savedBookings = loadJSON(STORAGE_KEYS.BOOKINGS, null);
  state.bookings = Array.isArray(savedBookings) && savedBookings.length > 0
    ? savedBookings
    : getInitialDemoBookings();
  saveJSON(STORAGE_KEYS.BOOKINGS, state.bookings);

  state.user = loadJSON(STORAGE_KEYS.USER, null);

  const savedPlan = loadJSON(STORAGE_KEYS.PLAN, null);
  state.currentPlan = savedPlan || generateTripPlan(state.plannerForm);
}

function showToast(message) {
  const region = document.getElementById('toast-region');
  if (!region) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  region.appendChild(el);
  setTimeout(() => {
    el.remove();
  }, 3600);
}

function navigate(hash) {
  window.location.hash = hash;
}

function parseRoute() {
  const raw = (window.location.hash || '#home').replace(/^#/, '');
  const parts = raw.split('/').filter(Boolean);
  const base = parts[0] || 'home';
  const param = parts[1] ? decodeURIComponent(parts[1]) : null;

  const valid = ['home', 'destinations', 'hotels', 'hotel', 'confirmation', 'bookings', 'planner'];
  state.route = valid.includes(base) ? base : 'home';
  state.routeParam = param;
}

function updateNavbarUI() {
  const routeKey = state.route === 'hotel' || state.route === 'confirmation' ? 'hotels' : state.route;
  document.querySelectorAll('.nav-link[data-route]').forEach((link) => {
    const isActive = link.dataset.route === routeKey;
    link.classList.toggle('is-active', isActive);
    if (isActive) {
      link.setAttribute('aria-current', 'page');
    } else {
      link.removeAttribute('aria-current');
    }
  });

  const upcomingCount = state.bookings.filter((b) => b.status === 'upcoming').length;
  const badge = document.getElementById('nav-bookings-badge');
  if (badge) {
    badge.textContent = String(upcomingCount);
    badge.setAttribute('aria-label', `${upcomingCount} upcoming bookings`);
  }

  const authSlot = document.getElementById('nav-auth-slot');
  if (authSlot) {
    if (state.user) {
      authSlot.innerHTML = `
        <div class="user-pill">
          <span>Hi, ${escapeHtml(state.user.name.split(' ')[0])}</span>
          <button type="button" class="btn btn-ghost btn-sm" id="signout-btn">Sign out</button>
        </div>
      `;
      document.getElementById('signout-btn')?.addEventListener('click', () => {
        state.user = null;
        saveJSON(STORAGE_KEYS.USER, null);
        updateNavbarUI();
        showToast('Signed out of demo account.');
        renderApp();
      });
    } else {
      authSlot.innerHTML = `
        <button type="button" class="btn btn-primary btn-sm" id="open-auth-btn">
          Sign in / Create account
        </button>
      `;
      document.getElementById('open-auth-btn')?.addEventListener('click', () => openAuthModal('signin'));
    }
  }
}

function closeMobileNav() {
  const nav = document.getElementById('primary-nav');
  const toggle = document.getElementById('mobile-menu-toggle');
  if (nav && toggle) {
    nav.classList.remove('is-open');
    toggle.setAttribute('aria-expanded', 'false');
  }
}

// ---------- Search Bar Builder ----------
function renderSearchWidget({ compact = false } = {}) {
  const today = getTodayISO();
  const minCheckout = addDays(state.search.checkIn || today, 1);

  return `
    <form id="global-search-form" class="search-widget" novalidate>
      <div class="search-grid">
        <div class="field-group">
          <label for="search-destination">Destination</label>
          <input
            id="search-destination"
            name="destination"
            type="text"
            class="input-control"
            list="destination-suggestions"
            placeholder="Where in India? (e.g. Goa, Jaipur)"
            value="${escapeHtml(state.search.destination)}"
          />
          <datalist id="destination-suggestions">
            ${DESTINATIONS.map((d) => `<option value="${escapeHtml(d.name)}">${escapeHtml(d.region)}</option>`).join('')}
          </datalist>
        </div>
        <div class="field-group">
          <label for="search-checkin">Check-in</label>
          <input
            id="search-checkin"
            name="checkIn"
            type="date"
            class="input-control"
            min="${today}"
            value="${escapeHtml(state.search.checkIn)}"
            required
          />
        </div>
        <div class="field-group">
          <label for="search-checkout">Check-out</label>
          <input
            id="search-checkout"
            name="checkOut"
            type="date"
            class="input-control"
            min="${minCheckout}"
            value="${escapeHtml(state.search.checkOut)}"
            required
          />
        </div>
        <div class="field-group">
          <label for="search-guests">Guests</label>
          <select id="search-guests" name="guests" class="input-control">
            ${[1, 2, 3, 4, 5, 6]
              .map(
                (n) =>
                  `<option value="${n}" ${Number(state.search.guests) === n ? 'selected' : ''}>${n} ${
                    n === 1 ? 'Guest' : 'Guests'
                  }</option>`
              )
              .join('')}
          </select>
        </div>
        <div class="search-actions">
          <button type="submit" class="btn btn-accent btn-lg">Search Hotels</button>
        </div>
      </div>
      <div id="search-error" class="form-error" role="alert" hidden style="margin-top:0.75rem;margin-bottom:0;"></div>
      ${
        compact
          ? ''
          : `
        <div class="search-quick-row">
          <div class="quick-dest-pills">
            <span class="quick-label">Popular:</span>
            ${DESTINATIONS.map(
              (d) =>
                `<button type="button" class="chip-btn js-quick-dest" data-dest="${escapeHtml(d.name)}">${escapeHtml(
                  d.name
                )}</button>`
            ).join('')}
          </div>
          <button type="button" class="btn btn-ghost btn-sm" id="hero-ai-btn">
            ✨ Not sure where to go? Try AI Trip Planner →
          </button>
        </div>
      `
      }
    </form>
  `;
}

function bindSearchWidgetEvents(onValidSearch) {
  const form = document.getElementById('global-search-form');
  if (!form) return;

  const checkInInput = document.getElementById('search-checkin');
  const checkOutInput = document.getElementById('search-checkout');
  const errorBox = document.getElementById('search-error');

  checkInInput?.addEventListener('change', () => {
    const newMinOut = addDays(checkInInput.value || getTodayISO(), 1);
    if (checkOutInput) {
      checkOutInput.min = newMinOut;
      if (!checkOutInput.value || checkOutInput.value <= checkInInput.value) {
        checkOutInput.value = newMinOut;
      }
    }
  });

  form.querySelectorAll('.js-quick-dest').forEach((btn) => {
    btn.addEventListener('click', () => {
      const destInput = document.getElementById('search-destination');
      if (destInput) destInput.value = btn.dataset.dest || '';
      state.search.destination = btn.dataset.dest || '';
      navigate('#hotels');
    });
  });

  document.getElementById('hero-ai-btn')?.addEventListener('click', () => {
    const dest = document.getElementById('search-destination')?.value?.trim();
    if (dest) state.plannerForm.destination = dest;
    state.plannerForm.startDate = checkInInput?.value || state.search.checkIn;
    state.plannerForm.endDate = checkOutInput?.value || state.search.checkOut;
    state.plannerForm.travelers = Number(document.getElementById('search-guests')?.value || 2);
    state.currentPlan = generateTripPlan(state.plannerForm);
    saveJSON(STORAGE_KEYS.PLAN, state.currentPlan);
    navigate('#planner');
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const dest = document.getElementById('search-destination')?.value?.trim() || '';
    const checkIn = checkInInput?.value || '';
    const checkOut = checkOutInput?.value || '';
    const guests = Number(document.getElementById('search-guests')?.value || 2);

    const err = validateStayDates(checkIn, checkOut);
    if (err) {
      if (errorBox) {
        errorBox.textContent = err;
        errorBox.hidden = false;
      }
      return;
    }

    if (errorBox) errorBox.hidden = true;
    state.search = { destination: dest, checkIn, checkOut, guests };
    onValidSearch();
  });
}

// ---------- Home View ----------
function renderHome() {
  const featuredDestinations = DESTINATIONS.slice(0, 6);
  const featuredHotels = [
    HOTELS.find((h) => h.id === 'marigold-cove-goa'),
    HOTELS.find((h) => h.id === 'suryagarh-haveli-jaipur'),
    HOTELS.find((h) => h.id === 'pichola-pavilion-udaipur'),
  ].filter(Boolean);

  const nights = nightsBetween(state.search.checkIn, state.search.checkOut) || 3;

  return `
    <section class="hero-section">
      <div class="container">
        <div class="hero-banner">
          <img
            src="assets/images/hero-goa.jpg"
            alt="Sunset infinity pool overlooking palm trees and calm sea at a luxury coastal resort in Goa"
            class="hero-bg"
          />
          <div class="hero-overlay"></div>
          <div class="hero-content">
            <span class="pill-soft" style="background: rgba(255,255,255,0.18); color: #fff; margin-bottom: 0.75rem;">
              Transparent ₹ INR Pricing · Curated India Stays
            </span>
            <h1 class="display-title hero-title">
              Discover India's warmest stays &amp; plan every day with AI.
            </h1>
            <p class="hero-lead">
              Compare handpicked heritage palaces, coastal villas, and mountain retreats with clear INR taxes—or let our AI trip assistant craft a custom itinerary in seconds.
            </p>
            ${renderSearchWidget()}
          </div>
        </div>

        <div class="trust-strip" aria-label="TravelMart AI highlights">
          <div class="trust-item">
            <div class="trust-icon" aria-hidden="true">₹</div>
            <div>
              <strong>100% Indian Rupee Pricing</strong>
              <span>Upfront nightly rates, GST slabs, and zero hidden dollar conversions.</span>
            </div>
          </div>
          <div class="trust-item">
            <div class="trust-icon" aria-hidden="true">✓</div>
            <div>
              <strong>Flexible Demo Cancellation</strong>
              <span>Clear 24–72 hour cancellation rules shown before you confirm.</span>
            </div>
          </div>
          <div class="trust-item">
            <div class="trust-icon" aria-hidden="true">✦</div>
            <div>
              <strong>AI Trip Planner</strong>
              <span>Tailored day-by-day plans matched to your interests and ₹ budget.</span>
            </div>
          </div>
          <div class="trust-item">
            <div class="trust-icon" aria-hidden="true">★</div>
            <div>
              <strong>Curated Hospitality</strong>
              <span>Sample properties across Goa, Rajasthan, Kerala &amp; the Himalayas.</span>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="page-section">
      <div class="container">
        <div class="section-header">
          <div>
            <span class="eyebrow">Explore Destinations</span>
            <h2 class="section-title">Handpicked Indian Getaways</h2>
            <p class="section-subtitle">Browse coastal escapes, royal cities, misty tea hills, and mountain retreats.</p>
          </div>
          <a href="#destinations" class="btn btn-outline">View all destinations →</a>
        </div>
        <div class="grid-3">
          ${featuredDestinations.map((d) => renderDestinationCard(d)).join('')}
        </div>
      </div>
    </section>

    <section class="page-section" style="padding-top: 0.5rem;">
      <div class="container">
        <div class="section-header">
          <div>
            <span class="eyebrow">Featured Hotels</span>
            <h2 class="section-title">Guest-Favourite Stays (Sample Rates in ₹)</h2>
            <p class="section-subtitle">Showing room rates per night plus estimated ${nights}-night stay totals.</p>
          </div>
          <a href="#hotels" class="btn btn-outline">Browse all ${HOTELS.length} hotels →</a>
        </div>
        <div class="grid-3">
          ${featuredHotels.map((h) => renderCompactHotelCard(h, nights)).join('')}
        </div>
      </div>
    </section>

    <section class="page-section" style="padding-top: 0.5rem;">
      <div class="container">
        <div class="ai-spotlight">
          <div>
            <span class="pill-demo">Simulated AI Travel Assistant</span>
            <h2>Build a complete ₹-budgeted itinerary in seconds</h2>
            <p>
              Tell TravelMart AI your destination, travel dates, interests, and budget in Indian Rupees. Get day-wise activities, hotel matches, and estimated costs—then revise anytime.
            </p>
          </div>
          <a href="#planner" class="btn btn-accent btn-lg">Open AI Trip Planner →</a>
        </div>
      </div>
    </section>
  `;
}

function renderDestinationCard(dest) {
  return `
    <article class="dest-card">
      <div class="dest-media">
        <img src="${escapeHtml(dest.image)}" alt="${escapeHtml(dest.name)}, ${escapeHtml(dest.region)}" loading="lazy" />
        <span class="dest-category-badge">${escapeHtml(dest.category)}</span>
      </div>
      <div class="dest-body">
        <div class="dest-top">
          <h3 class="dest-name">${escapeHtml(dest.name)}</h3>
          <span class="dest-region">${escapeHtml(dest.region)}</span>
        </div>
        <p class="dest-desc">${escapeHtml(dest.description)}</p>
        <div class="dest-highlights">
          ${dest.highlights
            .slice(0, 3)
            .map((hl) => `<span class="tag-muted">${escapeHtml(hl)}</span>`)
            .join('')}
        </div>
        <div class="dest-meta-row">
          <span>Best time: <strong>${escapeHtml(dest.bestTime)}</strong></span>
          <span>From <strong>${formatINR(dest.avgNightly)}</strong> / night</span>
        </div>
        <div class="dest-actions">
          <button type="button" class="btn btn-primary btn-sm js-explore-dest" data-dest="${escapeHtml(dest.name)}">
            Explore Hotels
          </button>
          <button type="button" class="btn btn-outline btn-sm js-plan-dest" data-dest="${escapeHtml(dest.name)}">
            Plan with AI
          </button>
        </div>
      </div>
    </article>
  `;
}

function renderCompactHotelCard(hotel, nights) {
  const pricing = calculateStayPricing(hotel.nightlyPrice, nights, 1);
  return `
    <article class="hotel-card hotel-card-compact">
      <div class="hotel-media">
        <img src="${escapeHtml(hotel.image)}" alt="${escapeHtml(hotel.name)} in ${escapeHtml(hotel.location)}" loading="lazy" />
        <span class="hotel-star-badge">${hotel.stars} ★ Hotel</span>
      </div>
      <div class="hotel-body">
        <div>
          <div class="hotel-top">
            <div>
              <h3 class="hotel-title">${escapeHtml(hotel.name)}</h3>
              <p class="hotel-location">${escapeHtml(hotel.location)}</p>
            </div>
            <div class="rating-badge" aria-label="Guest rating ${hotel.guestRating} out of 5">
              ${hotel.guestRating} ★
            </div>
          </div>
          <div class="hotel-amenities" style="margin-top:0.75rem;">
            ${hotel.amenities
              .slice(0, 3)
              .map((a) => `<span class="tag-muted">${escapeHtml(a)}</span>`)
              .join('')}
          </div>
        </div>
        <div class="hotel-bottom">
          <div class="price-display">
            <div class="price-nightly">${formatINR(hotel.nightlyPrice)} <span>per night</span></div>
            <div class="price-sub">${formatINR(pricing.total)} total (${nights} nights incl. GST &amp; fees)</div>
          </div>
          <div class="hotel-card-actions">
            <a href="#hotel/${encodeURIComponent(hotel.id)}" class="btn btn-primary btn-sm">View details</a>
          </div>
        </div>
      </div>
    </article>
  `;
}

// ---------- Destinations View ----------
function renderDestinationsPage() {
  const categories = ['All', 'Beach', 'Heritage', 'Mountains', 'Nature', 'Wellness'];
  const q = state.destFilter.query.trim().toLowerCase();
  const filtered = DESTINATIONS.filter((d) => {
    const matchCat = state.destFilter.category === 'All' || d.category === state.destFilter.category;
    const matchQ =
      !q ||
      d.name.toLowerCase().includes(q) ||
      d.region.toLowerCase().includes(q) ||
      d.tagline.toLowerCase().includes(q) ||
      d.highlights.some((h) => h.toLowerCase().includes(q));
    return matchCat && matchQ;
  });

  return `
    <div class="page-header-band">
      <div class="container">
        <span class="eyebrow">Discover India</span>
        <h1 class="display-title" style="font-size: clamp(1.75rem, 3vw, 2.4rem);">Curated Destinations</h1>
        <p class="section-subtitle" style="margin-top: 0.35rem;">
          Explore sample Indian destinations by travel style, compare average nightly rates in ₹, and jump straight to hotels or AI planning.
        </p>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:1rem;margin-top:1.25rem;flex-wrap:wrap;">
          <div class="quick-dest-pills" role="group" aria-label="Filter destinations by category">
            ${categories
              .map(
                (cat) => `
              <button
                type="button"
                class="chip-btn js-dest-cat ${state.destFilter.category === cat ? 'is-active' : ''}"
                data-cat="${cat}"
              >${cat}</button>
            `
              )
              .join('')}
          </div>
          <div style="min-width: 240px;">
            <label for="dest-search-input" class="skip-link">Filter destinations by keyword</label>
            <input
              id="dest-search-input"
              type="search"
              class="input-control"
              placeholder="Filter by city, region, or vibe..."
              value="${escapeHtml(state.destFilter.query)}"
            />
          </div>
        </div>
      </div>
    </div>

    <section class="page-section">
      <div class="container">
        ${
          filtered.length === 0
            ? `
          <div class="empty-state">
            <h3>No destinations match "${escapeHtml(state.destFilter.query)}"</h3>
            <p>Try clearing your keyword or choosing "All" categories to see all curated Indian getaways.</p>
            <button type="button" class="btn btn-primary" id="reset-dest-filters">Reset destination filters</button>
          </div>
        `
            : `
          <div class="grid-3">
            ${filtered.map((d) => renderDestinationCard(d)).join('')}
          </div>
        `
        }
      </div>
    </section>
  `;
}

// ---------- Hotels Results View ----------
function getFilteredHotels() {
  const q = state.search.destination.trim().toLowerCase();
  const { maxPrice, stars, amenities, minGuestRating, sortBy } = state.hotelFilters;

  const list = HOTELS.filter((h) => {
    const matchDest =
      !q ||
      h.destination.toLowerCase().includes(q) ||
      h.location.toLowerCase().includes(q) ||
      h.name.toLowerCase().includes(q);

    const matchPrice = h.nightlyPrice <= maxPrice;
    const matchStars = stars.length === 0 || stars.includes(h.stars);
    const matchGuest = h.guestRating >= minGuestRating;
    const matchAmenities =
      amenities.length === 0 || amenities.every((a) => h.amenities.includes(a));

    return matchDest && matchPrice && matchStars && matchGuest && matchAmenities;
  });

  if (sortBy === 'price-asc') {
    list.sort((a, b) => a.nightlyPrice - b.nightlyPrice);
  } else if (sortBy === 'price-desc') {
    list.sort((a, b) => b.nightlyPrice - a.nightlyPrice);
  } else if (sortBy === 'rating-desc') {
    list.sort((a, b) => b.guestRating - a.guestRating);
  }

  return list;
}

function renderHotelsPage() {
  const nights = nightsBetween(state.search.checkIn, state.search.checkOut) || 3;
  const filtered = getFilteredHotels();
  const { maxPrice, stars, amenities, minGuestRating, sortBy, mobileOpen } = state.hotelFilters;

  return `
    <div class="page-header-band">
      <div class="container">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:1rem;flex-wrap:wrap;margin-bottom:1rem;">
          <div>
            <span class="pill-demo">Sample Hotel Inventory · Demo Rates</span>
            <h1 class="display-title" style="font-size: clamp(1.6rem, 2.8vw, 2.2rem); margin-top: 0.35rem;">
              ${state.search.destination ? `Hotels in ${escapeHtml(state.search.destination)}` : 'All Curated Hotels in India'}
            </h1>
            <p class="section-subtitle">
              ${formatDateRange(state.search.checkIn, state.search.checkOut)} · ${state.search.guests} ${
    state.search.guests === 1 ? 'Guest' : 'Guests'
  }
            </p>
          </div>
          ${
            state.search.destination
              ? `<button type="button" class="btn btn-outline btn-sm" id="clear-dest-search">Show all destinations</button>`
              : ''
          }
        </div>
        ${renderSearchWidget({ compact: true })}
      </div>
    </div>

    <div class="container hotels-layout">
      <aside class="filter-panel ${mobileOpen ? '' : 'is-collapsed-mobile'}" id="hotel-filters-panel" aria-label="Hotel filters">
        <div class="filter-panel-head">
          <h2>Filter Results</h2>
          <button type="button" class="btn btn-ghost btn-sm" id="reset-hotel-filters">Reset all</button>
        </div>

        <div class="filter-block">
          <label for="filter-price-range" class="filter-label">
            Max Nightly Price: <span style="color:var(--primary);">${formatINR(maxPrice)}</span>
          </label>
          <div class="range-row">
            <span>₹3,500</span>
            <span>₹18,000+</span>
          </div>
          <input
            id="filter-price-range"
            type="range"
            class="range-input"
            min="3500"
            max="18000"
            step="500"
            value="${maxPrice}"
          />
          <div class="quick-dest-pills" style="margin-top:0.65rem;">
            <button type="button" class="chip-btn js-price-preset" data-price="6000">≤ ₹6,000</button>
            <button type="button" class="chip-btn js-price-preset" data-price="10000">≤ ₹10,000</button>
            <button type="button" class="chip-btn js-price-preset" data-price="18000">All</button>
          </div>
        </div>

        <div class="filter-block">
          <span class="filter-label">Star Rating</span>
          <div class="check-list">
            ${[5, 4, 3]
              .map(
                (s) => `
              <label class="check-item">
                <input type="checkbox" class="js-star-filter" value="${s}" ${stars.includes(s) ? 'checked' : ''} />
                <span>${s} Star Hotels</span>
              </label>
            `
              )
              .join('')}
          </div>
        </div>

        <div class="filter-block">
          <span class="filter-label">Guest Rating</span>
          <div class="check-list">
            ${[
              { val: 0, label: 'Any guest rating' },
              { val: 4.0, label: '4.0+ Very Good' },
              { val: 4.5, label: '4.5+ Superb' },
              { val: 4.8, label: '4.8+ Exceptional' },
            ]
              .map(
                (opt) => `
              <label class="check-item">
                <input
                  type="radio"
                  name="guestRating"
                  class="js-rating-filter"
                  value="${opt.val}"
                  ${Number(minGuestRating) === opt.val ? 'checked' : ''}
                />
                <span>${opt.label}</span>
              </label>
            `
              )
              .join('')}
          </div>
        </div>

        <div class="filter-block">
          <span class="filter-label">Amenities</span>
          <div class="check-list">
            ${ALL_AMENITIES.map(
              (am) => `
              <label class="check-item">
                <input
                  type="checkbox"
                  class="js-amenity-filter"
                  value="${escapeHtml(am)}"
                  ${amenities.includes(am) ? 'checked' : ''}
                />
                <span>${escapeHtml(am)}</span>
              </label>
            `
            ).join('')}
          </div>
        </div>
      </aside>

      <section aria-label="Hotel results">
        <div class="results-toolbar">
          <div style="display:flex;align-items:center;gap:0.75rem;flex-wrap:wrap;">
            <button type="button" class="btn btn-outline btn-sm mobile-filter-toggle" id="toggle-mobile-filters">
              ${mobileOpen ? 'Hide Filters' : 'Show Filters'}
            </button>
            <div class="results-count" aria-live="polite">
              Showing ${filtered.length} ${filtered.length === 1 ? 'hotel' : 'hotels'}
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:0.5rem;">
            <label for="hotel-sort-select" style="font-size:0.88rem;font-weight:600;color:var(--text-muted);">Sort by:</label>
            <select id="hotel-sort-select" class="input-control" style="width:auto;min-height:38px;">
              <option value="recommended" ${sortBy === 'recommended' ? 'selected' : ''}>Recommended</option>
              <option value="price-asc" ${sortBy === 'price-asc' ? 'selected' : ''}>Price: Low to High (₹)</option>
              <option value="price-desc" ${sortBy === 'price-desc' ? 'selected' : ''}>Price: High to Low (₹)</option>
              <option value="rating-desc" ${sortBy === 'rating-desc' ? 'selected' : ''}>Highest Guest Rating</option>
            </select>
          </div>
        </div>

        ${
          filtered.length === 0
            ? `
          <div class="empty-state">
            <h3>No hotels match your current filters</h3>
            <p>
              Try increasing your nightly ₹ budget, clearing amenity selections, or searching across all destinations.
            </p>
            <button type="button" class="btn btn-primary" id="empty-reset-filters">Reset all filters</button>
          </div>
        `
            : `
          <div class="hotel-list">
            ${filtered.map((h) => renderHotelResultCard(h, nights)).join('')}
          </div>
        `
        }
      </section>
    </div>
  `;
}

function renderHotelResultCard(hotel, nights) {
  const pricing = calculateStayPricing(hotel.nightlyPrice, nights, 1);

  return `
    <article class="hotel-card">
      <div class="hotel-media">
        <img src="${escapeHtml(hotel.image)}" alt="${escapeHtml(hotel.name)} in ${escapeHtml(hotel.location)}" loading="lazy" />
        <span class="hotel-star-badge">${hotel.stars} ★ · ${escapeHtml(hotel.destination)}</span>
      </div>
      <div class="hotel-body">
        <div>
          <div class="hotel-top">
            <div>
              <h2 class="hotel-title">${escapeHtml(hotel.name)}</h2>
              <p class="hotel-location">${escapeHtml(hotel.location)}</p>
            </div>
            <div class="rating-badge">
              <span>${hotel.guestRating} ★</span>
              <small>(${hotel.reviewCount} reviews)</small>
            </div>
          </div>
          <p style="margin: 0.55rem 0 0.7rem; font-size: 0.91rem; color: var(--text-muted);">
            ${escapeHtml(hotel.highlights[0])}
          </p>
          <div class="hotel-amenities">
            ${hotel.amenities
              .slice(0, 5)
              .map((a) => `<span class="tag-muted">${escapeHtml(a)}</span>`)
              .join('')}
          </div>
        </div>

        <div class="hotel-bottom">
          <div class="price-display">
            <div class="price-nightly">${formatINR(hotel.nightlyPrice)} <span>per night</span></div>
            <div class="price-sub">
              ${formatINR(pricing.roomCost)} room (${nights}n) + ${formatINR(pricing.taxes + pricing.convenienceFee)} taxes &amp; fees =
              <strong>${formatINR(pricing.total)} total</strong>
            </div>
          </div>
          <div class="hotel-card-actions">
            <a href="#hotel/${encodeURIComponent(hotel.id)}" class="btn btn-outline btn-sm">View details</a>
            <a href="#hotel/${encodeURIComponent(hotel.id)}" class="btn btn-primary btn-sm">Book now</a>
          </div>
        </div>
      </div>
    </article>
  `;
}

// ---------- Hotel Details & Demo Checkout View ----------
function renderHotelDetailPage(hotelId) {
  const hotel = HOTELS.find((h) => h.id === hotelId) || HOTELS[0];
  if (!hotel) return '';

  const gallery = hotel.gallery && hotel.gallery.length ? hotel.gallery : [hotel.image];
  const photoIdx = Math.min(state.hotelDetail.activePhotoIndex, gallery.length - 1);
  const selectedRoom =
    hotel.rooms.find((r) => r.id === state.hotelDetail.selectedRoomId) || hotel.rooms[0];

  const today = getTodayISO();
  const minOut = addDays(state.search.checkIn || today, 1);
  const nights = nightsBetween(state.search.checkIn, state.search.checkOut) || 3;
  const guests = Number(state.search.guests || 2);
  const minRoomsNeeded = Math.max(1, Math.ceil(guests / selectedRoom.maxGuests));
  const roomsCount = Math.max(minRoomsNeeded, state.hotelDetail.roomsCount || 1);
  state.hotelDetail.roomsCount = roomsCount;

  const pricing = calculateStayPricing(selectedRoom.nightlyRate, nights, roomsCount);

  return `
    <div class="page-header-band">
      <div class="container">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:1rem;flex-wrap:wrap;">
          <div>
            <a href="#hotels" class="btn btn-ghost btn-sm" style="padding-left:0;">← Back to hotel results</a>
            <div style="display:flex;align-items:center;gap:0.6rem;flex-wrap:wrap;margin-top:0.25rem;">
              <span class="pill-soft">${hotel.stars} ★ Hotel</span>
              <span class="pill-demo">Sample Property · Demo Checkout</span>
            </div>
            <h1 class="display-title" style="font-size: clamp(1.7rem, 3vw, 2.35rem); margin-top: 0.4rem;">
              ${escapeHtml(hotel.name)}
            </h1>
            <p class="section-subtitle">${escapeHtml(hotel.location)} · ${hotel.guestRating} ★ (${hotel.reviewCount} verified demo reviews)</p>
          </div>
          <div style="text-align:right;">
            <div class="price-nightly">${formatINR(selectedRoom.nightlyRate)} <span>per night</span></div>
            <div class="price-sub">Check-in ${escapeHtml(hotel.checkInTime)} · Check-out ${escapeHtml(hotel.checkOutTime)}</div>
          </div>
        </div>
      </div>
    </div>

    <div class="container details-layout">
      <div class="stack-md">
        <div>
          <div class="gallery-main">
            <img src="${escapeHtml(gallery[photoIdx])}" alt="${escapeHtml(hotel.name)} photo ${photoIdx + 1}" />
          </div>
          ${
            gallery.length > 1
              ? `
            <div class="gallery-thumbs">
              ${gallery
                .map(
                  (src, idx) => `
                <button
                  type="button"
                  class="thumb-btn ${idx === photoIdx ? 'is-active' : ''} js-gallery-thumb"
                  data-idx="${idx}"
                  aria-label="Show photo ${idx + 1}"
                >
                  <img src="${escapeHtml(src)}" alt="" />
                </button>
              `
                )
                .join('')}
            </div>
          `
              : ''
          }
        </div>

        <section class="card-panel">
          <h2 style="margin-top:0;font-family:var(--font-display);">About this stay</h2>
          <p style="color:var(--text-muted);margin-bottom:1rem;">${escapeHtml(hotel.description)}</p>
          <h3 style="font-size:1rem;margin-bottom:0.5rem;">Property Highlights</h3>
          <ul style="margin:0 0 1rem;padding-left:1.2rem;color:var(--text);">
            ${hotel.highlights.map((hl) => `<li style="margin-bottom:0.3rem;">${escapeHtml(hl)}</li>`).join('')}
          </ul>
          <h3 style="font-size:1rem;margin-bottom:0.5rem;">Amenities</h3>
          <div class="hotel-amenities">
            ${hotel.amenities.map((a) => `<span class="tag-muted">${escapeHtml(a)}</span>`).join('')}
          </div>
        </section>

        <section class="card-panel" aria-labelledby="rooms-heading">
          <h2 id="rooms-heading" style="margin-top:0;font-family:var(--font-display);">Choose Your Room</h2>
          <div class="stack-md">
            ${hotel.rooms
              .map((room) => {
                const isSelected = room.id === selectedRoom.id;
                return `
                  <div class="room-option-card ${isSelected ? 'is-selected' : ''}">
                    <div>
                      <strong style="font-size:1.05rem;">${escapeHtml(room.name)}</strong>
                      <p class="room-meta">${escapeHtml(room.bedType)} · Max ${room.maxGuests} guests per room</p>
                      <div class="hotel-amenities">
                        ${room.perks.map((p) => `<span class="tag-muted">${escapeHtml(p)}</span>`).join('')}
                      </div>
                    </div>
                    <div style="text-align:right;">
                      <div style="font-size:1.15rem;font-weight:700;">${formatINR(room.nightlyRate)} <small style="font-weight:500;color:var(--text-muted);">/ night</small></div>
                      <button
                        type="button"
                        class="btn ${isSelected ? 'btn-primary' : 'btn-outline'} btn-sm js-select-room"
                        data-room-id="${escapeHtml(room.id)}"
                        style="margin-top:0.45rem;"
                      >
                        ${isSelected ? '✓ Selected' : 'Select Room'}
                      </button>
                    </div>
                  </div>
                `;
              })
              .join('')}
          </div>
        </section>

        <section class="cancellation-box" aria-label="Cancellation Policy">
          <strong>Cancellation Policy:</strong> ${escapeHtml(hotel.cancellationPolicy)}
        </section>
      </div>

      <aside class="card-panel summary-sticky" aria-label="Booking Summary and Demo Checkout">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;margin-bottom:0.75rem;">
          <h2 style="margin:0;font-family:var(--font-display);font-size:1.35rem;">Booking Summary</h2>
          <span class="pill-demo">Demo Checkout</span>
        </div>

        <div class="form-row-2">
          <div class="form-group">
            <label for="detail-checkin">Check-in Date</label>
            <input id="detail-checkin" type="date" min="${today}" value="${escapeHtml(state.search.checkIn)}" />
          </div>
          <div class="form-group">
            <label for="detail-checkout">Check-out Date</label>
            <input id="detail-checkout" type="date" min="${minOut}" value="${escapeHtml(state.search.checkOut)}" />
          </div>
        </div>

        <div class="form-row-2">
          <div class="form-group">
            <label for="detail-guests">Guests</label>
            <select id="detail-guests">
              ${[1, 2, 3, 4, 5, 6]
                .map((n) => `<option value="${n}" ${guests === n ? 'selected' : ''}>${n} ${n === 1 ? 'Guest' : 'Guests'}</option>`)
                .join('')}
            </select>
          </div>
          <div class="form-group">
            <label for="detail-rooms">Rooms</label>
            <select id="detail-rooms">
              ${[1, 2, 3]
                .map(
                  (r) =>
                    `<option value="${r}" ${roomsCount === r ? 'selected' : ''} ${r < minRoomsNeeded ? 'disabled' : ''}>${r} ${
                      r === 1 ? 'Room' : 'Rooms'
                    }</option>`
                )
                .join('')}
            </select>
          </div>
        </div>

        ${
          minRoomsNeeded > 1
            ? `<p class="helper-text" style="color:var(--primary);font-weight:600;">${guests} guests require at least ${minRoomsNeeded} rooms for ${escapeHtml(
                selectedRoom.name
              )} (max ${selectedRoom.maxGuests} guests/room).</p>`
            : ''
        }

        <div class="breakdown-list">
          <div class="breakdown-row">
            <span>Selected room</span>
            <strong>${escapeHtml(selectedRoom.name)}</strong>
          </div>
          <div class="breakdown-row">
            <span>Room cost (${roomsCount} × ${nights} ${nights === 1 ? 'night' : 'nights'} × ${formatINR(selectedRoom.nightlyRate)})</span>
            <span>${formatINR(pricing.roomCost)}</span>
          </div>
          <div class="breakdown-row">
            <span>Hotel Taxes &amp; GST (${pricing.gstPercent}%)</span>
            <span>${formatINR(pricing.taxes)}</span>
          </div>
          <div class="breakdown-row">
            <span>Platform &amp; Booking Fee</span>
            <span>${formatINR(pricing.convenienceFee)}</span>
          </div>
        </div>

        <div class="breakdown-total">
          <span>Total Payable</span>
          <span>${formatINR(pricing.total)} total</span>
        </div>

        <div class="demo-checkout-notice">
          <strong>Demo Checkout Only:</strong> Sample inventory &amp; pricing. Submitting this form creates a local demo reservation—no payment is charged.
        </div>

        <form id="checkout-form" novalidate>
          <div class="form-group">
            <label for="guest-name">Primary Guest Full Name</label>
            <input
              id="guest-name"
              type="text"
              placeholder="e.g. Ananya Iyer"
              value="${escapeHtml(state.user ? state.user.name : '')}"
              required
            />
          </div>
          <div class="form-group">
            <label for="guest-email">Email for Demo Receipt</label>
            <input
              id="guest-email"
              type="email"
              placeholder="you@example.com"
              value="${escapeHtml(state.user ? state.user.email : '')}"
              required
            />
          </div>
          <div class="form-group">
            <label for="guest-phone">Indian Mobile Number</label>
            <input id="guest-phone" type="tel" placeholder="+91 98765 43210" required />
          </div>
          <div class="form-group">
            <label for="guest-notes">Special Requests (Optional)</label>
            <textarea id="guest-notes" placeholder="e.g. Early check-in, vegetarian breakfast, quiet floor"></textarea>
          </div>
          <div id="checkout-error" class="form-error" role="alert" hidden></div>
          <button type="submit" class="btn btn-accent btn-lg btn-block">
            Confirm Demo Booking · ${formatINR(pricing.total)}
          </button>
        </form>
      </aside>
    </div>
  `;
}

// ---------- Booking Confirmation View ----------
function renderConfirmationPage(bookingId) {
  const booking = state.bookings.find((b) => b.id === bookingId) || state.bookings[0];
  if (!booking) {
    return `
      <div class="container page-section">
        <div class="empty-state">
          <h3>Booking reference not found</h3>
          <p>Explore our sample hotels or view your existing demo reservations in My Bookings.</p>
          <a href="#bookings" class="btn btn-primary">Go to My Bookings</a>
        </div>
      </div>
    `;
  }

  return `
    <div class="container confirmation-wrap">
      <div class="confirm-banner">
        <div class="confirm-check" aria-hidden="true">✓</div>
        <div>
          <span class="pill-demo" style="margin-bottom:0.4rem;">Demo Booking Confirmed · Sample Reservation</span>
          <h1 class="display-title" style="font-size:1.75rem;color:#14532d;">
            Your demo stay at ${escapeHtml(booking.hotelName)} is confirmed!
          </h1>
          <p style="margin:0.35rem 0 0;">
            Booking Reference: <strong>${escapeHtml(booking.id)}</strong> · No real payment was processed.
          </p>
        </div>
      </div>

      <div class="card-panel stack-md">
        <div style="display:flex;gap:1.1rem;align-items:center;flex-wrap:wrap;padding-bottom:1rem;border-bottom:1px solid var(--border);">
          <img
            src="${escapeHtml(booking.image)}"
            alt="${escapeHtml(booking.hotelName)}"
            style="width:140px;height:100px;object-fit:cover;border-radius:var(--radius-sm);"
          />
          <div>
            <h2 style="margin:0;font-family:var(--font-display);font-size:1.35rem;">${escapeHtml(booking.hotelName)}</h2>
            <p style="margin:0.2rem 0;color:var(--text-muted);">${escapeHtml(booking.location)}</p>
            <p style="margin:0;font-weight:600;">${escapeHtml(booking.roomName)} · ${booking.roomsCount} ${
    booking.roomsCount === 1 ? 'Room' : 'Rooms'
  }</p>
          </div>
        </div>

        <div class="form-row-2">
          <div>
            <span class="quick-label">Check-in</span>
            <div style="font-weight:700;">${formatDateReadable(booking.checkIn)}</div>
          </div>
          <div>
            <span class="quick-label">Check-out</span>
            <div style="font-weight:700;">${formatDateReadable(booking.checkOut)} (${booking.nights} nights)</div>
          </div>
          <div>
            <span class="quick-label">Primary Guest</span>
            <div style="font-weight:700;">${escapeHtml(booking.guestName)}</div>
            <div style="font-size:0.86rem;color:var(--text-muted);">${escapeHtml(booking.guestEmail)} · ${escapeHtml(
    booking.guestPhone
  )}</div>
          </div>
          <div>
            <span class="quick-label">Guests</span>
            <div style="font-weight:700;">${booking.guests} ${booking.guests === 1 ? 'Guest' : 'Guests'}</div>
          </div>
        </div>

        <div class="breakdown-list" style="margin-bottom:0;">
          <div class="breakdown-row">
            <span>Room Cost (${booking.roomsCount} × ${booking.nights} nights × ${formatINR(booking.pricing.nightlyRate)})</span>
            <span>${formatINR(booking.pricing.roomCost)}</span>
          </div>
          <div class="breakdown-row">
            <span>Hotel Taxes &amp; GST (${booking.pricing.gstPercent}%)</span>
            <span>${formatINR(booking.pricing.taxes)}</span>
          </div>
          <div class="breakdown-row">
            <span>Platform &amp; Booking Fee</span>
            <span>${formatINR(booking.pricing.convenienceFee)}</span>
          </div>
          <div class="breakdown-row" style="font-weight:700;font-size:1.1rem;padding-top:0.35rem;">
            <span>Total Paid (Demo)</span>
            <span>${formatINR(booking.pricing.total)} total</span>
          </div>
        </div>

        <div style="display:flex;gap:0.75rem;flex-wrap:wrap;">
          <a href="#bookings" class="btn btn-primary">View in My Bookings</a>
          <button type="button" class="btn btn-outline js-plan-dest" data-dest="${escapeHtml(booking.destination)}">
            Plan ${escapeHtml(booking.destination)} Activities with AI
          </button>
          <button type="button" class="btn btn-ghost" id="print-confirmation-btn">Print Summary</button>
        </div>
      </div>
    </div>
  `;
}

// ---------- My Bookings View ----------
function renderBookingsPage() {
  const upcoming = state.bookings.filter((b) => b.status === 'upcoming');
  const past = state.bookings.filter((b) => b.status === 'past');
  const cancelled = state.bookings.filter((b) => b.status === 'cancelled');

  const activeList =
    state.bookingsTab === 'upcoming'
      ? upcoming
      : state.bookingsTab === 'past'
      ? past
      : cancelled;

  return `
    <div class="page-header-band">
      <div class="container">
        <span class="pill-demo">Sample &amp; Session Demo Bookings</span>
        <h1 class="display-title" style="font-size: clamp(1.7rem, 3vw, 2.3rem); margin-top:0.35rem;">My Bookings</h1>
        <p class="section-subtitle">Manage your upcoming stays, review past trips, and inspect full ₹ INR tax breakdowns.</p>
      </div>
    </div>

    <section class="page-section">
      <div class="container">
        <div class="booking-tabs" role="tablist" aria-label="Booking categories">
          <button type="button" role="tab" class="tab-pill js-bookings-tab ${
            state.bookingsTab === 'upcoming' ? 'is-active' : ''
          }" data-tab="upcoming" aria-selected="${state.bookingsTab === 'upcoming'}">
            Upcoming (${upcoming.length})
          </button>
          <button type="button" role="tab" class="tab-pill js-bookings-tab ${
            state.bookingsTab === 'past' ? 'is-active' : ''
          }" data-tab="past" aria-selected="${state.bookingsTab === 'past'}">
            Past Trips (${past.length})
          </button>
          <button type="button" role="tab" class="tab-pill js-bookings-tab ${
            state.bookingsTab === 'cancelled' ? 'is-active' : ''
          }" data-tab="cancelled" aria-selected="${state.bookingsTab === 'cancelled'}">
            Cancelled (${cancelled.length})
          </button>
        </div>

        ${
          activeList.length === 0
            ? `
          <div class="empty-state">
            <h3>No ${escapeHtml(state.bookingsTab)} trips yet</h3>
            <p>
              ${
                state.bookingsTab === 'upcoming'
                  ? 'Ready for your next escape? Browse curated hotels across India or let our AI Trip Planner build a getaway.'
                  : 'Trips you complete or cancel in demo mode will appear here.'
              }
            </p>
            <div style="display:flex;gap:0.75rem;justify-content:center;flex-wrap:wrap;">
              <a href="#hotels" class="btn btn-primary">Browse Hotels</a>
              <a href="#planner" class="btn btn-outline">Open AI Trip Planner</a>
            </div>
          </div>
        `
            : `
          <div class="stack-md">
            ${activeList.map((b) => renderBookingCard(b)).join('')}
          </div>
        `
        }
      </div>
    </section>
  `;
}

function renderBookingCard(b) {
  const statusLabel =
    b.status === 'upcoming'
      ? 'Upcoming (Demo)'
      : b.status === 'past'
      ? 'Completed (Sample)'
      : 'Cancelled (Demo)';
  const statusClass =
    b.status === 'upcoming'
      ? 'status-upcoming'
      : b.status === 'past'
      ? 'status-past'
      : 'status-cancelled';

  return `
    <article class="booking-card">
      <div class="booking-card-media">
        <img src="${escapeHtml(b.image)}" alt="${escapeHtml(b.hotelName)}" loading="lazy" />
      </div>
      <div class="booking-card-body">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:0.75rem;flex-wrap:wrap;">
          <div>
            <div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;">
              <span class="status-pill ${statusClass}">${statusLabel}</span>
              <span style="font-size:0.82rem;color:var(--text-muted);font-weight:600;">Ref: ${escapeHtml(b.id)}</span>
            </div>
            <h2 style="font-family:var(--font-display);font-size:1.3rem;margin:0.35rem 0 0.15rem;">
              ${escapeHtml(b.hotelName)}
            </h2>
            <p style="margin:0;color:var(--text-muted);font-size:0.9rem;">
              ${escapeHtml(b.location)} · ${escapeHtml(b.roomName)}
            </p>
          </div>
          <div style="text-align:right;">
            <div style="font-size:1.25rem;font-weight:700;">${formatINR(b.pricing.total)} <small style="font-weight:500;color:var(--text-muted);">total</small></div>
            <div style="font-size:0.82rem;color:var(--text-muted);">${formatINR(b.pricing.nightlyRate)} per night</div>
          </div>
        </div>

        <div style="display:flex;gap:1.5rem;flex-wrap:wrap;font-size:0.9rem;color:var(--text);">
          <span><strong>Dates:</strong> ${formatDateRange(b.checkIn, b.checkOut)}</span>
          <span><strong>Guests:</strong> ${b.guests} ${b.guests === 1 ? 'Guest' : 'Guests'} · ${b.roomsCount} ${
    b.roomsCount === 1 ? 'Room' : 'Rooms'
  }</span>
        </div>

        <div style="display:flex;gap:0.6rem;flex-wrap:wrap;padding-top:0.5rem;border-top:1px solid var(--border);">
          <button type="button" class="btn btn-outline btn-sm js-view-receipt" data-booking-id="${escapeHtml(b.id)}">
            View Price Breakdown
          </button>
          <a href="#hotel/${encodeURIComponent(b.hotelId)}" class="btn btn-ghost btn-sm">
            View Hotel
          </a>
          ${
            b.status === 'upcoming'
              ? `<button type="button" class="btn btn-danger-outline btn-sm js-cancel-booking" data-booking-id="${escapeHtml(b.id)}">
                  Cancel Demo Booking
                </button>`
              : ''
          }
        </div>
      </div>
    </article>
  `;
}

// ---------- AI Trip Planner View ----------
function renderPlannerPage() {
  const f = state.plannerForm;
  const plan = state.currentPlan || generateTripPlan(f);
  const today = getTodayISO();
  const minEnd = addDays(f.startDate || today, 1);

  return `
    <div class="page-header-band">
      <div class="container">
        <span class="pill-demo">Simulated AI Trip Assistant · Demo Mode</span>
        <h1 class="display-title" style="font-size: clamp(1.7rem, 3vw, 2.3rem); margin-top:0.35rem;">
          AI Trip Planner
        </h1>
        <p class="section-subtitle">
          Enter your destination, dates, interests, and Indian Rupee (₹) budget to generate a tailored day-by-day itinerary with hotel recommendations.
        </p>
      </div>
    </div>

    <div class="container planner-layout">
      <aside class="card-panel" aria-label="Trip Planner Preferences">
        <h2 style="margin-top:0;font-family:var(--font-display);font-size:1.3rem;">Trip Preferences</h2>
        <form id="planner-form" novalidate>
          <div class="form-group">
            <label for="plan-dest">Destination</label>
            <input
              id="plan-dest"
              type="text"
              list="planner-dest-list"
              value="${escapeHtml(f.destination)}"
              placeholder="e.g. Jaipur, Goa, Udaipur, Munnar"
              required
            />
            <datalist id="planner-dest-list">
              ${DESTINATIONS.map((d) => `<option value="${escapeHtml(d.name)}">${escapeHtml(d.region)}</option>`).join('')}
            </datalist>
          </div>

          <div class="form-row-2">
            <div class="form-group">
              <label for="plan-start">Start Date</label>
              <input id="plan-start" type="date" min="${today}" value="${escapeHtml(f.startDate)}" required />
            </div>
            <div class="form-group">
              <label for="plan-end">End Date</label>
              <input id="plan-end" type="date" min="${minEnd}" value="${escapeHtml(f.endDate)}" required />
            </div>
          </div>

          <div class="form-row-2">
            <div class="form-group">
              <label for="plan-travelers">Travelers</label>
              <select id="plan-travelers">
                ${[1, 2, 3, 4, 5, 6]
                  .map((n) => `<option value="${n}" ${Number(f.travelers) === n ? 'selected' : ''}>${n} ${n === 1 ? 'Traveler' : 'Travelers'}</option>`)
                  .join('')}
              </select>
            </div>
            <div class="form-group">
              <label for="plan-pace">Travel Pace</label>
              <select id="plan-pace">
                ${['Relaxed', 'Balanced', 'Explorer']
                  .map((p) => `<option value="${p}" ${f.pace === p ? 'selected' : ''}>${p}</option>`)
                  .join('')}
              </select>
            </div>
          </div>

          <div class="form-group">
            <label for="plan-budget-range">
              Total Trip Budget: <strong id="plan-budget-display" style="color:var(--primary);">${formatINR(f.budgetAmount)}</strong>
            </label>
            <input
              id="plan-budget-range"
              type="range"
              class="range-input"
              min="15000"
              max="150000"
              step="2500"
              value="${f.budgetAmount}"
            />
            <div class="range-row">
              <span>₹15,000</span>
              <span>₹75,000</span>
              <span>₹1,50,000</span>
            </div>
          </div>

          <div class="form-group">
            <label>Interests (Pick 1 or more)</label>
            <div class="interest-grid" role="group" aria-label="Travel interests">
              ${PLANNER_INTERESTS.map((interest) => {
                const selected = f.interests.includes(interest);
                return `
                  <button
                    type="button"
                    class="interest-chip js-interest-chip ${selected ? 'is-selected' : ''}"
                    data-interest="${escapeHtml(interest)}"
                    aria-pressed="${selected}"
                  >
                    ${escapeHtml(interest)}
                  </button>
                `;
              }).join('')}
            </div>
          </div>

          <div id="planner-error" class="form-error" role="alert" hidden></div>
          <button type="submit" class="btn btn-accent btn-lg btn-block">Generate AI Itinerary</button>
        </form>
      </aside>

      <section class="stack-md" aria-label="Generated AI Itinerary">
        <div class="card-panel">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:1rem;flex-wrap:wrap;">
            <div>
              <span class="pill-soft">Simulated AI Plan · Variation #${plan.variant + 1}</span>
              <h2 class="display-title" style="font-size:1.65rem;margin-top:0.4rem;">
                ${plan.totalDays}-Day ${escapeHtml(plan.destination)} Itinerary
              </h2>
              <p style="margin:0.35rem 0 0;color:var(--text-muted);">
                ${escapeHtml(plan.summaryHighlights[0])} · ${escapeHtml(plan.summaryHighlights[1])}
              </p>
              ${
                plan.revisionNote
                  ? `<p style="margin:0.35rem 0 0;color:var(--accent-hover);font-weight:600;font-size:0.9rem;">Revision applied: "${escapeHtml(
                      plan.revisionNote
                    )}"</p>`
                  : ''
              }
            </div>
            <div style="text-align:right;">
              <span class="status-pill ${plan.costs.withinBudget ? 'status-upcoming' : 'status-cancelled'}">
                ${
                  plan.costs.withinBudget
                    ? `Within budget (${formatINR(plan.costs.difference)} buffer)`
                    : `${formatINR(plan.costs.difference)} above target budget`
                }
              </span>
              <div style="font-size:1.3rem;font-weight:700;margin-top:0.35rem;">
                ${formatINR(plan.costs.total)} <small style="font-weight:500;color:var(--text-muted);">est. total</small>
              </div>
            </div>
          </div>

          <div class="cost-grid" style="margin-top:1.15rem;">
            <div class="cost-tile">
              <span>Hotel Stay (${plan.nights}n incl. GST)</span>
              <strong>${formatINR(plan.costs.accommodation)}</strong>
            </div>
            <div class="cost-tile">
              <span>Activities &amp; Entry</span>
              <strong>${formatINR(plan.costs.activities)}</strong>
            </div>
            <div class="cost-tile">
              <span>Food &amp; Dining</span>
              <strong>${formatINR(plan.costs.food)}</strong>
            </div>
            <div class="cost-tile">
              <span>Local Transport</span>
              <strong>${formatINR(plan.costs.transport)}</strong>
            </div>
          </div>
        </div>

        <div class="revise-box">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:0.75rem;flex-wrap:wrap;margin-bottom:0.7rem;">
            <strong>Revise or Regenerate Your Plan</strong>
            <button type="button" class="btn btn-outline btn-sm" id="regenerate-plan-btn">
              ↻ Regenerate Fresh Variation
            </button>
          </div>
          <div class="quick-dest-pills" style="margin-bottom:0.75rem;">
            <span class="quick-label">Quick tweaks:</span>
            <button type="button" class="chip-btn js-quick-revise" data-note="More local food & cafés">More food spots</button>
            <button type="button" class="chip-btn js-quick-revise" data-note="Make it budget friendly">More budget-friendly</button>
            <button type="button" class="chip-btn js-quick-revise" data-note="More relaxed spa & sunset time">More relaxed &amp; spa</button>
            <button type="button" class="chip-btn js-quick-revise" data-note="Upgrade to luxury experiences">More luxury</button>
          </div>
          <form id="revise-plan-form" style="display:flex;gap:0.6rem;flex-wrap:wrap;">
            <label for="revise-input" class="skip-link">Revision instruction</label>
            <input
              id="revise-input"
              type="text"
              class="input-control"
              style="flex:1;min-width:220px;"
              placeholder="e.g. Add photography spots or focus on heritage forts..."
              value="${escapeHtml(f.revisionNote)}"
            />
            <button type="submit" class="btn btn-primary">Revise Plan</button>
          </form>
        </div>

        <div class="stack-md">
          <h3 style="margin:0;font-family:var(--font-display);font-size:1.3rem;">Suggested Day-by-Day Plan</h3>
          ${plan.days
            .map(
              (day) => `
            <article class="day-card">
              <div class="day-card-header">
                <strong style="font-size:1.05rem;">Day ${day.dayNumber}: ${escapeHtml(day.theme)}</strong>
                <span style="font-size:0.84rem;color:var(--text-muted);">${escapeHtml(plan.destination)}</span>
              </div>
              ${day.slots
                .map(
                  (slot) => `
                <div class="day-slot">
                  <span class="slot-time">${escapeHtml(slot.time)}</span>
                  <div>
                    <div style="font-weight:600;">${escapeHtml(slot.title)}</div>
                    <span class="tag-muted">${escapeHtml(slot.tag)}</span>
                  </div>
                  <div class="slot-cost">
                    ${slot.cost > 0 ? `${formatINR(slot.cost)} / person` : 'Free / Included'}
                  </div>
                </div>
              `
                )
                .join('')}
            </article>
          `
            )
            .join('')}
        </div>

        <div class="stack-md">
          <h3 style="margin:0;font-family:var(--font-display);font-size:1.3rem;">Recommended Stays for This Plan</h3>
          <div class="grid-2">
            ${plan.recommendedHotels.map((h) => renderCompactHotelCard(h, plan.nights)).join('')}
          </div>
        </div>
      </section>
    </div>
  `;
}

// ---------- Modals (Auth & Receipt) ----------
function openAuthModal(mode = 'signin') {
  const modal = document.getElementById('auth-modal');
  if (!modal) return;
  setAuthMode(mode);
  modal.hidden = false;
  document.getElementById('auth-email')?.focus();
}

function closeAuthModal() {
  const modal = document.getElementById('auth-modal');
  if (modal) modal.hidden = true;
}

function setAuthMode(mode) {
  state.authMode = mode;
  const isSignup = mode === 'signup';
  document.getElementById('tab-signin')?.classList.toggle('is-active', !isSignup);
  document.getElementById('tab-signup')?.classList.toggle('is-active', isSignup);
  document.getElementById('tab-signin')?.setAttribute('aria-selected', String(!isSignup));
  document.getElementById('tab-signup')?.setAttribute('aria-selected', String(isSignup));

  const nameGroup = document.getElementById('auth-name-group');
  if (nameGroup) nameGroup.hidden = !isSignup;

  const title = document.getElementById('auth-modal-title');
  if (title) title.textContent = isSignup ? 'Create Demo Account' : 'Sign in to TravelMart AI';

  const submitBtn = document.getElementById('auth-submit-btn');
  if (submitBtn) submitBtn.textContent = isSignup ? 'Create Demo Account' : 'Sign in';

  const errBox = document.getElementById('auth-error');
  if (errBox) errBox.hidden = true;
}

function openReceiptModal(bookingId) {
  const booking = state.bookings.find((b) => b.id === bookingId);
  const modal = document.getElementById('receipt-modal');
  const body = document.getElementById('receipt-modal-body');
  if (!booking || !modal || !body) return;

  body.innerHTML = `
    <div class="stack-md">
      <div class="demo-checkout-notice" style="margin-bottom:0;">
        Demo Booking Receipt (${escapeHtml(booking.id)}) — Sample data only.
      </div>
      <div>
        <h3 style="margin:0 0 0.25rem;font-family:var(--font-display);">${escapeHtml(booking.hotelName)}</h3>
        <p style="margin:0;color:var(--text-muted);">${escapeHtml(booking.location)} · ${escapeHtml(booking.roomName)}</p>
      </div>
      <div class="form-row-2">
        <div><span class="quick-label">Dates</span><div><strong>${formatDateRange(booking.checkIn, booking.checkOut)}</strong></div></div>
        <div><span class="quick-label">Guest</span><div><strong>${escapeHtml(booking.guestName)}</strong></div></div>
      </div>
      <div class="breakdown-list" style="margin:0;">
        <div class="breakdown-row">
          <span>Room Cost (${booking.roomsCount} × ${booking.nights} nights × ${formatINR(booking.pricing.nightlyRate)})</span>
          <span>${formatINR(booking.pricing.roomCost)}</span>
        </div>
        <div class="breakdown-row">
          <span>Hotel Taxes &amp; GST (${booking.pricing.gstPercent}%)</span>
          <span>${formatINR(booking.pricing.taxes)}</span>
        </div>
        <div class="breakdown-row">
          <span>Platform &amp; Booking Fee</span>
          <span>${formatINR(booking.pricing.convenienceFee)}</span>
        </div>
      </div>
      <div class="breakdown-total" style="margin:0;">
        <span>Total</span>
        <span>${formatINR(booking.pricing.total)} total</span>
      </div>
    </div>
  `;
  modal.hidden = false;
}

function closeReceiptModal() {
  const modal = document.getElementById('receipt-modal');
  if (modal) modal.hidden = true;
}

// ---------- Page Event Binding ----------
function bindPageEvents() {
  // Common destination action buttons
  document.querySelectorAll('.js-explore-dest').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.search.destination = btn.dataset.dest || '';
      navigate('#hotels');
    });
  });

  document.querySelectorAll('.js-plan-dest').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dest = btn.dataset.dest || 'Jaipur';
      state.plannerForm.destination = dest;
      state.currentPlan = generateTripPlan(state.plannerForm);
      saveJSON(STORAGE_KEYS.PLAN, state.currentPlan);
      navigate('#planner');
    });
  });

  if (state.route === 'home') {
    bindSearchWidgetEvents(() => navigate('#hotels'));
  }

  if (state.route === 'destinations') {
    document.querySelectorAll('.js-dest-cat').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.destFilter.category = btn.dataset.cat || 'All';
        renderApp();
      });
    });

    const input = document.getElementById('dest-search-input');
    input?.addEventListener('input', (e) => {
      state.destFilter.query = e.target.value;
      renderApp();
      const restored = document.getElementById('dest-search-input');
      if (restored) {
        restored.focus();
        restored.setSelectionRange(restored.value.length, restored.value.length);
      }
    });

    document.getElementById('reset-dest-filters')?.addEventListener('click', () => {
      state.destFilter = { category: 'All', query: '' };
      renderApp();
    });
  }

  if (state.route === 'hotels') {
    bindSearchWidgetEvents(() => renderApp());

    document.getElementById('clear-dest-search')?.addEventListener('click', () => {
      state.search.destination = '';
      renderApp();
    });

    document.getElementById('toggle-mobile-filters')?.addEventListener('click', () => {
      state.hotelFilters.mobileOpen = !state.hotelFilters.mobileOpen;
      renderApp();
    });

    const resetFilters = () => {
      state.hotelFilters = {
        maxPrice: 18000,
        stars: [],
        amenities: [],
        minGuestRating: 0,
        sortBy: 'recommended',
        mobileOpen: state.hotelFilters.mobileOpen,
      };
      renderApp();
    };

    document.getElementById('reset-hotel-filters')?.addEventListener('click', resetFilters);
    document.getElementById('empty-reset-filters')?.addEventListener('click', () => {
      state.search.destination = '';
      resetFilters();
    });

    document.getElementById('filter-price-range')?.addEventListener('input', (e) => {
      state.hotelFilters.maxPrice = Number(e.target.value);
      renderApp();
      document.getElementById('filter-price-range')?.focus();
    });

    document.querySelectorAll('.js-price-preset').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.hotelFilters.maxPrice = Number(btn.dataset.price);
        renderApp();
      });
    });

    document.querySelectorAll('.js-star-filter').forEach((cb) => {
      cb.addEventListener('change', () => {
        const val = Number(cb.value);
        if (cb.checked) {
          if (!state.hotelFilters.stars.includes(val)) state.hotelFilters.stars.push(val);
        } else {
          state.hotelFilters.stars = state.hotelFilters.stars.filter((s) => s !== val);
        }
        renderApp();
      });
    });

    document.querySelectorAll('.js-rating-filter').forEach((radio) => {
      radio.addEventListener('change', () => {
        state.hotelFilters.minGuestRating = Number(radio.value);
        renderApp();
      });
    });

    document.querySelectorAll('.js-amenity-filter').forEach((cb) => {
      cb.addEventListener('change', () => {
        const val = cb.value;
        if (cb.checked) {
          if (!state.hotelFilters.amenities.includes(val)) state.hotelFilters.amenities.push(val);
        } else {
          state.hotelFilters.amenities = state.hotelFilters.amenities.filter((a) => a !== val);
        }
        renderApp();
      });
    });

    document.getElementById('hotel-sort-select')?.addEventListener('change', (e) => {
      state.hotelFilters.sortBy = e.target.value;
      renderApp();
    });
  }

  if (state.route === 'hotel') {
    const hotel = HOTELS.find((h) => h.id === state.routeParam) || HOTELS[0];
    const selectedRoom =
      hotel.rooms.find((r) => r.id === state.hotelDetail.selectedRoomId) || hotel.rooms[0];

    document.querySelectorAll('.js-gallery-thumb').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.hotelDetail.activePhotoIndex = Number(btn.dataset.idx);
        renderApp();
      });
    });

    document.querySelectorAll('.js-select-room').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.hotelDetail.selectedRoomId = btn.dataset.roomId;
        renderApp();
      });
    });

    const dIn = document.getElementById('detail-checkin');
    const dOut = document.getElementById('detail-checkout');
    const dGuests = document.getElementById('detail-guests');
    const dRooms = document.getElementById('detail-rooms');

    dIn?.addEventListener('change', () => {
      state.search.checkIn = dIn.value;
      if (state.search.checkOut <= state.search.checkIn) {
        state.search.checkOut = addDays(state.search.checkIn, 1);
      }
      renderApp();
    });

    dOut?.addEventListener('change', () => {
      if (dOut.value > state.search.checkIn) {
        state.search.checkOut = dOut.value;
        renderApp();
      }
    });

    dGuests?.addEventListener('change', () => {
      state.search.guests = Number(dGuests.value);
      renderApp();
    });

    dRooms?.addEventListener('change', () => {
      state.hotelDetail.roomsCount = Number(dRooms.value);
      renderApp();
    });

    document.getElementById('checkout-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const errBox = document.getElementById('checkout-error');
      const dateErr = validateStayDates(state.search.checkIn, state.search.checkOut);
      if (dateErr) {
        errBox.textContent = dateErr;
        errBox.hidden = false;
        return;
      }

      const guestName = document.getElementById('guest-name')?.value?.trim() || '';
      const guestEmail = document.getElementById('guest-email')?.value?.trim() || '';
      const guestPhone = document.getElementById('guest-phone')?.value?.trim() || '';

      if (guestName.length < 2) {
        errBox.textContent = 'Please enter the primary guest full name.';
        errBox.hidden = false;
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guestEmail)) {
        errBox.textContent = 'Please enter a valid email address for your demo receipt.';
        errBox.hidden = false;
        return;
      }
      if (guestPhone.replace(/\D/g, '').length < 10) {
        errBox.textContent = 'Please enter a valid 10-digit mobile number.';
        errBox.hidden = false;
        return;
      }

      errBox.hidden = true;
      const nights = nightsBetween(state.search.checkIn, state.search.checkOut) || 3;
      const roomsCount = state.hotelDetail.roomsCount || 1;
      const pricing = calculateStayPricing(selectedRoom.nightlyRate, nights, roomsCount);

      const newBooking = {
        id: generateBookingId(),
        hotelId: hotel.id,
        hotelName: hotel.name,
        destination: hotel.destination,
        location: hotel.location,
        image: hotel.image,
        roomId: selectedRoom.id,
        roomName: selectedRoom.name,
        checkIn: state.search.checkIn,
        checkOut: state.search.checkOut,
        nights,
        guests: Number(state.search.guests || 2),
        roomsCount,
        guestName,
        guestEmail,
        guestPhone,
        pricing,
        status: 'upcoming',
        isDemoSample: false,
        createdAt: getTodayISO(),
      };

      state.bookings.unshift(newBooking);
      saveJSON(STORAGE_KEYS.BOOKINGS, state.bookings);
      updateNavbarUI();
      showToast(`Demo booking ${newBooking.id} confirmed!`);
      navigate(`#confirmation/${encodeURIComponent(newBooking.id)}`);
    });
  }

  if (state.route === 'confirmation') {
    document.getElementById('print-confirmation-btn')?.addEventListener('click', () => {
      window.print();
    });
  }

  if (state.route === 'bookings') {
    document.querySelectorAll('.js-bookings-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.bookingsTab = btn.dataset.tab || 'upcoming';
        renderApp();
      });
    });

    document.querySelectorAll('.js-view-receipt').forEach((btn) => {
      btn.addEventListener('click', () => {
        openReceiptModal(btn.dataset.bookingId);
      });
    });

    document.querySelectorAll('.js-cancel-booking').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.bookingId;
        const target = state.bookings.find((b) => b.id === id);
        if (!target) return;
        target.status = 'cancelled';
        saveJSON(STORAGE_KEYS.BOOKINGS, state.bookings);
        updateNavbarUI();
        showToast(`Cancelled demo booking ${id}.`);
        renderApp();
      });
    });
  }

  if (state.route === 'planner') {
    const budgetRange = document.getElementById('plan-budget-range');
    const budgetDisplay = document.getElementById('plan-budget-display');
    const startInput = document.getElementById('plan-start');
    const endInput = document.getElementById('plan-end');

    const destInput = document.getElementById('plan-dest');
    const travelersSelect = document.getElementById('plan-travelers');
    const paceSelect = document.getElementById('plan-pace');

    destInput?.addEventListener('input', () => {
      state.plannerForm.destination = destInput.value;
    });

    travelersSelect?.addEventListener('change', () => {
      state.plannerForm.travelers = Number(travelersSelect.value || 2);
    });

    paceSelect?.addEventListener('change', () => {
      state.plannerForm.pace = paceSelect.value || 'Balanced';
    });

    budgetRange?.addEventListener('input', () => {
      state.plannerForm.budgetAmount = Number(budgetRange.value);
      if (budgetDisplay) budgetDisplay.textContent = formatINR(state.plannerForm.budgetAmount);
    });

    startInput?.addEventListener('change', () => {
      state.plannerForm.startDate = startInput.value;
      const minEnd = addDays(startInput.value || getTodayISO(), 1);
      if (endInput) {
        endInput.min = minEnd;
        if (!endInput.value || endInput.value <= startInput.value) {
          endInput.value = addDays(startInput.value, 3);
        }
        state.plannerForm.endDate = endInput.value;
      }
    });

    endInput?.addEventListener('change', () => {
      state.plannerForm.endDate = endInput.value;
    });

    document.querySelectorAll('.js-interest-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        const interest = btn.dataset.interest;
        const idx = state.plannerForm.interests.indexOf(interest);
        if (idx >= 0) {
          if (state.plannerForm.interests.length > 1) {
            state.plannerForm.interests.splice(idx, 1);
          } else {
            showToast('Select at least one travel interest.');
            return;
          }
        } else {
          state.plannerForm.interests.push(interest);
        }
        renderApp();
      });
    });

    document.getElementById('planner-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const errBox = document.getElementById('planner-error');
      const destination = document.getElementById('plan-dest')?.value?.trim() || '';
      const startDate = startInput?.value || '';
      const endDate = endInput?.value || '';
      const travelers = Number(document.getElementById('plan-travelers')?.value || 2);
      const pace = document.getElementById('plan-pace')?.value || 'Balanced';

      if (destination.length < 2) {
        errBox.textContent = 'Please enter a destination name.';
        errBox.hidden = false;
        return;
      }

      const dateErr = validateStayDates(startDate, endDate);
      if (dateErr) {
        errBox.textContent = dateErr;
        errBox.hidden = false;
        return;
      }

      errBox.hidden = true;
      state.plannerForm = {
        ...state.plannerForm,
        destination,
        startDate,
        endDate,
        travelers,
        pace,
      };
      state.currentPlan = generateTripPlan(state.plannerForm);
      saveJSON(STORAGE_KEYS.PLAN, state.currentPlan);
      showToast(`Generated ${state.currentPlan.totalDays}-day ${destination} plan!`);
      renderApp();
    });

    document.getElementById('regenerate-plan-btn')?.addEventListener('click', () => {
      state.plannerForm.variant += 1;
      state.currentPlan = generateTripPlan(state.plannerForm);
      saveJSON(STORAGE_KEYS.PLAN, state.currentPlan);
      showToast('Generated a fresh itinerary variation.');
      renderApp();
    });

    document.querySelectorAll('.js-quick-revise').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.plannerForm.revisionNote = btn.dataset.note || '';
        state.plannerForm.variant += 1;
        state.currentPlan = generateTripPlan(state.plannerForm);
        saveJSON(STORAGE_KEYS.PLAN, state.currentPlan);
        showToast('Plan revised!');
        renderApp();
      });
    });

    document.getElementById('revise-plan-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const note = document.getElementById('revise-input')?.value?.trim() || '';
      state.plannerForm.revisionNote = note;
      state.plannerForm.variant += 1;
      state.currentPlan = generateTripPlan(state.plannerForm);
      saveJSON(STORAGE_KEYS.PLAN, state.currentPlan);
      showToast(note ? 'Itinerary updated with your revision.' : 'Itinerary refreshed.');
      renderApp();
    });
  }
}

function renderApp() {
  parseRoute();
  updateNavbarUI();
  closeMobileNav();

  const root = document.getElementById('app-root');
  if (!root) return;

  let html = '';
  if (state.route === 'home') {
    html = renderHome();
  } else if (state.route === 'destinations') {
    html = renderDestinationsPage();
  } else if (state.route === 'hotels') {
    html = renderHotelsPage();
  } else if (state.route === 'hotel') {
    html = renderHotelDetailPage(state.routeParam);
  } else if (state.route === 'confirmation') {
    html = renderConfirmationPage(state.routeParam);
  } else if (state.route === 'bookings') {
    html = renderBookingsPage();
  } else if (state.route === 'planner') {
    html = renderPlannerPage();
  }

  root.innerHTML = html;
  bindPageEvents();
}

// ---------- Global Listeners ----------
function bindGlobalEvents() {
  const menuBtn = document.getElementById('mobile-menu-toggle');
  const nav = document.getElementById('primary-nav');
  menuBtn?.addEventListener('click', () => {
    const isOpen = nav?.classList.toggle('is-open');
    menuBtn.setAttribute('aria-expanded', String(Boolean(isOpen)));
  });

  document.querySelectorAll('[data-open-auth]').forEach((btn) => {
    btn.addEventListener('click', () => openAuthModal(btn.dataset.openAuth || 'signin'));
  });

  document.getElementById('auth-modal-close')?.addEventListener('click', closeAuthModal);
  document.getElementById('receipt-modal-close')?.addEventListener('click', closeReceiptModal);

  document.getElementById('auth-modal')?.addEventListener('click', (e) => {
    if (e.target.id === 'auth-modal') closeAuthModal();
  });

  document.getElementById('receipt-modal')?.addEventListener('click', (e) => {
    if (e.target.id === 'receipt-modal') closeReceiptModal();
  });

  document.querySelectorAll('[data-auth-tab]').forEach((tab) => {
    tab.addEventListener('click', () => setAuthMode(tab.dataset.authTab));
  });

  document.getElementById('auth-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const errBox = document.getElementById('auth-error');
    const name = document.getElementById('auth-name')?.value?.trim() || '';
    const email = document.getElementById('auth-email')?.value?.trim() || '';
    const password = document.getElementById('auth-password')?.value || '';

    if (state.authMode === 'signup' && name.length < 2) {
      errBox.textContent = 'Please enter your full name to create a demo account.';
      errBox.hidden = false;
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errBox.textContent = 'Please enter a valid email address.';
      errBox.hidden = false;
      return;
    }
    if (password.length < 6) {
      errBox.textContent = 'Password must be at least 6 characters.';
      errBox.hidden = false;
      return;
    }

    errBox.hidden = true;
    const derivedName =
      state.authMode === 'signup'
        ? name
        : email.split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

    state.user = { name: derivedName, email };
    saveJSON(STORAGE_KEYS.USER, state.user);
    closeAuthModal();
    updateNavbarUI();
    showToast(`Signed in as ${derivedName} (Demo Account).`);
    renderApp();
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeAuthModal();
      closeReceiptModal();
      closeMobileNav();
    }
  });

  window.addEventListener('hashchange', () => {
    state.hotelDetail.activePhotoIndex = 0;
    state.hotelDetail.selectedRoomId = null;
    state.hotelDetail.roomsCount = 1;
    renderApp();
    window.scrollTo({ top: 0, behavior: 'instant' });
  });
}

initState();
bindGlobalEvents();
renderApp();
