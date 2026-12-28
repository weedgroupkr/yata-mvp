// Issuing jurisdictions, not citizenship. Police Notice 2026-6 (6 Apr 2026)
// covers 133 entries including five with local limits. See docs/LICENSE_GUIDE.md.
const listed = [
  'New Zealand', 'Taiwan', 'Timor-Leste', 'Macao', 'Malaysia', 'Vanuatu', 'Vietnam', 'Bhutan',
  'Samoa', 'Solomon Islands', 'Uzbekistan', 'Japan', 'Kazakhstan', 'Cambodia', 'Kyrgyzstan',
  'Kiribati', 'Thailand', 'Tonga', 'Papua New Guinea', 'Palau', 'Fiji', 'Philippines', 'Hong Kong', 'Myanmar',
  'Guatemala', 'Nicaragua', 'Dominican Republic', 'Dominica', 'Brazil', 'Saint Kitts and Nevis',
  'Suriname', 'Haiti', 'Antigua and Barbuda', 'Ecuador', 'El Salvador', 'Honduras', 'Uruguay', 'Chile',
  'Costa Rica', 'Colombia', 'Cuba', 'Panama', 'Peru',
  'Georgia', 'Greece', 'Netherlands', 'Denmark', 'Germany', 'Romania', 'Luxembourg', 'Liechtenstein',
  'Monaco', 'Montenegro', 'Bosnia and Herzegovina', 'Cyprus', 'Serbia', 'Switzerland', 'Slovenia',
  'Albania', 'United Kingdom', 'Austria', 'Czechia', 'Croatia', 'Türkiye', 'Portugal', 'France',
  'Finland', 'Latvia', 'Lithuania', 'Belgium', 'Bulgaria', 'Spain', 'Slovakia', 'Ireland', 'Azerbaijan',
  'Italy', 'Poland', 'Hungary', 'Estonia',
  'Lebanon', 'Bahrain', 'Saudi Arabia', 'Yemen', 'Oman', 'Jordan', 'Qatar', 'Kuwait',
  'United Arab Emirates', 'Iran', 'Israel',
  'Ghana', 'Gabon', 'Gambia', 'Guinea', 'Guinea-Bissau', 'Nigeria', 'Niger', 'Liberia', 'Rwanda',
  'Libya', 'Madagascar', 'Malawi', 'Mali', 'Morocco', 'Mauritius', 'Mauritania', 'Mozambique',
  'Burundi', 'Burkina Faso', 'São Tomé and Príncipe', 'Senegal', 'Seychelles', 'Algeria', 'Angola',
  'Eswatini', 'Ethiopia', 'Uganda', 'Equatorial Guinea', 'Central African Republic', 'Djibouti',
  'Zimbabwe', 'Chad', 'Cameroon', 'Côte d’Ivoire', 'Tunisia', 'South Africa', 'Botswana', 'Lesotho',
]

const regional = new Map<string, string[]>([
  ['India', ['Goa', 'Gujarat', 'Madhya Pradesh', 'Telangana', 'Maharashtra']],
  ['Iraq', ['Erbil']],
  ['Mexico', ['Nuevo León']],
  ['Canada', ['Alberta', 'British Columbia', 'Manitoba', 'New Brunswick', 'Newfoundland and Labrador',
    'Nova Scotia', 'Ontario', 'Prince Edward Island', 'Quebec', 'Saskatchewan']],
  ['United States', ['Maryland', 'Virginia', 'Washington', 'Massachusetts', 'Texas', 'Florida',
    'Oregon', 'Michigan', 'Idaho', 'Alabama', 'West Virginia', 'Iowa', 'Colorado', 'Georgia',
    'South Carolina', 'Arkansas', 'Tennessee', 'Hawaii', 'Pennsylvania', 'Wisconsin', 'Oklahoma',
    'Arizona', 'Louisiana', 'New Jersey', 'Ohio', 'Kentucky', 'Utah', 'Nevada', 'Kansas']],
])

// KoROAD lists Indiana as a written-test exception, although it does not
// appear in the state list in the police notice. Never infer a waiver there.
const usTests = ['Oregon', 'Idaho', 'Utah', 'Nevada', 'Indiana']
const otherUS = ['Alaska', 'California', 'Connecticut', 'Delaware', 'District of Columbia', 'Illinois',
  'Indiana', 'Maine', 'Minnesota', 'Mississippi', 'Missouri', 'Montana', 'Nebraska', 'New Hampshire',
  'New Mexico', 'New York', 'North Carolina', 'North Dakota', 'Rhode Island', 'South Dakota', 'Vermont', 'Wyoming']

const others = ['Australia', 'Bangladesh', 'China (mainland)', 'Egypt', 'Indonesia', 'Kenya', 'Mongolia',
  'Nepal', 'Norway', 'Pakistan', 'Russia', 'Singapore', 'Sri Lanka', 'Sweden', 'Ukraine']

export const issuers = [...listed, ...regional.keys(), ...others].sort()
export function regions(country: string) {
  const locations = regional.get(country)
  return locations ? [...locations, ...(country === 'United States' ? otherUS : [])].sort() : []
}

export type WrittenRule = 'pending' | 'usual' | 'waiver' | 'usTest' | 'newZealand'
export function writtenRule(country: string, region: string): WrittenRule {
  if (!country || country === 'unknown') return 'pending'
  if (country === 'New Zealand') return 'newZealand'
  const states = regional.get(country)
  if (states && !region) return 'pending'
  if (country === 'United States' && usTests.includes(region)) return 'usTest'
  return states?.includes(region) || listed.includes(country) ? 'waiver' : 'usual'
}
