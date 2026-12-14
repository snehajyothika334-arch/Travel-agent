// Simulated AI Trip Planner engine for TravelMart AI.
// Clearly operates as an interactive client-side demo planner using curated destination data and INR pricing.

import { DESTINATIONS, HOTELS } from './data.js';
import { calculateStayPricing, formatDateReadable, nightsBetween } from './utils.js';

export const PLANNER_INTERESTS = [
  'Heritage & Forts',
  'Beaches & Coast',
  'Food & Culinary',
  'Nature & Scenery',
  'Wellness & Spa',
  'Adventure',
  'Shopping & Markets',
  'Photography',
];

const DESTINATION_ACTIVITIES = {
  Goa: {
    morning: [
      { title: 'Sunrise stroll along Candolim & Sinquerim shoreline', tag: 'Beaches & Coast', cost: 0 },
      { title: 'Guided heritage walk through Fontainhas Latin Quarter', tag: 'Heritage & Forts', cost: 850 },
      { title: 'Kayaking through quiet mangrove backwaters in Sal', tag: 'Adventure', cost: 1400 },
      { title: 'Ayurvedic morning breathwork & tropical fruit breakfast', tag: 'Wellness & Spa', cost: 1200 },
      { title: 'Spice plantation tour with traditional farm lunch', tag: 'Nature & Scenery', cost: 1600 },
    ],
    afternoon: [
      { title: 'Explore Aguada Fort viewpoints & coastal lighthouse', tag: 'Photography', cost: 300 },
      { title: 'Goan Konkani seafood & sorpotel tasting lunch', tag: 'Food & Culinary', cost: 1500 },
      { title: 'Browse boutique ceramic studios & Anjuna craft stalls', tag: 'Shopping & Markets', cost: 1000 },
      { title: 'Unwind by the resort infinity pool with coastal mocktails', tag: 'Wellness & Spa', cost: 900 },
      { title: 'Visit Old Goa basilicas & colonial museum quarter', tag: 'Heritage & Forts', cost: 400 },
    ],
    evening: [
      { title: 'Golden-hour sunset catamaran cruise on the Mandovi', tag: 'Beaches & Coast', cost: 1800 },
      { title: 'Candlelit beach shack dinner with fresh catch of the day', tag: 'Food & Culinary', cost: 1900 },
      { title: 'Golden hour photo walk at Chapora cliffside', tag: 'Photography', cost: 0 },
      { title: 'Night market live acoustic music & artisanal desserts', tag: 'Shopping & Markets', cost: 1100 },
    ],
  },
  Jaipur: {
    morning: [
      { title: 'Early-morning Amber Fort tour before midday crowds', tag: 'Heritage & Forts', cost: 950 },
      { title: 'Sunrise photography outside Hawa Mahal facade', tag: 'Photography', cost: 200 },
      { title: 'Guided walk through Nahargarh ridge nature trail', tag: 'Nature & Scenery', cost: 600 },
      { title: 'Block-printing workshop with Bagru master artisans', tag: 'Shopping & Markets', cost: 1500 },
    ],
    afternoon: [
      { title: 'Explore City Palace courtyards & Jantar Mantar observatory', tag: 'Heritage & Forts', cost: 1100 },
      { title: 'Traditional Rajasthani Dal Baati Churma lunch in a haveli', tag: 'Food & Culinary', cost: 1250 },
      { title: 'Browse Johari & Bapu Bazaar for lac bangles & textiles', tag: 'Shopping & Markets', cost: 1800 },
      { title: 'Restorative herbal spa therapy at your heritage hotel', tag: 'Wellness & Spa', cost: 2200 },
    ],
    evening: [
      { title: 'Sunset panorama from Nahargarh Fort ramparts', tag: 'Photography', cost: 400 },
      { title: 'Lantern-lit courtyard folk music & royal thali dinner', tag: 'Food & Culinary', cost: 1850 },
      { title: 'Guided street-food trail: pyaaz kachori, lassi & ghevar', tag: 'Food & Culinary', cost: 850 },
      { title: 'Light & sound heritage showcase at Amber courtyard', tag: 'Heritage & Forts', cost: 650 },
    ],
  },
  Udaipur: {
    morning: [
      { title: 'Morning walk along Gangaur Ghat & quiet old-city lanes', tag: 'Photography', cost: 0 },
      { title: 'Tour the grand City Palace Museum overlooking Lake Pichola', tag: 'Heritage & Forts', cost: 1000 },
      { title: 'Sunrise yoga overlooking the Aravalli hills & lake mist', tag: 'Wellness & Spa', cost: 900 },
      { title: 'Cycling trail around Fateh Sagar Lake & rural villages', tag: 'Adventure', cost: 1150 },
    ],
    afternoon: [
      { title: 'Visit Saheliyon-ki-Bari fountain gardens & Shilpgram crafts', tag: 'Nature & Scenery', cost: 500 },
      { title: 'Lakeside Mewari lunch with ker sangri & saffron lassi', tag: 'Food & Culinary', cost: 1400 },
      { title: 'Miniature painting studio visit & silver craft browsing', tag: 'Shopping & Markets', cost: 1500 },
      { title: 'Relaxing aromatherapy spa session by the lakefront', tag: 'Wellness & Spa', cost: 2400 },
    ],
    evening: [
      { title: 'Sunset wooden boat ride across Lake Pichola past Jag Mandir', tag: 'Photography', cost: 1200 },
      { title: 'Dharohar folk dance showcase at Bagore Ki Haveli', tag: 'Heritage & Forts', cost: 450 },
      { title: 'Rooftop dinner with illuminated City Palace views', tag: 'Food & Culinary', cost: 2100 },
      { title: 'Monsoon Palace ridge drive for panoramic Aravalli twilight', tag: 'Nature & Scenery', cost: 750 },
    ],
  },
  Munnar: {
    morning: [
      { title: 'Guided sunrise jeep & walk to Kolukkumalai tea slopes', tag: 'Nature & Scenery', cost: 1650 },
      { title: 'Eravikulam National Park misty ridge trail', tag: 'Adventure', cost: 750 },
      { title: 'Morning estate walk & single-origin tea tasting session', tag: 'Food & Culinary', cost: 600 },
      { title: 'Mist-valley sunrise photography from ridge viewpoint', tag: 'Photography', cost: 0 },
    ],
    afternoon: [
      { title: 'Visit Mattupetty Dam & Echo Point pine groves', tag: 'Nature & Scenery', cost: 450 },
      { title: 'Traditional Kerala Sadya & Malabar pepper lunch', tag: 'Food & Culinary', cost: 950 },
      { title: 'Abhyanga Ayurvedic massage & steam ritual', tag: 'Wellness & Spa', cost: 2100 },
      { title: 'Explore spice & artisanal chocolate markets in town', tag: 'Shopping & Markets', cost: 1100 },
    ],
    evening: [
      { title: 'Evening Kathakali & Kalaripayattu cultural performance', tag: 'Heritage & Forts', cost: 700 },
      { title: 'Cardamom-infused filter coffee & hillside sunset deck', tag: 'Wellness & Spa', cost: 400 },
      { title: 'Warm appam & coconut stew dinner by the fireplace', tag: 'Food & Culinary', cost: 1150 },
      { title: 'Stargazing & tea-estate night walk with guide', tag: 'Nature & Scenery', cost: 550 },
    ],
  },
  Manali: {
    morning: [
      { title: 'Scenic drive through Atal Tunnel to Sissu waterfall valley', tag: 'Nature & Scenery', cost: 1900 },
      { title: 'Cedar forest trail to Jogini Falls above Vashisht', tag: 'Adventure', cost: 350 },
      { title: 'Quiet morning visit to wooden Hadimba Devi Temple', tag: 'Heritage & Forts', cost: 200 },
      { title: 'Crisp dawn mountain photography along Beas River banks', tag: 'Photography', cost: 0 },
    ],
    afternoon: [
      { title: 'Solang Valley cable car & alpine meadow picnic', tag: 'Adventure', cost: 1600 },
      { title: 'Artisanal trout & Himachali Dham lunch in Old Manali', tag: 'Food & Culinary', cost: 1200 },
      { title: 'Browse Mall Road & Old Manali woollen craft boutiques', tag: 'Shopping & Markets', cost: 1400 },
      { title: 'Hot natural sulfur spring soak & mountain café break', tag: 'Wellness & Spa', cost: 600 },
    ],
    evening: [
      { title: 'Live acoustic café dinner & apple crumble in Old Manali', tag: 'Food & Culinary', cost: 1350 },
      { title: 'Chalet cedar bonfire with spiced pahadi chai', tag: 'Wellness & Spa', cost: 500 },
      { title: 'Sunset ridge walk in Naggar Castle heritage village', tag: 'Heritage & Forts', cost: 650 },
    ],
  },
  Rishikesh: {
    morning: [
      { title: 'Sunrise Hatha yoga & pranayama on the riverside deck', tag: 'Wellness & Spa', cost: 700 },
      { title: 'Guided 16 km white-water rafting stretch on the Ganga', tag: 'Adventure', cost: 1500 },
      { title: 'Forest hike to Neer Garh & Patna waterfalls', tag: 'Nature & Scenery', cost: 300 },
      { title: 'Beatles Ashram (Chaurasi Kutia) mural & heritage walk', tag: 'Heritage & Forts', cost: 450 },
    ],
    afternoon: [
      { title: 'Wholesome farm-to-table organic lunch overlooking Tapovan', tag: 'Food & Culinary', cost: 900 },
      { title: 'Sound-healing & Ayurvedic Shirodhara therapy', tag: 'Wellness & Spa', cost: 2200 },
      { title: 'Riverfront café hopping & indie bookstore browsing', tag: 'Shopping & Markets', cost: 800 },
      { title: 'Golden suspension bridge views & mountain ridge photos', tag: 'Photography', cost: 0 },
    ],
    evening: [
      { title: 'Sacred evening Ganga Aarti lamps at Parmarth Niketan', tag: 'Heritage & Forts', cost: 0 },
      { title: 'Herbal tea & sunset riverside meditation session', tag: 'Wellness & Spa', cost: 400 },
      { title: 'Garhwali thali dinner by lantern light', tag: 'Food & Culinary', cost: 1100 },
    ],
  },
};

