/** Offline city dataset for location autofill: typing a city suggests
 *  "City, Region, Country" and fills the IANA timezone. No network, no
 *  external geocoder — a curated list of major cities, grown over time. */
export interface CityEntry { name: string; admin: string; country: string; timezone: string }
export const CITIES: CityEntry[] = [
  {
    "name": "New York",
    "admin": "New York",
    "country": "United States",
    "timezone": "America/New_York"
  },
  {
    "name": "Los Angeles",
    "admin": "California",
    "country": "United States",
    "timezone": "America/Los_Angeles"
  },
  {
    "name": "Chicago",
    "admin": "Illinois",
    "country": "United States",
    "timezone": "America/Chicago"
  },
  {
    "name": "Houston",
    "admin": "Texas",
    "country": "United States",
    "timezone": "America/Chicago"
  },
  {
    "name": "Phoenix",
    "admin": "Arizona",
    "country": "United States",
    "timezone": "America/Phoenix"
  },
  {
    "name": "Philadelphia",
    "admin": "Pennsylvania",
    "country": "United States",
    "timezone": "America/New_York"
  },
  {
    "name": "San Antonio",
    "admin": "Texas",
    "country": "United States",
    "timezone": "America/Chicago"
  },
  {
    "name": "San Diego",
    "admin": "California",
    "country": "United States",
    "timezone": "America/Los_Angeles"
  },
  {
    "name": "Dallas",
    "admin": "Texas",
    "country": "United States",
    "timezone": "America/Chicago"
  },
  {
    "name": "San Jose",
    "admin": "California",
    "country": "United States",
    "timezone": "America/Los_Angeles"
  },
  {
    "name": "Austin",
    "admin": "Texas",
    "country": "United States",
    "timezone": "America/Chicago"
  },
  {
    "name": "Jacksonville",
    "admin": "Florida",
    "country": "United States",
    "timezone": "America/New_York"
  },
  {
    "name": "Fort Worth",
    "admin": "Texas",
    "country": "United States",
    "timezone": "America/Chicago"
  },
  {
    "name": "Columbus",
    "admin": "Ohio",
    "country": "United States",
    "timezone": "America/New_York"
  },
  {
    "name": "Charlotte",
    "admin": "North Carolina",
    "country": "United States",
    "timezone": "America/New_York"
  },
  {
    "name": "Indianapolis",
    "admin": "Indiana",
    "country": "United States",
    "timezone": "America/New_York"
  },
  {
    "name": "Seattle",
    "admin": "Washington",
    "country": "United States",
    "timezone": "America/Los_Angeles"
  },
  {
    "name": "Denver",
    "admin": "Colorado",
    "country": "United States",
    "timezone": "America/Denver"
  },
  {
    "name": "Washington",
    "admin": "District of Columbia",
    "country": "United States",
    "timezone": "America/New_York"
  },
  {
    "name": "Boston",
    "admin": "Massachusetts",
    "country": "United States",
    "timezone": "America/New_York"
  },
  {
    "name": "Nashville",
    "admin": "Tennessee",
    "country": "United States",
    "timezone": "America/Chicago"
  },
  {
    "name": "El Paso",
    "admin": "Texas",
    "country": "United States",
    "timezone": "America/Denver"
  },
  {
    "name": "Portland",
    "admin": "Oregon",
    "country": "United States",
    "timezone": "America/Los_Angeles"
  },
  {
    "name": "Las Vegas",
    "admin": "Nevada",
    "country": "United States",
    "timezone": "America/Los_Angeles"
  },
  {
    "name": "Memphis",
    "admin": "Tennessee",
    "country": "United States",
    "timezone": "America/Chicago"
  },
  {
    "name": "Louisville",
    "admin": "Kentucky",
    "country": "United States",
    "timezone": "America/New_York"
  },
  {
    "name": "Milwaukee",
    "admin": "Wisconsin",
    "country": "United States",
    "timezone": "America/Chicago"
  },
  {
    "name": "Baltimore",
    "admin": "Maryland",
    "country": "United States",
    "timezone": "America/New_York"
  },
  {
    "name": "Albuquerque",
    "admin": "New Mexico",
    "country": "United States",
    "timezone": "America/Denver"
  },
  {
    "name": "Tucson",
    "admin": "Arizona",
    "country": "United States",
    "timezone": "America/Phoenix"
  },
  {
    "name": "Fresno",
    "admin": "California",
    "country": "United States",
    "timezone": "America/Los_Angeles"
  },
  {
    "name": "Sacramento",
    "admin": "California",
    "country": "United States",
    "timezone": "America/Los_Angeles"
  },
  {
    "name": "Kansas City",
    "admin": "Missouri",
    "country": "United States",
    "timezone": "America/Chicago"
  },
  {
    "name": "Mesa",
    "admin": "Arizona",
    "country": "United States",
    "timezone": "America/Phoenix"
  },
  {
    "name": "Atlanta",
    "admin": "Georgia",
    "country": "United States",
    "timezone": "America/New_York"
  },
  {
    "name": "Omaha",
    "admin": "Nebraska",
    "country": "United States",
    "timezone": "America/Chicago"
  },
  {
    "name": "Colorado Springs",
    "admin": "Colorado",
    "country": "United States",
    "timezone": "America/Denver"
  },
  {
    "name": "Raleigh",
    "admin": "North Carolina",
    "country": "United States",
    "timezone": "America/New_York"
  },
  {
    "name": "Miami",
    "admin": "Florida",
    "country": "United States",
    "timezone": "America/New_York"
  },
  {
    "name": "Oakland",
    "admin": "California",
    "country": "United States",
    "timezone": "America/Los_Angeles"
  },
  {
    "name": "Minneapolis",
    "admin": "Minnesota",
    "country": "United States",
    "timezone": "America/Chicago"
  },
  {
    "name": "Tulsa",
    "admin": "Oklahoma",
    "country": "United States",
    "timezone": "America/Chicago"
  },
  {
    "name": "Tampa",
    "admin": "Florida",
    "country": "United States",
    "timezone": "America/New_York"
  },
  {
    "name": "Arlington",
    "admin": "Texas",
    "country": "United States",
    "timezone": "America/Chicago"
  },
  {
    "name": "New Orleans",
    "admin": "Louisiana",
    "country": "United States",
    "timezone": "America/Chicago"
  },
  {
    "name": "Wichita",
    "admin": "Kansas",
    "country": "United States",
    "timezone": "America/Chicago"
  },
  {
    "name": "Bakersfield",
    "admin": "California",
    "country": "United States",
    "timezone": "America/Los_Angeles"
  },
  {
    "name": "Aurora",
    "admin": "Colorado",
    "country": "United States",
    "timezone": "America/Denver"
  },
  {
    "name": "Anaheim",
    "admin": "California",
    "country": "United States",
    "timezone": "America/Los_Angeles"
  },
  {
    "name": "Honolulu",
    "admin": "Hawaii",
    "country": "United States",
    "timezone": "Pacific/Honolulu"
  },
  {
    "name": "Anchorage",
    "admin": "Alaska",
    "country": "United States",
    "timezone": "America/Anchorage"
  },
  {
    "name": "Santa Fe",
    "admin": "New Mexico",
    "country": "United States",
    "timezone": "America/Denver"
  },
  {
    "name": "Asheville",
    "admin": "North Carolina",
    "country": "United States",
    "timezone": "America/New_York"
  },
  {
    "name": "Boise",
    "admin": "Idaho",
    "country": "United States",
    "timezone": "America/Boise"
  },
  {
    "name": "Salt Lake City",
    "admin": "Utah",
    "country": "United States",
    "timezone": "America/Denver"
  },
  {
    "name": "Pittsburgh",
    "admin": "Pennsylvania",
    "country": "United States",
    "timezone": "America/New_York"
  },
  {
    "name": "Cincinnati",
    "admin": "Ohio",
    "country": "United States",
    "timezone": "America/New_York"
  },
  {
    "name": "St. Louis",
    "admin": "Missouri",
    "country": "United States",
    "timezone": "America/Chicago"
  },
  {
    "name": "Reno",
    "admin": "Nevada",
    "country": "United States",
    "timezone": "America/Los_Angeles"
  },
  {
    "name": "Spokane",
    "admin": "Washington",
    "country": "United States",
    "timezone": "America/Los_Angeles"
  },
  {
    "name": "Toronto",
    "admin": "Ontario",
    "country": "Canada",
    "timezone": "America/Toronto"
  },
  {
    "name": "Vancouver",
    "admin": "British Columbia",
    "country": "Canada",
    "timezone": "America/Vancouver"
  },
  {
    "name": "Montreal",
    "admin": "Quebec",
    "country": "Canada",
    "timezone": "America/Toronto"
  },
  {
    "name": "Calgary",
    "admin": "Alberta",
    "country": "Canada",
    "timezone": "America/Edmonton"
  },
  {
    "name": "Ottawa",
    "admin": "Ontario",
    "country": "Canada",
    "timezone": "America/Toronto"
  },
  {
    "name": "Edmonton",
    "admin": "Alberta",
    "country": "Canada",
    "timezone": "America/Edmonton"
  },
  {
    "name": "Winnipeg",
    "admin": "Manitoba",
    "country": "Canada",
    "timezone": "America/Winnipeg"
  },
  {
    "name": "Quebec City",
    "admin": "Quebec",
    "country": "Canada",
    "timezone": "America/Toronto"
  },
  {
    "name": "Halifax",
    "admin": "Nova Scotia",
    "country": "Canada",
    "timezone": "America/Halifax"
  },
  {
    "name": "Victoria",
    "admin": "British Columbia",
    "country": "Canada",
    "timezone": "America/Vancouver"
  },
  {
    "name": "London",
    "admin": "England",
    "country": "United Kingdom",
    "timezone": "Europe/London"
  },
  {
    "name": "Manchester",
    "admin": "England",
    "country": "United Kingdom",
    "timezone": "Europe/London"
  },
  {
    "name": "Birmingham",
    "admin": "England",
    "country": "United Kingdom",
    "timezone": "Europe/London"
  },
  {
    "name": "Glasgow",
    "admin": "Scotland",
    "country": "United Kingdom",
    "timezone": "Europe/London"
  },
  {
    "name": "Leeds",
    "admin": "England",
    "country": "United Kingdom",
    "timezone": "Europe/London"
  },
  {
    "name": "Liverpool",
    "admin": "England",
    "country": "United Kingdom",
    "timezone": "Europe/London"
  },
  {
    "name": "Bristol",
    "admin": "England",
    "country": "United Kingdom",
    "timezone": "Europe/London"
  },
  {
    "name": "Edinburgh",
    "admin": "Scotland",
    "country": "United Kingdom",
    "timezone": "Europe/London"
  },
  {
    "name": "Cardiff",
    "admin": "Wales",
    "country": "United Kingdom",
    "timezone": "Europe/London"
  },
  {
    "name": "Belfast",
    "admin": "Northern Ireland",
    "country": "United Kingdom",
    "timezone": "Europe/London"
  },
  {
    "name": "Dublin",
    "admin": "Leinster",
    "country": "Ireland",
    "timezone": "Europe/Dublin"
  },
  {
    "name": "Cork",
    "admin": "Munster",
    "country": "Ireland",
    "timezone": "Europe/Dublin"
  },
  {
    "name": "Paris",
    "admin": "Île-de-France",
    "country": "France",
    "timezone": "Europe/Paris"
  },
  {
    "name": "Berlin",
    "admin": "Berlin",
    "country": "Germany",
    "timezone": "Europe/Berlin"
  },
  {
    "name": "Munich",
    "admin": "Bavaria",
    "country": "Germany",
    "timezone": "Europe/Berlin"
  },
  {
    "name": "Hamburg",
    "admin": "Hamburg",
    "country": "Germany",
    "timezone": "Europe/Berlin"
  },
  {
    "name": "Madrid",
    "admin": "Community of Madrid",
    "country": "Spain",
    "timezone": "Europe/Madrid"
  },
  {
    "name": "Barcelona",
    "admin": "Catalonia",
    "country": "Spain",
    "timezone": "Europe/Madrid"
  },
  {
    "name": "Lisbon",
    "admin": "Lisbon",
    "country": "Portugal",
    "timezone": "Europe/Lisbon"
  },
  {
    "name": "Porto",
    "admin": "Porto",
    "country": "Portugal",
    "timezone": "Europe/Lisbon"
  },
  {
    "name": "Amsterdam",
    "admin": "North Holland",
    "country": "Netherlands",
    "timezone": "Europe/Amsterdam"
  },
  {
    "name": "Rotterdam",
    "admin": "South Holland",
    "country": "Netherlands",
    "timezone": "Europe/Amsterdam"
  },
  {
    "name": "Brussels",
    "admin": "Brussels",
    "country": "Belgium",
    "timezone": "Europe/Brussels"
  },
  {
    "name": "Vienna",
    "admin": "Vienna",
    "country": "Austria",
    "timezone": "Europe/Vienna"
  },
  {
    "name": "Zurich",
    "admin": "Zurich",
    "country": "Switzerland",
    "timezone": "Europe/Zurich"
  },
  {
    "name": "Geneva",
    "admin": "Geneva",
    "country": "Switzerland",
    "timezone": "Europe/Zurich"
  },
  {
    "name": "Rome",
    "admin": "Lazio",
    "country": "Italy",
    "timezone": "Europe/Rome"
  },
  {
    "name": "Milan",
    "admin": "Lombardy",
    "country": "Italy",
    "timezone": "Europe/Rome"
  },
  {
    "name": "Naples",
    "admin": "Campania",
    "country": "Italy",
    "timezone": "Europe/Rome"
  },
  {
    "name": "Stockholm",
    "admin": "Stockholm",
    "country": "Sweden",
    "timezone": "Europe/Stockholm"
  },
  {
    "name": "Gothenburg",
    "admin": "Västra Götaland",
    "country": "Sweden",
    "timezone": "Europe/Stockholm"
  },
  {
    "name": "Oslo",
    "admin": "Oslo",
    "country": "Norway",
    "timezone": "Europe/Oslo"
  },
  {
    "name": "Copenhagen",
    "admin": "Capital Region",
    "country": "Denmark",
    "timezone": "Europe/Copenhagen"
  },
  {
    "name": "Helsinki",
    "admin": "Uusimaa",
    "country": "Finland",
    "timezone": "Europe/Helsinki"
  },
  {
    "name": "Warsaw",
    "admin": "Masovian Voivodeship",
    "country": "Poland",
    "timezone": "Europe/Warsaw"
  },
  {
    "name": "Prague",
    "admin": "Prague",
    "country": "Czechia",
    "timezone": "Europe/Prague"
  },
  {
    "name": "Budapest",
    "admin": "Budapest",
    "country": "Hungary",
    "timezone": "Europe/Budapest"
  },
  {
    "name": "Athens",
    "admin": "Attica",
    "country": "Greece",
    "timezone": "Europe/Athens"
  },
  {
    "name": "Krakow",
    "admin": "Lesser Poland",
    "country": "Poland",
    "timezone": "Europe/Warsaw"
  },
  {
    "name": "Sydney",
    "admin": "New South Wales",
    "country": "Australia",
    "timezone": "Australia/Sydney"
  },
  {
    "name": "Melbourne",
    "admin": "Victoria",
    "country": "Australia",
    "timezone": "Australia/Melbourne"
  },
  {
    "name": "Brisbane",
    "admin": "Queensland",
    "country": "Australia",
    "timezone": "Australia/Brisbane"
  },
  {
    "name": "Perth",
    "admin": "Western Australia",
    "country": "Australia",
    "timezone": "Australia/Perth"
  },
  {
    "name": "Adelaide",
    "admin": "South Australia",
    "country": "Australia",
    "timezone": "Australia/Adelaide"
  },
  {
    "name": "Hobart",
    "admin": "Tasmania",
    "country": "Australia",
    "timezone": "Australia/Hobart"
  },
  {
    "name": "Auckland",
    "admin": "Auckland",
    "country": "New Zealand",
    "timezone": "Pacific/Auckland"
  },
  {
    "name": "Wellington",
    "admin": "Wellington",
    "country": "New Zealand",
    "timezone": "Pacific/Auckland"
  },
  {
    "name": "Christchurch",
    "admin": "Canterbury",
    "country": "New Zealand",
    "timezone": "Pacific/Auckland"
  },
  {
    "name": "Tokyo",
    "admin": "Tokyo",
    "country": "Japan",
    "timezone": "Asia/Tokyo"
  },
  {
    "name": "Osaka",
    "admin": "Osaka Prefecture",
    "country": "Japan",
    "timezone": "Asia/Tokyo"
  },
  {
    "name": "Seoul",
    "admin": "Seoul",
    "country": "South Korea",
    "timezone": "Asia/Seoul"
  },
  {
    "name": "Beijing",
    "admin": "Beijing",
    "country": "China",
    "timezone": "Asia/Shanghai"
  },
  {
    "name": "Shanghai",
    "admin": "Shanghai",
    "country": "China",
    "timezone": "Asia/Shanghai"
  },
  {
    "name": "Hong Kong",
    "admin": "Hong Kong",
    "country": "China",
    "timezone": "Asia/Hong_Kong"
  },
  {
    "name": "Singapore",
    "admin": "Singapore",
    "country": "Singapore",
    "timezone": "Asia/Singapore"
  },
  {
    "name": "Taipei",
    "admin": "Taipei",
    "country": "Taiwan",
    "timezone": "Asia/Taipei"
  },
  {
    "name": "Mumbai",
    "admin": "Maharashtra",
    "country": "India",
    "timezone": "Asia/Kolkata"
  },
  {
    "name": "Delhi",
    "admin": "Delhi",
    "country": "India",
    "timezone": "Asia/Kolkata"
  },
  {
    "name": "Bengaluru",
    "admin": "Karnataka",
    "country": "India",
    "timezone": "Asia/Kolkata"
  },
  {
    "name": "Hyderabad",
    "admin": "Telangana",
    "country": "India",
    "timezone": "Asia/Kolkata"
  },
  {
    "name": "Dubai",
    "admin": "Dubai",
    "country": "United Arab Emirates",
    "timezone": "Asia/Dubai"
  },
  {
    "name": "Abu Dhabi",
    "admin": "Abu Dhabi",
    "country": "United Arab Emirates",
    "timezone": "Asia/Dubai"
  },
  {
    "name": "Doha",
    "admin": "Doha",
    "country": "Qatar",
    "timezone": "Asia/Qatar"
  },
  {
    "name": "Riyadh",
    "admin": "Riyadh",
    "country": "Saudi Arabia",
    "timezone": "Asia/Riyadh"
  },
  {
    "name": "Tel Aviv",
    "admin": "Tel Aviv",
    "country": "Israel",
    "timezone": "Asia/Jerusalem"
  },
  {
    "name": "Cairo",
    "admin": "Cairo",
    "country": "Egypt",
    "timezone": "Africa/Cairo"
  },
  {
    "name": "Cape Town",
    "admin": "Western Cape",
    "country": "South Africa",
    "timezone": "Africa/Johannesburg"
  },
  {
    "name": "Johannesburg",
    "admin": "Gauteng",
    "country": "South Africa",
    "timezone": "Africa/Johannesburg"
  },
  {
    "name": "Lagos",
    "admin": "Lagos State",
    "country": "Nigeria",
    "timezone": "Africa/Lagos"
  },
  {
    "name": "Nairobi",
    "admin": "Nairobi County",
    "country": "Kenya",
    "timezone": "Africa/Nairobi"
  },
  {
    "name": "Casablanca",
    "admin": "Casablanca-Settat",
    "country": "Morocco",
    "timezone": "Africa/Casablanca"
  },
  {
    "name": "Bangkok",
    "admin": "Bangkok",
    "country": "Thailand",
    "timezone": "Asia/Bangkok"
  },
  {
    "name": "Jakarta",
    "admin": "Jakarta",
    "country": "Indonesia",
    "timezone": "Asia/Jakarta"
  },
  {
    "name": "Ho Chi Minh City",
    "admin": "Ho Chi Minh City",
    "country": "Vietnam",
    "timezone": "Asia/Ho_Chi_Minh"
  },
  {
    "name": "Kuala Lumpur",
    "admin": "Kuala Lumpur",
    "country": "Malaysia",
    "timezone": "Asia/Kuala_Lumpur"
  },
  {
    "name": "Manila",
    "admin": "Metro Manila",
    "country": "Philippines",
    "timezone": "Asia/Manila"
  },
  {
    "name": "Colombo",
    "admin": "Western Province",
    "country": "Sri Lanka",
    "timezone": "Asia/Colombo"
  },
  {
    "name": "Kathmandu",
    "admin": "Bagmati",
    "country": "Nepal",
    "timezone": "Asia/Kathmandu"
  },
  {
    "name": "Hanoi",
    "admin": "Hanoi",
    "country": "Vietnam",
    "timezone": "Asia/Ho_Chi_Minh"
  },
  {
    "name": "Mexico City",
    "admin": "Mexico City",
    "country": "Mexico",
    "timezone": "America/Mexico_City"
  },
  {
    "name": "Guadalajara",
    "admin": "Jalisco",
    "country": "Mexico",
    "timezone": "America/Mexico_City"
  },
  {
    "name": "Monterrey",
    "admin": "Nuevo León",
    "country": "Mexico",
    "timezone": "America/Monterrey"
  },
  {
    "name": "São Paulo",
    "admin": "São Paulo",
    "country": "Brazil",
    "timezone": "America/Sao_Paulo"
  },
  {
    "name": "Rio de Janeiro",
    "admin": "Rio de Janeiro",
    "country": "Brazil",
    "timezone": "America/Sao_Paulo"
  },
  {
    "name": "Buenos Aires",
    "admin": "Buenos Aires",
    "country": "Argentina",
    "timezone": "America/Argentina/Buenos_Aires"
  },
  {
    "name": "Santiago",
    "admin": "Santiago Metropolitan",
    "country": "Chile",
    "timezone": "America/Santiago"
  },
  {
    "name": "Lima",
    "admin": "Lima",
    "country": "Peru",
    "timezone": "America/Lima"
  },
  {
    "name": "Bogotá",
    "admin": "Bogotá",
    "country": "Colombia",
    "timezone": "America/Bogota"
  },
  {
    "name": "Medellín",
    "admin": "Antioquia",
    "country": "Colombia",
    "timezone": "America/Bogota"
  },
  {
    "name": "Caracas",
    "admin": "Capital District",
    "country": "Venezuela",
    "timezone": "America/Caracas"
  },
  {
    "name": "San José",
    "admin": "San José",
    "country": "Costa Rica",
    "timezone": "America/Costa_Rica"
  },
  {
    "name": "Panama City",
    "admin": "Panama",
    "country": "Panama",
    "timezone": "America/Panama"
  },
  {
    "name": "Havana",
    "admin": "Havana",
    "country": "Cuba",
    "timezone": "America/Havana"
  },
  {
    "name": "Santo Domingo",
    "admin": "Distrito Nacional",
    "country": "Dominican Republic",
    "timezone": "America/Santo_Domingo"
  }
]