function buildGenericPool(destinationName) {
  return {
    morning: [
      { title: `Sunrise orientation walk in ${destinationName} historic quarter`, tag: 'Heritage & Forts', cost: 500 },
      { title: `Scenic nature viewpoint & morning coffee in ${destinationName}`, tag: 'Nature & Scenery', cost: 450 },
      { title: `Guided outdoor trail or local excursion near ${destinationName}`, tag: 'Adventure', cost: 1400 },
      { title: `Morning photo walk across ${destinationName} landmarks`, tag: 'Photography', cost: 200 },
    ],
    afternoon: [
      { title: `Regional specialty lunch at a top-rated ${destinationName} kitchen`, tag: 'Food & Culinary', cost: 1200 },
      { title: `Local craft market & artisan workshop visit`, tag: 'Shopping & Markets', cost: 1300 },
      { title: `Afternoon wellness & spa recharge at your stay`, tag: 'Wellness & Spa', cost: 1900 },
      { title: `Museum, heritage monument & cultural gallery tour`, tag: 'Heritage & Forts', cost: 750 },
    ],
    evening: [
      { title: `Sunset promenade & scenic lookout`, tag: 'Photography', cost: 300 },
      { title: `Chef's tasting dinner featuring local flavours`, tag: 'Food & Culinary', cost: 1650 },
      { title: `Evening cultural performance & night bazaar stroll`, tag: 'Shopping & Markets', cost: 900 },
    ],
  };
}