/** Match cities by name (prefix first, then substring), capped for the dropdown. */
export function searchCities(query: string, limit = 6): CityEntry[] {
  const q = query.trim().toLowerCase()
  if (!q) return []
  const starts = CITIES.filter((c) => c.name.toLowerCase().startsWith(q))
  const contains = CITIES.filter(
    (c) => !c.name.toLowerCase().startsWith(q) && c.name.toLowerCase().includes(q),
  )
  return [...starts, ...contains].slice(0, limit)
}

/** "City, Region, Country" — omits the region when it duplicates the city or country. */
export function formatLocation(c: CityEntry): string {
  const parts = [c.name]
  if (c.admin && c.admin.toLowerCase() !== c.name.toLowerCase() && c.admin.toLowerCase() !== c.country.toLowerCase()) {
    parts.push(c.admin)
  }
  parts.push(c.country)
  return parts.join(', ')
}

/** True when `location` is exactly a formatted city (so its timezone is already known). */
export function cityForLocation(location: string | null | undefined): CityEntry | null {
  if (!location) return null
  const norm = location.trim().toLowerCase()
  return CITIES.find((c) => formatLocation(c).toLowerCase() === norm) ?? null
}

/** Best timezone for free-text location: exact formatted city, else first word match, else null. */
export function timezoneForLocation(location: string | null | undefined): string | null {
  const exact = cityForLocation(location)
  if (exact) return exact.timezone
  if (!location) return null
  const first = location.split(',')[0]?.trim()
  if (!first) return null
  const match = CITIES.find((c) => c.name.toLowerCase() === first.toLowerCase())
  return match?.timezone ?? null
}