function pickBestActivity(pool, interests, usedTitles, variantOffset, budgetMultiplier, revisionTokens) {
  const scored = pool.map((item, idx) => {
    let score = 10 + ((idx + variantOffset) % pool.length);
    if (interests.includes(item.tag)) score += 30;
    if (usedTitles.has(item.title)) score -= 40;

    // Apply revision note nudges
    const text = `${item.title} ${item.tag}`.toLowerCase();
    for (const token of revisionTokens) {
      if (token && text.includes(token)) {
        score += 35;
      }
    }
    if (revisionTokens.includes('budget') && item.cost <= 900) score += 25;
    if (revisionTokens.includes('luxury') && item.cost >= 1400) score += 20;
    if (revisionTokens.includes('relaxed') && (item.tag === 'Wellness & Spa' || item.tag === 'Nature & Scenery')) score += 25;

    return { item, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const chosen = scored[0].item;
  usedTitles.add(chosen.title);

  return {
    title: chosen.title,
    tag: chosen.tag,
    cost: Math.round((chosen.cost * budgetMultiplier) / 50) * 50,
  };
}

export function generateTripPlan({
  destination = 'Jaipur',
  startDate,
  endDate,
  interests = ['Heritage & Forts', 'Food & Culinary'],
  budgetAmount = 45000,
  pace = 'Balanced',
  travelers = 2,
  variant = 0,
  revisionNote = '',
}) {
  const cleanDest = destination.trim() || 'Jaipur';
  const matchedDest = DESTINATIONS.find((d) => d.name.toLowerCase() === cleanDest.toLowerCase());
  const rawNights = nightsBetween(startDate, endDate);
  const nights = Math.min(7, Math.max(2, rawNights || 3));
  const totalDays = nights + 1;

  const safeBudget = Math.max(10000, Number(budgetAmount) || 45000);
  const perNightBudgetTarget = (safeBudget * 0.48) / nights;

  // Determine budget tier
  let tierLabel = 'Mid-Range';
  let budgetMultiplier = 1;
  if (safeBudget / nights < 9500) {
    tierLabel = 'Value & Smart';
    budgetMultiplier = 0.8;
  } else if (safeBudget / nights > 20000) {
    tierLabel = 'Luxury Curated';
    budgetMultiplier = 1.3;
  }

  const normalizedRevision = revisionNote.toLowerCase().trim();
  const revisionTokens = normalizedRevision
    .split(/[^a-z]+/)
    .filter((w) => w.length >= 3);

  if (normalizedRevision.includes('budget') || normalizedRevision.includes('cheap')) {
    budgetMultiplier = 0.75;
    tierLabel = 'Budget-Friendly';
  } else if (normalizedRevision.includes('luxury') || normalizedRevision.includes('upscale')) {
    budgetMultiplier = 1.35;
    tierLabel = 'Luxury Curated';
  }

  // Pick matching hotels from demo inventory
  const destHotels = HOTELS.filter(
    (h) => h.destination.toLowerCase() === cleanDest.toLowerCase()
  );
  const candidateHotels = destHotels.length ? destHotels : HOTELS.slice(0, 3);
  const recommendedHotels = [...candidateHotels]
    .sort((a, b) => {
      const diffA = Math.abs(a.nightlyPrice - perNightBudgetTarget);
      const diffB = Math.abs(b.nightlyPrice - perNightBudgetTarget);
      return diffA - diffB;
    })
    .slice(0, 2);

  const primaryHotel = recommendedHotels[0];
  const stayPricing = calculateStayPricing(primaryHotel.nightlyPrice, nights, 1);

  const pool =
    DESTINATION_ACTIVITIES[matchedDest ? matchedDest.name : cleanDest] ||
    buildGenericPool(cleanDest);

  const usedTitles = new Set();
  const days = [];
  let activitiesTotal = 0;

  for (let d = 1; d <= totalDays; d += 1) {
    const isDepartureDay = d === totalDays;
    const slots = [];

    const morningAct = pickBestActivity(
      pool.morning,
      interests,
      usedTitles,
      variant + d,
      budgetMultiplier,
      revisionTokens
    );
    slots.push({ time: 'Morning', ...morningAct });
    activitiesTotal += morningAct.cost * travelers;

    if (!isDepartureDay) {
      if (pace !== 'Relaxed' || d % 2 === 1) {
        const afternoonAct = pickBestActivity(
          pool.afternoon,
          interests,
          usedTitles,
          variant + d + 1,
          budgetMultiplier,
          revisionTokens
        );
        slots.push({ time: 'Afternoon', ...afternoonAct });
        activitiesTotal += afternoonAct.cost * travelers;
      } else {
        slots.push({
          time: 'Afternoon',
          title: `Unscheduled leisure & pool/lounge time at ${primaryHotel.name}`,
          tag: 'Wellness & Spa',
          cost: 0,
        });
      }

      const eveningAct = pickBestActivity(
        pool.evening,
        interests,
        usedTitles,
        variant + d + 2,
        budgetMultiplier,
        revisionTokens
      );
      slots.push({ time: 'Evening', ...eveningAct });
      activitiesTotal += eveningAct.cost * travelers;
    } else {
      slots.push({
        time: 'Afternoon',
        title: `Check out from ${primaryHotel.name}, souvenir pick-up & departure transfer`,
        tag: 'Shopping & Markets',
        cost: 600,
      });
      activitiesTotal += 600;
    }

    const dayThemes = [
      'Arrival & Local Immersion',
      'Signature Highlights & Flavours',
      'Culture, Scenic Trails & Twilight',
      'Hidden Gems & Slow Discovery',
      'Artisan Markets & Wellness',
      'Panoramic Views & Heritage',
      'Farewell Morning & Departure',
      'Extended Leisure & Departure',
    ];

    days.push({
      dayNumber: d,
      theme: dayThemes[(d - 1) % dayThemes.length],
      slots,
    });
  }

  const dailyFoodPerPerson = tierLabel === 'Luxury Curated' ? 2400 : tierLabel === 'Budget-Friendly' ? 1100 : 1650;
  const foodEstimate = Math.round(dailyFoodPerPerson * travelers * nights);
  const localTransportEstimate = Math.round((tierLabel === 'Luxury Curated' ? 2200 : 1350) * nights);
  const accommodationEstimate = stayPricing.total;
  const totalEstimatedCost =
    accommodationEstimate + activitiesTotal + foodEstimate + localTransportEstimate;

  const summaryHighlights = [
    `${totalDays}-day ${pace.toLowerCase()} itinerary in ${cleanDest} (${formatDateReadable(startDate)} – ${formatDateReadable(endDate)})`,
    `Tailored for ${travelers} ${travelers === 1 ? 'traveler' : 'travelers'} focusing on ${interests.join(', ') || 'top local experiences'}`,
    revisionNote ? `Revised for: "${revisionNote}"` : `Plan style: ${tierLabel} · Variation #${variant + 1}`,
  ];

  return {
    destination: cleanDest,
    matchedDestination: matchedDest || null,
    startDate,
    endDate,
    nights,
    totalDays,
    travelers,
    pace,
    tierLabel,
    interests,
    budgetAmount: safeBudget,
    revisionNote,
    variant,
    summaryHighlights,
    days,
    recommendedHotels,
    costs: {
      accommodation: accommodationEstimate,
      stayBreakdown: stayPricing,
      activities: activitiesTotal,
      food: foodEstimate,
      transport: localTransportEstimate,
      total: totalEstimatedCost,
      withinBudget: totalEstimatedCost <= safeBudget,
      difference: Math.abs(safeBudget - totalEstimatedCost),
    },
  };
}
